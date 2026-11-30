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

// AI calls running at the same time, so calls do not all start at once. This does
// not limit requests per minute: MAX_DRAFTS_PER_SEARCH does that.
export const MAX_CONCURRENT_AI_CALLS = 3;

// Posts judged in one AI request: 40 posts take only 2 requests.
export const JUDGE_BATCH_SIZE = 20;

// Wait before the one retry after a rate limit (429) or a busy server (503).
// Short, because a person is waiting for the search to finish.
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

// Searches listed on the new search page. Older ones stay reachable through their leads.
export const RECENT_SEARCHES_SHOWN = 10;

// The judge treats events older than 30 days as not recent, so older posts are no use.
export const MAX_SINCE_DAYS = 30;

// Time for all Bluesky searching of one search. With judging (about 65 seconds at
// worst) and drafting (about 95) it must stay under the page's maxDuration.
export const FETCH_TIME_LIMIT_MS = 60_000;

// Login has its own limit, because one login is shared by several searches.
export const BLUESKY_LOGIN_TIMEOUT_MS = 10_000;

// Drafts written during one search, highest scores first. With 2 judge requests
// this is 14, under the free tier's 15 requests per minute. The other leads get a
// draft later through "regenerate".
export const MAX_DRAFTS_PER_SEARCH = 12;

// No new drafts are started after this time, so a slow AI cannot use up the whole
// server function.
export const DRAFT_TIME_LIMIT_MS = 30_000;

// Bluesky's limit for a post, so a draft can be sent as one reply.
export const MAX_DRAFT_LENGTH = 300;

// What the prompt asks for. Lower than the limit, so few drafts are rejected.
export const DRAFT_TARGET_LENGTH = 280;

// A draft with one of these words is rejected: it may be selling. Matched as whole
// words, in any case, also with a final "s".
export const BANNED_DRAFT_WORDS = [
  "insurance",
  "policy",
  "policies",
  "premium",
  "quote",
  "amanet",
];

// A search still "running" after this many minutes is shown as failed. The page's
// maxDuration is 5 minutes, so by then the server function was stopped (by a
// deploy or the time limit) and the search can never finish.
export const STALE_SEARCH_MINUTES = 6;

// Leads shown in the inbox, newest first. No paging: a small team reviews its
// leads well before there are this many, and the page says when more exist.
export const LEADS_SHOWN = 100;

// Searches one user may start in any 60 minutes. Each search makes up to about 14
// Gemini requests, and the free tier allows 500 a day. 10 rather than 5, because
// every reviewer signs in with the same demo account and shares this limit.
export const MAX_SEARCHES_PER_HOUR = 10;
