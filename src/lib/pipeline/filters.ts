// The free filters that run before any AI call. They are pure functions: no
// database, network or clock, so each one is easy to test.
import { MAX_HASHTAGS, MAX_POSTS_TO_AI } from "@/lib/limits";
import type { NormalizedPost } from "@/lib/sources/types";

function newestFirst(posts: NormalizedPost[]) {
  // A copy, because sort() would change the caller's list.
  return [...posts].sort((a, b) => b.postedAt.getTime() - a.postedAt.getTime());
}

// Bluesky's "since" uses its own sort time, so our postedAt can still be older.
export function removeOutsideWindow(posts: NormalizedPost[], since: Date) {
  return posts.filter((post) => post.postedAt >= since);
}

// Posts that are already leads, including dismissed ones.
export function removeStored(posts: NormalizedPost[], storedUris: Set<string>) {
  return posts.filter((post) => !storedUris.has(post.uri));
}

// People who already got a lead recently, from a different post.
export function removeRecentAuthors(
  posts: NormalizedPost[],
  recentAuthorIds: Set<string>,
) {
  return posts.filter((post) => !recentAuthorIds.has(post.authorId));
}

// The same post can be found by more than one phrase.
export function removeDuplicates(posts: NormalizedPost[]) {
  return [...new Map(posts.map((post) => [post.uri, post])).values()];
}

// Posts with links are mostly ads, news and fundraising pages.
export function removeWithLinks(posts: NormalizedPost[]) {
  return posts.filter((post) => !post.hasLink);
}

export function removeTooManyHashtags(posts: NormalizedPost[]) {
  return posts.filter((post) => post.hashtagCount <= MAX_HASHTAGS);
}

// One person should become at most one lead per search.
export function keepNewestPerAuthor(posts: NormalizedPost[]) {
  const seenAuthors = new Set<string>();

  return newestFirst(posts).filter((post) => {
    if (seenAuthors.has(post.authorId)) return false;
    seenAuthors.add(post.authorId);
    return true;
  });
}

// Sorted first, so the phrase that was searched first cannot fill every place.
export function capPosts(posts: NormalizedPost[]) {
  return newestFirst(posts).slice(0, MAX_POSTS_TO_AI);
}

export function applyFilters(
  posts: NormalizedPost[],
  {
    since,
    storedUris,
    recentAuthorIds,
  }: { since: Date; storedUris: Set<string>; recentAuthorIds: Set<string> },
) {
  let kept = removeOutsideWindow(posts, since);
  kept = removeStored(kept, storedUris);
  // Before the cap, so skipped people do not use up places.
  kept = removeRecentAuthors(kept, recentAuthorIds);
  kept = removeDuplicates(kept);
  kept = removeWithLinks(kept);
  kept = removeTooManyHashtags(kept);
  // After the filters above: otherwise an author's newest post, with a link,
  // would push out their older good post and then be removed itself.
  kept = keepNewestPerAuthor(kept);

  return { posts: capPosts(kept), countBeforeCap: kept.length };
}
