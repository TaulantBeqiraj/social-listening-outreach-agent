// The repository is public, so these tests guard the fixtures against real handles,
// URIs and links.
import { describe, expect, it } from "vitest";
import labels from "./fixtures/labels.json";
import posts from "./fixtures/posts.json";
import { postsSchema } from "./fixtures/schema";

describe("fixtures", () => {
  it("have the expected shape", () => {
    expect(postsSchema.parse(posts)).toHaveLength(40);
  });

  // Only the ids: the labels stay empty until they are filled in by hand.
  it("have one label per post", () => {
    const postIds = posts.map((post) => post.id);

    expect(new Set(postIds).size).toBe(posts.length);
    expect(labels.map((label) => label.id)).toEqual(postIds);
  });

  it("contain only made-up handles, URIs and links", () => {
    for (const post of posts) {
      const handle = `user${post.id}`;

      expect(post.authorHandle).toBe(handle);
      expect(post.authorName).toBe(`User ${post.id}`);
      expect(post.uri).toBe(`at://example/post/${post.id}`);
      expect(post.url).toBe(`https://example.com/${handle}/post/${post.id}`);
      // No mentions or links inside the text either.
      expect(post.text).not.toMatch(/@\w|https?:|www\./i);
    }
  });
});
