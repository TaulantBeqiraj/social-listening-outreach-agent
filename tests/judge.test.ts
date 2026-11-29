import { MockLanguageModelV4 } from "ai/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { judgeBatch } from "@/lib/ai/judge";
import { MAX_REASON_LENGTH } from "@/lib/limits";

const posts = [
  { uri: "at://example/post/1", text: "first", postedAt: new Date() },
  { uri: "at://example/post/2", text: "second", postedAt: new Date() },
];

const result = {
  uri: "p1",
  isAuthorLivingIt: true,
  isRecent: true,
  lifeEvent: "new_home",
  score: 90,
  level: "normal",
  reason: "Bought a house.",
};

// A fake model that answers with the given text, so no real AI call is made.
function modelAnswering(text: string) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text }],
      finishReason: { unified: "stop", raw: undefined },
      usage: {
        inputTokens: {
          total: 1,
          noCache: 1,
          cacheRead: undefined,
          cacheWrite: undefined,
        },
        outputTokens: { total: 1, text: 1, reasoning: undefined },
      },
      warnings: [],
    }),
  });
}

function modelReturning(...results: object[]) {
  return modelAnswering(JSON.stringify({ results }));
}

describe("judgeBatch", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("puts the real URIs back, whatever order the AI answers in", async () => {
    const model = modelReturning({ ...result, uri: "p2" }, result);

    const response = await judgeBatch(posts, model);

    expect(response.ok && response.value.map((r) => r.uri)).toEqual([
      "at://example/post/1",
      "at://example/post/2",
    ]);
  });

  it("skips missing posts and ignores made-up ids", async () => {
    const model = modelReturning(result, { ...result, uri: "p9" });

    const response = await judgeBatch(posts, model);

    expect(response.ok && response.value.map((r) => r.uri)).toEqual([
      "at://example/post/1",
    ]);
  });

  it("cuts a long reason instead of rejecting the batch", async () => {
    const model = modelReturning({ ...result, reason: "a".repeat(500) });

    const response = await judgeBatch(posts, model);

    expect(response.ok && response.value[0].reason).toHaveLength(
      MAX_REASON_LENGTH,
    );
  });

  it.each([
    ["text that is not JSON", modelAnswering("sorry, I cannot")],
    ["a wrong shape", modelReturning({ ...result, score: 101 })],
    ["an unknown level", modelReturning({ ...result, level: "maybe" })],
  ])("returns invalid_output for %s", async (_name, model) => {
    expect(await judgeBatch(posts, model)).toEqual({
      ok: false,
      error: "invalid_output",
    });
  });
});
