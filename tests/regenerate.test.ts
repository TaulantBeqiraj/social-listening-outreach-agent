import { beforeEach, describe, expect, it, vi } from "vitest";
import { regenerate } from "@/actions/leads";
import { draftMessage } from "@/lib/ai/draft";

// No login, database or AI: all are replaced by fakes.
const db = vi.hoisted(() => ({
  lead: { findFirst: vi.fn(), updateMany: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(async () => ({ id: "user-a" })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/ai/draft", () => ({ draftMessage: vi.fn() }));

const id = "3f2b8c1e-5a4d-4e7f-9b0a-1c2d3e4f5a6b";
const lead = {
  text: "we bought a house",
  lifeEvent: "new_home",
  level: "normal",
  status: "new",
};

beforeEach(() => {
  vi.resetAllMocks();
  db.lead.findFirst.mockResolvedValue(lead);
  db.lead.updateMany.mockResolvedValue({ count: 1 });
  vi.mocked(draftMessage).mockResolvedValue({ ok: true, value: "Congrats!" });
});

describe("regenerate", () => {
  it("saves the new draft and clears the edited message", async () => {
    expect(await regenerate(id)).toEqual({ ok: true, message: "Congrats!" });

    expect(db.lead.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id, search: { userId: "user-a" } },
      }),
    );
    expect(db.lead.updateMany.mock.lastCall?.[0].data).toEqual({
      suggestedMessage: "Congrats!",
      finalMessage: null,
      status: "new",
      reviewedBy: null,
      reviewedAt: null,
    });
  });

  // Lead has no userId, so the write must also filter on the search's owner.
  it("only updates a lead of this user's search", async () => {
    await regenerate(id);

    expect(db.lead.updateMany.mock.lastCall?.[0].where).toEqual({
      id,
      search: { userId: "user-a" },
      status: { in: ["new", "approved"] },
    });
  });

  it("puts an approved lead back to new, with the new draft", async () => {
    db.lead.findFirst.mockResolvedValue({ ...lead, status: "approved" });

    expect(await regenerate(id)).toMatchObject({ ok: true });
    expect(db.lead.updateMany.mock.lastCall?.[0].data).toMatchObject({
      suggestedMessage: "Congrats!",
      status: "new",
      reviewedBy: null,
      reviewedAt: null,
    });
  });

  it.each([
    ["do_not_contact", { ...lead, level: "do_not_contact" }],
    ["contacted", { ...lead, status: "contacted" }],
    ["dismissed", { ...lead, status: "dismissed" }],
    ["missing or another user's", null],
  ])("refuses a lead that is %s", async (_name, found) => {
    db.lead.findFirst.mockResolvedValue(found);

    expect(await regenerate(id)).toMatchObject({ ok: false });
    expect(draftMessage).not.toHaveBeenCalled();
    expect(db.lead.updateMany).not.toHaveBeenCalled();
  });

  it("refuses an id that is not a UUID", async () => {
    expect(await regenerate("1")).toMatchObject({ ok: false });
    expect(db.lead.findFirst).not.toHaveBeenCalled();
  });

  it("keeps the old message when drafting fails", async () => {
    vi.mocked(draftMessage).mockResolvedValue({
      ok: false,
      error: "rate_limit",
    });

    expect(await regenerate(id)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/AI limit/),
    });
    expect(db.lead.updateMany).not.toHaveBeenCalled();
  });
});
