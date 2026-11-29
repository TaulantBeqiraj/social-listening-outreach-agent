import { describe, expect, it } from "vitest";
import { MAX_POSTS_TO_AI } from "@/lib/limits";
import {
  applyFilters,
  capPosts,
  keepNewestPerAuthor,
  removeDuplicates,
  removeOutsideWindow,
  removeStored,
  removeTooManyHashtags,
  removeWithLinks,
} from "@/lib/pipeline/filters";
import type { NormalizedPost } from "@/lib/sources/types";

const SINCE = new Date("2026-11-20T00:00:00.000Z");

// A made-up post that passes every filter. Tests change only what they check.
// "id" gives each post its own URI and author.
function makePost(
  id: string,
  changes: Partial<NormalizedPost> = {},
): NormalizedPost {
  return {
    platform: "bluesky",
    uri: `at://did:plc:${id}/app.bsky.feed.post/${id}`,
    url: `https://bsky.app/profile/${id}.bsky.social/post/${id}`,
    authorId: `did:plc:${id}`,
    authorHandle: `${id}.bsky.social`,
    authorName: null,
    text: "we just had a baby",
    postedAt: new Date("2026-11-21T12:00:00.000Z"),
    hasLink: false,
    hashtagCount: 0,
    ...changes,
  };
}

// Compares posts by URI, so a failing test prints something short.
const uris = (posts: NormalizedPost[]) => posts.map((post) => post.uri);

describe("removeOutsideWindow", () => {
  it("keeps a post from the start of the window or later", () => {
    const posts = [makePost("user1", { postedAt: SINCE }), makePost("user2")];
    expect(removeOutsideWindow(posts, SINCE)).toEqual(posts);
  });

  it("removes a post older than the window", () => {
    const old = makePost("user1", {
      postedAt: new Date("2026-11-19T23:59:59.999Z"),
    });
    expect(removeOutsideWindow([old], SINCE)).toEqual([]);
  });
});

describe("removeStored", () => {
  const stored = makePost("user1");
  const fresh = makePost("user2");
  const result = removeStored([stored, fresh], new Set([stored.uri]));

  it("keeps a post that is not stored yet", () => {
    expect(result).toContain(fresh);
  });

  it("removes a post that is already stored", () => {
    expect(result).not.toContain(stored);
  });
});

describe("removeDuplicates", () => {
  it("keeps different posts", () => {
    const posts = [makePost("user1"), makePost("user2")];
    expect(removeDuplicates(posts)).toEqual(posts);
  });

  it("removes the second copy of a post", () => {
    const posts = [makePost("user1"), makePost("user1")];
    expect(removeDuplicates(posts)).toHaveLength(1);
  });
});

describe("removeWithLinks", () => {
  it("keeps a post without a link", () => {
    const post = makePost("user1");
    expect(removeWithLinks([post])).toEqual([post]);
  });

  it("removes a post with a link", () => {
    expect(removeWithLinks([makePost("user1", { hasLink: true })])).toEqual([]);
  });
});

describe("removeTooManyHashtags", () => {
  it("keeps a post with 3 hashtags", () => {
    const post = makePost("user1", { hashtagCount: 3 });
    expect(removeTooManyHashtags([post])).toEqual([post]);
  });

  it("removes a post with 4 hashtags", () => {
    const post = makePost("user1", { hashtagCount: 4 });
    expect(removeTooManyHashtags([post])).toEqual([]);
  });
});

describe("keepNewestPerAuthor", () => {
  const authorId = "did:plc:user1";
  const older = makePost("older", {
    authorId,
    postedAt: new Date("2026-11-21T00:00:00.000Z"),
  });
  const newer = makePost("newer", {
    authorId,
    postedAt: new Date("2026-11-22T00:00:00.000Z"),
  });

  it("keeps the newest post of an author", () => {
    expect(keepNewestPerAuthor([older, newer])).toEqual([newer]);
  });

  it("removes the older post, in any input order", () => {
    expect(keepNewestPerAuthor([newer, older])).toEqual([newer]);
  });

  it("keeps both authors when their handle is broken", () => {
    const posts = [
      makePost("user1", { authorHandle: "handle.invalid" }),
      makePost("user2", { authorHandle: "handle.invalid" }),
    ];
    expect(keepNewestPerAuthor(posts)).toHaveLength(2);
  });
});

describe("capPosts", () => {
  // One minute apart, oldest first: post0 is the oldest.
  const posts = Array.from({ length: MAX_POSTS_TO_AI + 1 }, (_, i) =>
    makePost(`post${i}`, { postedAt: new Date(SINCE.getTime() + i * 60_000) }),
  );

  it("keeps up to the limit, newest first", () => {
    const result = capPosts(posts);
    expect(result).toHaveLength(MAX_POSTS_TO_AI);
    expect(result[0]).toBe(posts[MAX_POSTS_TO_AI]);
  });

  it("removes the oldest post above the limit", () => {
    expect(capPosts(posts)).not.toContain(posts[0]);
  });
});

describe("applyFilters", () => {
  const options = { since: SINCE, storedUris: new Set<string>() };

  it.each([
    ["a link", { hasLink: true }],
    ["too many hashtags", { hashtagCount: 4 }],
  ])(
    "keeps an author's older good post when their newest has %s",
    (_name, problem) => {
      const authorId = "did:plc:user1";
      const good = makePost("good", {
        authorId,
        postedAt: new Date("2026-11-21T00:00:00.000Z"),
      });
      const newestButBad = makePost("bad", {
        authorId,
        postedAt: new Date("2026-11-22T00:00:00.000Z"),
        ...problem,
      });

      const { posts } = applyFilters([newestButBad, good], options);

      expect(uris(posts)).toEqual([good.uri]);
    },
  );

  it("runs every filter", () => {
    const stored = makePost("stored");
    const good = makePost("good");
    const input = [
      good,
      good,
      stored,
      makePost("old", { postedAt: new Date("2026-11-01T00:00:00.000Z") }),
      makePost("link", { hasLink: true }),
      makePost("tags", { hashtagCount: 4 }),
      makePost("same-author", {
        authorId: good.authorId,
        postedAt: new Date("2026-11-20T06:00:00.000Z"),
      }),
    ];

    const result = applyFilters(input, {
      since: SINCE,
      storedUris: new Set([stored.uri]),
    });

    expect(uris(result.posts)).toEqual([good.uri]);
    expect(result.countBeforeCap).toBe(1);
  });

  it("also returns the count before the cap", () => {
    const input = Array.from({ length: MAX_POSTS_TO_AI + 5 }, (_, i) =>
      makePost(`post${i}`),
    );

    const result = applyFilters(input, options);

    expect(result.posts).toHaveLength(MAX_POSTS_TO_AI);
    expect(result.countBeforeCap).toBe(MAX_POSTS_TO_AI + 5);
  });
});
