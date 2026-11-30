import { beforeEach, describe, expect, it, vi } from "vitest";
import { approve, deleteLead, dismiss, markContacted } from "@/actions/leads";
import { MAX_DRAFT_LENGTH } from "@/lib/limits";

// No login or database: both are replaced by fakes.
const db = vi.hoisted(() => ({
  lead: { updateMany: vi.fn(), deleteMany: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(async () => ({ id: "user-a" })),
}));
// revalidatePath needs a running Next.js request.
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// actions/leads.ts also holds regenerate, which loads the AI client.
vi.mock("@/lib/ai/draft", () => ({ draftMessage: vi.fn() }));

const id = "3f2b8c1e-5a4d-4e7f-9b0a-1c2d3e4f5a6b";

beforeEach(() => {
  vi.resetAllMocks();
  db.lead.updateMany.mockResolvedValue({ count: 1 });
  db.lead.deleteMany.mockResolvedValue({ count: 1 });
});

describe("approve and markContacted", () => {
  it.each([
    ["approve", approve, "approved"],
    ["markContacted", markContacted, "contacted"],
  ] as const)(
    "%s saves the message and the reviewer",
    async (_n, action, status) => {
      expect(await action(id, "  Congrats on the new home!  ")).toEqual({
        ok: true,
      });

      const call = db.lead.updateMany.mock.lastCall?.[0];
      // Lead has no userId: the owner check goes through the search.
      expect(call.where).toEqual({
        id,
        search: { userId: "user-a" },
        status: { in: ["new", "approved"] },
        level: { not: "do_not_contact" },
      });
      expect(call.data).toEqual({
        status,
        reviewedBy: "user-a",
        reviewedAt: expect.any(Date),
        finalMessage: "Congrats on the new home!",
      });
    },
  );

  it.each([
    ["empty", "   "],
    ["too long", "a".repeat(MAX_DRAFT_LENGTH + 1)],
    ["not text", 42],
  ])("refuses a message that is %s", async (_name, message) => {
    expect(await approve(id, message)).toMatchObject({ ok: false });
    expect(db.lead.updateMany).not.toHaveBeenCalled();
  });

  // Contacted, dismissed, do_not_contact, or another user's lead: nothing matches.
  it("tells the user to reload when no open lead matched", async () => {
    db.lead.updateMany.mockResolvedValue({ count: 0 });

    expect(await approve(id, "Hello!")).toMatchObject({
      ok: false,
      error: expect.stringMatching(/Reload/),
    });
  });
});

describe("dismiss", () => {
  it("dismisses an open lead of any level and keeps its message", async () => {
    expect(await dismiss(id)).toEqual({ ok: true });

    const call = db.lead.updateMany.mock.lastCall?.[0];
    expect(call.where).toEqual({
      id,
      search: { userId: "user-a" },
      status: { in: ["new", "approved"] },
    });
    expect(call.data).toEqual({
      status: "dismissed",
      reviewedBy: "user-a",
      reviewedAt: expect.any(Date),
    });
  });
});

describe("deleteLead", () => {
  it("deletes only a lead of this user's search, whatever its status", async () => {
    expect(await deleteLead(id)).toEqual({ ok: true });
    expect(db.lead.deleteMany).toHaveBeenCalledWith({
      where: { id, search: { userId: "user-a" } },
    });
  });

  it("reports a missing or another user's lead", async () => {
    db.lead.deleteMany.mockResolvedValue({ count: 0 });
    expect(await deleteLead(id)).toMatchObject({ ok: false });
  });
});

it.each([
  ["approve", () => approve("1", "Hello!")],
  ["dismiss", () => dismiss("1")],
  ["deleteLead", () => deleteLead("../x")],
])("%s refuses an id that is not a UUID", async (_name, call) => {
  expect(await call()).toMatchObject({ ok: false });
  expect(db.lead.updateMany).not.toHaveBeenCalled();
  expect(db.lead.deleteMany).not.toHaveBeenCalled();
});
