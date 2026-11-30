// The real library with a fake network, to prove that our time limits reach the
// requests themselves.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BLUESKY_LOGIN_TIMEOUT_MS } from "@/lib/limits";

const input = { query: "homeowner", since: new Date("2026-11-01") };

const json = (body: object, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const loginAnswer = () =>
  json({
    accessJwt: "made-up",
    refreshJwt: "made-up",
    handle: "user1.bsky.social",
    did: "did:plc:user1",
  });

// One made-up post, and a cursor that says there is a next page.
const firstPage = () =>
  json({
    cursor: "next",
    posts: [
      {
        uri: "at://did:plc:user1/app.bsky.feed.post/abc123",
        cid: "bafyreidfayvfuwqa7qlnopdjiqrxzs6blmoeu4rujcjtnci5beludirz2a",
        author: { did: "did:plc:user1", handle: "user1.bsky.social" },
        record: { text: "homeowner", createdAt: "2026-11-20T12:00:00.000Z" },
        indexedAt: "2026-11-20T12:00:00.000Z",
      },
    ],
  });

// A request that never answers. Only its abort signal can end it.
const hang = (signal: AbortSignal) =>
  new Promise<Response>((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason));
  });

// A fresh module each time, so no test reuses another one's login.
async function loadAdapter() {
  vi.resetModules();
  return (await import("@/lib/sources/bluesky")).bluesky;
}

beforeEach(() => {
  vi.stubEnv("BLUESKY_HANDLE", "user1.bsky.social");
  vi.stubEnv("BLUESKY_APP_PASSWORD", "made-up");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("bluesky.search", () => {
  it("keeps the first page when the time limit cancels the second", async () => {
    const controller = new AbortController();
    let pages = 0;
    vi.stubGlobal("fetch", async (request: Request | URL) => {
      if (!(request instanceof Request)) return loginAnswer();
      if (++pages === 1) return firstPage();

      setTimeout(() => controller.abort(), 0);
      return hang(request.signal);
    });
    const bluesky = await loadAdapter();

    const result = await bluesky.search({
      ...input,
      signal: controller.signal,
    });

    expect(result.timedOut).toBe(true);
    expect(result.posts).toHaveLength(1);
  });

  it("fails on a rate limit", async () => {
    vi.stubGlobal("fetch", async (request: Request | URL) =>
      request instanceof Request
        ? json({ error: "RateLimitExceeded" }, 429)
        : loginAnswer(),
    );
    const bluesky = await loadAdapter();

    await expect(bluesky.search(input)).rejects.toThrow(/rate limit/);
  });

  it("cancels a login that hangs", async () => {
    // A signal we control, so the test does not wait for the real limit.
    const controller = new AbortController();
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(controller.signal);
    vi.stubGlobal("fetch", async (_url: URL, init: RequestInit) => {
      setTimeout(() => controller.abort(), 0);
      return hang(init.signal!);
    });
    const bluesky = await loadAdapter();

    await expect(bluesky.search(input)).rejects.toThrow(/not available/);
    expect(timeout).toHaveBeenCalledWith(BLUESKY_LOGIN_TIMEOUT_MS);
  });
});
