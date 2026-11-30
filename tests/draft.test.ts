import { MockLanguageModelV4 } from "ai/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftMessage } from "@/lib/ai/draft";
import { findDraftProblem } from "@/lib/ai/draft-checks";
import { MAX_DRAFT_LENGTH } from "@/lib/limits";

const post = { text: "we bought a house", lifeEvent: "new_home" as const };

// A fake model that answers with the given message, so no real AI call is made.
function modelWriting(message: string) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify({ message }) }],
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

describe("findDraftProblem", () => {
  it("accepts a plain warm message", () => {
    expect(
      findDraftProblem("Congratulations on the new home! Enjoy it."),
    ).toBeNull();
  });

  it.each([
    ["too long", "a".repeat(MAX_DRAFT_LENGTH + 1)],
    ["link", "See https://example.org/page"],
    ["link", "See example.com for more"],
    ["mention", "Congrats @user1!"],
    ["hashtag", "Congrats! #NewHome"],
    ["banned word", "Do you have Insurance yet?"],
    ["banned word", "We have good policies."],
    ["banned word", "Ask for a QUOTE."],
    ["banned word", "Greetings from Amanet."],
  ])("finds: %s", (problem, message) => {
    expect(findDraftProblem(message)).toBe(problem);
  });
});

describe("draftMessage", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns the message, sending only the text and life event", async () => {
    const model = modelWriting("  Congratulations!  ");
    const lead = { ...post, authorHandle: "user1.example" };

    const result = await draftMessage(lead, "normal", model);

    expect(result).toEqual({ ok: true, value: "Congratulations!" });
    expect(JSON.stringify(model.doGenerateCalls[0].prompt)).not.toContain(
      "user1",
    );
  });

  it("rejects a message that fails a check", async () => {
    const result = await draftMessage(
      post,
      "normal",
      modelWriting("Need insurance?"),
    );

    expect(result).toEqual({ ok: false, error: "rejected" });
  });

  it("returns invalid_output for an empty message", async () => {
    const result = await draftMessage(post, "normal", modelWriting(" "));

    expect(result).toEqual({ ok: false, error: "invalid_output" });
  });

  it("never calls the AI for do_not_contact", async () => {
    const model = modelWriting("Hello");

    await expect(draftMessage(post, "do_not_contact", model)).rejects.toThrow();
    expect(model.doGenerateCalls).toHaveLength(0);
  });
});
