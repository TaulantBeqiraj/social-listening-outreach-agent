import { APICallError } from "ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { callAI } from "@/lib/ai/client";

function apiError(statusCode: number) {
  return new APICallError({
    message: "simulated",
    url: "https://example.com",
    requestBodyValues: {},
    statusCode,
  });
}

// Fake timers, so the tests do not really wait before the retry.
async function run(call: () => Promise<string>) {
  const result = callAI(call);
  await vi.runAllTimersAsync();
  return result;
}

describe("callAI", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("retries a rate limit once and returns the answer", async () => {
    const call = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(apiError(429))
      .mockResolvedValue("answer");

    expect(await run(call)).toEqual({ ok: true, value: "answer" });
    expect(call).toHaveBeenCalledTimes(2);
  });

  it("gives up after a second rate limit", async () => {
    const call = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(apiError(429));

    expect(await run(call)).toEqual({ ok: false, error: "rate_limit" });
    expect(call).toHaveBeenCalledTimes(2);
  });

  it("retries an unavailable server once and returns the answer", async () => {
    const call = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(apiError(503))
      .mockResolvedValue("answer");

    expect(await run(call)).toEqual({ ok: true, value: "answer" });
    expect(call).toHaveBeenCalledTimes(2);
  });

  it("gives up after a second 503, and does not call it a rate limit", async () => {
    const call = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(apiError(503));

    expect(await run(call)).toEqual({ ok: false, error: "failed" });
    expect(call).toHaveBeenCalledTimes(2);
  });

  it("does not retry other errors", async () => {
    const call = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(apiError(500));

    expect(await run(call)).toEqual({ ok: false, error: "failed" });
    expect(call).toHaveBeenCalledTimes(1);
  });
});
