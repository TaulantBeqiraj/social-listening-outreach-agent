import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Level } from "@/generated/prisma/enums";
import { draftMessage } from "@/lib/ai/draft";
import {
  DRAFT_TIME_LIMIT_MS,
  MAX_CONCURRENT_AI_CALLS,
  MAX_DRAFTS_PER_SEARCH,
} from "@/lib/limits";
import { draftLeads } from "@/lib/pipeline/draft-leads";

vi.mock("@/lib/ai/draft", () => ({ draftMessage: vi.fn() }));

const makeLead = (score: number, level: Level = "normal") => ({
  text: `post ${score}`,
  lifeEvent: "new_home" as const,
  level,
  score,
});

const makeLeads = (count: number) =>
  Array.from({ length: count }, (_, i) => makeLead(60 + i));

const written = { ok: true as const, value: "Congrats!" };

// The model is only passed on to the faked draftMessage.
const model = {} as Parameters<typeof draftLeads>[1];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(draftMessage).mockResolvedValue(written);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("draftLeads", () => {
  it("never drafts do_not_contact, and does not count it as skipped", async () => {
    const result = await draftLeads(
      [makeLead(95, "do_not_contact"), makeLead(70, "sensitive")],
      model,
    );

    expect(draftMessage).toHaveBeenCalledTimes(1);
    expect(result.skipped).toBe(0);
    expect(result.leads.map((lead) => lead.suggestedMessage)).toEqual([
      undefined,
      "Congrats!",
    ]);
  });

  it("drafts only the highest scores, up to the cap, keeping the order", async () => {
    const result = await draftLeads(
      makeLeads(MAX_DRAFTS_PER_SEARCH + 2),
      model,
    );

    expect(draftMessage).toHaveBeenCalledTimes(MAX_DRAFTS_PER_SEARCH);
    expect(result.skipped).toBe(2);
    // The two lowest scores come first in the input, and have no draft.
    expect(result.leads[0]).toMatchObject({ score: 60 });
    expect(result.leads[1].suggestedMessage).toBeUndefined();
    expect(result.leads[2].suggestedMessage).toBe("Congrats!");
  });

  it("stops starting drafts after a rate limit", async () => {
    vi.mocked(draftMessage).mockResolvedValueOnce({
      ok: false,
      error: "rate_limit",
    });

    const result = await draftLeads(makeLeads(10), model);

    expect(draftMessage).toHaveBeenCalledTimes(MAX_CONCURRENT_AI_CALLS);
    // The one that hit the limit, and all that were never started.
    expect(result.skipped).toBe(10 - MAX_CONCURRENT_AI_CALLS + 1);
  });

  it("stops starting drafts after the time limit", async () => {
    vi.useFakeTimers({ now: 0 });
    vi.mocked(draftMessage).mockImplementation(async () => {
      vi.setSystemTime(DRAFT_TIME_LIMIT_MS);
      return written;
    });

    const result = await draftLeads(makeLeads(10), model);

    expect(draftMessage).toHaveBeenCalledTimes(MAX_CONCURRENT_AI_CALLS);
    expect(result.skipped).toBe(10 - MAX_CONCURRENT_AI_CALLS);
  });

  it("counts rejected and failed drafts apart", async () => {
    vi.mocked(draftMessage)
      .mockResolvedValueOnce({ ok: false, error: "rejected" })
      .mockResolvedValueOnce({ ok: false, error: "invalid_output" });

    const result = await draftLeads(makeLeads(3), model);

    expect(result).toMatchObject({ rejected: 1, failed: 1, skipped: 0 });
  });
});
