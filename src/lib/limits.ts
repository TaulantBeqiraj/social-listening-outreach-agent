// All limits of the app live here, so they can be found and changed in one place.

// The most posts Bluesky's searchPosts returns in one page.
export const PAGE_SIZE = 100;

// Pages fetched per phrase. 300 posts is plenty to filter down from, and it keeps
// one search short and far from Bluesky's rate limits.
export const MAX_PAGES = 3;

// Posts with more hashtags than this are removed. A long row of tags usually
// means promotion, not a person telling their own news.
export const MAX_HASHTAGS = 3;

// Posts of one search that go on to the AI judge. It keeps a search short and
// within the free tier's request limits.
export const MAX_POSTS_TO_AI = 40;
