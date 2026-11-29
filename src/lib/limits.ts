// All limits of the app live here, so they can be found and changed in one place.

// The most posts Bluesky's searchPosts returns in one page.
export const PAGE_SIZE = 100;

// Pages fetched per phrase. 300 posts is plenty to filter down from, and it keeps
// one search short and far from Bluesky's rate limits.
export const MAX_PAGES = 3;
