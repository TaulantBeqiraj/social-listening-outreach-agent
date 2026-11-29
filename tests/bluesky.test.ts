import { describe, expect, it } from "vitest";
import { normalizePost } from "@/lib/sources/bluesky";

const LINK = "app.bsky.richtext.facet#link";
const TAG = "app.bsky.richtext.facet#tag";

// A made-up post in the shape searchPosts returns. Tests change only what they check.
function makePost({ record = {}, handle = "user1.bsky.social" } = {}) {
  return {
    uri: "at://did:plc:user1/app.bsky.feed.post/abc123",
    indexedAt: "2026-11-20T12:00:05.000Z",
    author: { did: "did:plc:user1", handle, displayName: "User One" },
    record: {
      text: "we just had a baby",
      createdAt: "2026-11-20T12:00:00.000Z",
      ...record,
    },
  };
}

describe("normalizePost", () => {
  it("maps a plain post", () => {
    expect(normalizePost(makePost())).toEqual({
      platform: "bluesky",
      uri: "at://did:plc:user1/app.bsky.feed.post/abc123",
      url: "https://bsky.app/profile/user1.bsky.social/post/abc123",
      authorId: "did:plc:user1",
      authorHandle: "user1.bsky.social",
      authorName: "User One",
      text: "we just had a baby",
      postedAt: new Date("2026-11-20T12:00:00.000Z"),
      hasLink: false,
      hashtagCount: 0,
    });
  });

  it("returns null for a post it cannot read", () => {
    expect(normalizePost(makePost({ record: { text: 42 } }))).toBeNull();
  });

  it("uses the DID in the link when the handle is broken", () => {
    const post = normalizePost(makePost({ handle: "handle.invalid" }));
    expect(post?.url).toBe(
      "https://bsky.app/profile/did:plc:user1/post/abc123",
    );
  });

  it("does not trust a createdAt later than indexedAt", () => {
    const post = normalizePost(
      makePost({ record: { createdAt: "2030-01-01T00:00:00.000Z" } }),
    );
    expect(post?.postedAt).toEqual(new Date("2026-11-20T12:00:05.000Z"));
  });

  it.each([
    ["a link facet", { facets: [{ features: [{ $type: LINK }] }] }],
    ["a link card", { embed: { $type: "app.bsky.embed.external" } }],
    [
      "a link card next to a quoted post",
      {
        embed: {
          $type: "app.bsky.embed.recordWithMedia",
          media: { $type: "app.bsky.embed.external" },
        },
      },
    ],
    ["a URL in the text", { text: "see https://example.com" }],
  ])("finds %s", (_name, record) => {
    expect(normalizePost(makePost({ record }))?.hasLink).toBe(true);
  });

  it("does not count a photo as a link", () => {
    const record = { embed: { $type: "app.bsky.embed.images" } };
    expect(normalizePost(makePost({ record }))?.hasLink).toBe(false);
  });

  it("does not count a GIF as a link", () => {
    const gif = {
      $type: "app.bsky.embed.external",
      external: { uri: "https://static.klipy.com/ii/made-up.gif" },
    };
    const quoteWithGif = {
      $type: "app.bsky.embed.recordWithMedia",
      media: gif,
    };

    for (const embed of [gif, quoteWithGif]) {
      expect(normalizePost(makePost({ record: { embed } }))?.hasLink).toBe(
        false,
      );
    }
  });

  it("counts a card from any other host as a link", () => {
    const embed = {
      $type: "app.bsky.embed.external",
      // Only the exact GIF host is exempt, not a name that merely contains it.
      external: { uri: "https://static.klipy.com.example.com/page" },
    };
    expect(normalizePost(makePost({ record: { embed } }))?.hasLink).toBe(true);
  });

  it("counts each hashtag once", () => {
    const record = {
      facets: [
        { features: [{ $type: TAG, tag: "NewBaby" }] },
        { features: [{ $type: TAG, tag: "family" }] },
      ],
      tags: ["newbaby", "dad"],
    };
    expect(normalizePost(makePost({ record }))?.hashtagCount).toBe(3);
  });
});
