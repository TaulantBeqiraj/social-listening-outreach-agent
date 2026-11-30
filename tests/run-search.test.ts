import { beforeEach, describe, expect, it, vi } from "vitest";
import { getModel } from "@/lib/ai/client";
import { draftMessage } from "@/lib/ai/draft";
import { judgeBatch } from "@/lib/ai/judge";
import {
  AUTHOR_COOLDOWN_DAYS,
  JUDGE_BATCH_SIZE,
  MAX_DRAFTS_PER_SEARCH,
} from "@/lib/limits";
import { buildQueries, runPipeline } from "@/lib/pipeline/run-search";
import type { NormalizedPost, SourceResult } from "@/lib/sources/types";

// No database and no AI: both are replaced by fakes.
const db = vi.hoisted(() => ({
  search: { create: vi.fn(), update: vi.fn() },
  lead: { findMany: vi.fn(), createMany: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/ai/client", () => ({ getModel: vi.fn() }));
vi.mock("@/lib/ai/judge", () => ({ judgeBatch: vi.fn() }));
vi.mock("@/lib/ai/draft", () => ({ draftMessage: vi.fn() }));

const input = { keywords: ["we bought a house"], sinceDays: 30 };

function makePost(id: string): NormalizedPost {
  return {
    platform: "bluesky",
    uri: `at://did:plc:${id}/app.bsky.feed.post/${id}`,
    url: `https://bsky.app/profile/${id}.bsky.social/post/${id}`,
    authorId: `did:plc:${id}`,
    authorHandle: `${id}.bsky.social`,
    authorName: null,
    text: "we bought a house",
    postedAt: new Date(),
    hasLink: false,
    hashtagCount: 0,
  };
}

const makePosts = (count: number) =>
  Array.from({ length: count }, (_, i) => makePost(`user${i}`));

function sourceReturning(result: Partial<SourceResult>) {
  return {
    search: vi.fn(async () => ({
      posts: [],
      unreadableCount: 0,
      timedOut: false,
      ...result,
    })),
  };
}

// Answers for every post of the batch with the same score.
function judgeWithScore(score: number) {
  return async (posts: { uri: string }[]) => ({
    ok: true as const,
    value: posts.map(({ uri }) => ({
      uri,
      isAuthorLivingIt: true,
      isRecent: true,
      lifeEvent: "new_home" as const,
      score,
      level: "normal" as const,
      reason: "Bought a house.",
    })),
  });
}

// What was last written to the Search row.
const savedSearch = () => db.search.update.mock.lastCall?.[0].data;

beforeEach(() => {
  vi.resetAllMocks();
  db.search.create.mockResolvedValue({ id: "search1" });
  db.lead.findMany.mockResolvedValue([]);
  db.lead.createMany.mockImplementation(async ({ data }) => ({
    count: data.length,
  }));
  db.$transaction.mockImplementation(async (run) => run(db));
  vi.mocked(judgeBatch).mockImplementation(judgeWithScore(90));
  vi.mocked(draftMessage).mockResolvedValue({ ok: true, value: "Congrats!" });
});

describe("buildQueries", () => {
  it("quotes phrases, and leaves single words and hashtags as typed", () => {
    expect(
      buildQueries(["we bought a house", "homeowner", "#NewHome"]),
    ).toEqual(['"we bought a house"', "homeowner", "#NewHome"]);
  });

  it("never quotes twice", () => {
    expect(
      buildQueries(['"we bought a house"', "“new home”", '"homeowner"', '""']),
    ).toEqual(['"we bought a house"', '"new home"', "homeowner"]);
  });
});

describe("runPipeline", () => {
  it("saves the leads and every count", async () => {
    const source = sourceReturning({
      posts: makePosts(45),
      unreadableCount: 2,
    });

    const outcome = await runPipeline("user-a", input, source);

    expect(outcome).toEqual({
      searchId: "search1",
      status: "done",
      error: `Leads without a draft because of the draft limit, time limit or AI limit: ${40 - MAX_DRAFTS_PER_SEARCH}.`,
    });
    expect(savedSearch()).toMatchObject({
      fetchedCount: 47,
      unreadableCount: 2,
      filteredCount: 45,
      sentToAiCount: 40,
      judgedCount: 40,
      leadCount: 40,
      status: "done",
    });
    expect(db.lead.createMany.mock.lastCall?.[0].data[0]).toMatchObject({
      searchId: "search1",
      authorId: expect.stringMatching(/^did:plc:/),
      suggestedMessage: "Congrats!",
    });
  });

  it("saves leads without a draft and notes each reason apart", async () => {
    vi.mocked(draftMessage)
      .mockResolvedValueOnce({ ok: false, error: "rejected" })
      .mockResolvedValueOnce({ ok: false, error: "failed" });

    const outcome = await runPipeline(
      "user-a",
      input,
      sourceReturning({ posts: makePosts(3) }),
    );

    expect(outcome).toMatchObject({
      status: "done",
      error:
        "Drafts rejected by the safety checks: 1. Drafts that could not be written: 1.",
    });
    expect(savedSearch()).toMatchObject({ leadCount: 3 });
  });

  it("drops results under the minimum score", async () => {
    vi.mocked(judgeBatch).mockImplementation(judgeWithScore(59));

    await runPipeline(
      "user-a",
      input,
      sourceReturning({ posts: makePosts(3) }),
    );

    expect(savedSearch()).toMatchObject({ judgedCount: 3, leadCount: 0 });
  });

  it("looks for recent authors only among this user's recent leads", async () => {
    vi.useFakeTimers({ now: new Date("2026-11-30T00:00:00.000Z") });

    await runPipeline(
      "user-a",
      input,
      sourceReturning({ posts: makePosts(1) }),
    );
    vi.useRealTimers();

    const cutoff = new Date("2026-10-31T00:00:00.000Z");
    expect(AUTHOR_COOLDOWN_DAYS).toBe(30);
    expect(db.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          authorId: { in: ["did:plc:user0"] },
          createdAt: { gte: cutoff },
          search: { userId: "user-a" },
        },
      }),
    );
  });

  it("does not call the judge when there are no posts", async () => {
    const outcome = await runPipeline("user-a", input, sourceReturning({}));

    expect(outcome.status).toBe("done");
    expect(judgeBatch).not.toHaveBeenCalled();
    expect(savedSearch()).toMatchObject({ leadCount: 0 });
  });

  it("keeps the posts fetched before the time limit, with a note", async () => {
    const source = sourceReturning({ posts: makePosts(2), timedOut: true });

    const outcome = await runPipeline("user-a", input, source);

    expect(outcome.status).toBe("done");
    expect(outcome.error).toMatch(/not all posts were fetched/);
    expect(savedSearch()).toMatchObject({ leadCount: 2 });
  });

  it("fails when the time limit is reached with nothing fetched", async () => {
    const outcome = await runPipeline(
      "user-a",
      input,
      sourceReturning({ timedOut: true }),
    );

    expect(outcome.status).toBe("failed");
    expect(outcome.error).toMatch(/too long/);
  });

  it("fails with the source's message on a Bluesky error", async () => {
    const source = {
      search: vi.fn().mockRejectedValue(new Error("Bluesky's rate limit.")),
    };

    const outcome = await runPipeline("user-a", input, source);

    expect(outcome).toMatchObject({
      status: "failed",
      error: "Bluesky's rate limit.",
    });
    expect(savedSearch()).toMatchObject({ status: "failed" });
  });

  it("fails before fetching when the model is missing", async () => {
    vi.mocked(getModel).mockImplementation(() => {
      throw new Error("AI_MODEL is not set.");
    });
    const source = sourceReturning({});

    const outcome = await runPipeline("user-a", input, source);

    expect(outcome.error).toMatch(/AI_MODEL/);
    expect(source.search).not.toHaveBeenCalled();
  });

  it("is done with a note when some batches fail", async () => {
    vi.mocked(judgeBatch).mockResolvedValueOnce({
      ok: false,
      error: "invalid_output",
    });
    const source = sourceReturning({ posts: makePosts(JUDGE_BATCH_SIZE + 5) });

    const outcome = await runPipeline("user-a", input, source);

    expect(outcome).toMatchObject({
      status: "done",
      error: `${JUDGE_BATCH_SIZE} posts could not be judged.`,
    });
    expect(savedSearch()).toMatchObject({ judgedCount: 5, leadCount: 5 });
  });

  it("fails when every batch fails", async () => {
    vi.mocked(judgeBatch).mockResolvedValue({
      ok: false,
      error: "rate_limit",
    });

    const outcome = await runPipeline(
      "user-a",
      input,
      sourceReturning({ posts: makePosts(3) }),
    );

    expect(outcome.status).toBe("failed");
    expect(outcome.error).toMatch(/AI limit/);
    expect(savedSearch()).toMatchObject({ sentToAiCount: 3, status: "failed" });
  });

  it("does not show an unexpected error to the user", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.lead.findMany.mockRejectedValue(new Error("secret details"));

    const outcome = await runPipeline("user-a", input, sourceReturning({}));

    expect(outcome.error).toBe("The search failed. Try again.");
  });
});
