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

// AI calls running at the same time. The free Gemini tier allows 15 requests per
// minute and 500 per day, so calls must not all start at once.
export const MAX_CONCURRENT_AI_CALLS = 3;

// Posts judged in one AI request: 40 posts take only 2 requests.
export const JUDGE_BATCH_SIZE = 20;

// Wait before the one retry after a rate-limit error. Short, because a person is
// waiting for the search to finish.
export const AI_RETRY_WAIT_MS = 5_000;

// One hanging AI call must not use up the whole time of a server function.
export const AI_TIMEOUT_MS = 30_000;

// The judge's reason is a short note for the reviewer. Longer ones are cut.
export const MAX_REASON_LENGTH = 240;

// Posts the judge scores under this are dropped, whatever their level.
export const MIN_SCORE = 60;

// A person with a lead from the last 30 days gets no second one, whatever its status.
export const AUTHOR_COOLDOWN_DAYS = 30;

// Phrases of one search. The largest preset has 6, and every phrase adds up to
// MAX_PAGES requests to the search time.
export const MAX_KEYWORDS = 8;

export const MAX_KEYWORD_LENGTH = 100;

// The judge treats events older than 30 days as not recent, so older posts are no use.
export const MAX_SINCE_DAYS = 30;

// Time for all Bluesky searching of one search. With the AI calls (about 65 seconds
// at worst) it must stay well under the page's maxDuration.
export const FETCH_TIME_LIMIT_MS = 60_000;

// Login has its own limit, because one login is shared by several searches.
export const BLUESKY_LOGIN_TIMEOUT_MS = 10_000;
