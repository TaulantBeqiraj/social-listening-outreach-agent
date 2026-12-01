// One search from start to end: fetch, filter, judge, draft, save. The Search row holds
// the result, so a failure is stored there and not thrown to the caller.
import type { LifeEvent } from "@/generated/prisma/enums";
import { type AIError, getModel } from "@/lib/ai/client";
import { judgeBatch, type JudgeResult } from "@/lib/ai/judge";
import {
  AUTHOR_COOLDOWN_DAYS,
  FETCH_TIME_LIMIT_MS,
  JUDGE_BATCH_SIZE,
  MAX_CONCURRENT_AI_CALLS,
  MIN_SCORE,
} from "@/lib/limits";
import { draftLeads } from "@/lib/pipeline/draft-leads";
import { applyFilters } from "@/lib/pipeline/filters";
import { quotePhrase } from "@/lib/pipeline/presets";
import { prisma } from "@/lib/prisma";
import { bluesky } from "@/lib/sources/bluesky";
import {
  type NormalizedPost,
  PLATFORM,
  type SourceAdapter,
} from "@/lib/sources/types";

const DAY_MS = 24 * 60 * 60 * 1000;

export type SearchInput = {
  keywords: string[];
  // Only stored as a label. Each lead's life event comes from the judge.
  lifeEvent?: LifeEvent;
  sinceDays: number;
};

export type SearchOutcome = {
  searchId: string;
  status: "done" | "failed";
  // The reason for a failure, or a note on an incomplete search.
  error: string | null;
};

// An error whose message was written for the user. Other errors are never shown.
class SearchError extends Error {}

export function buildQueries(keywords: string[]) {
  const queries = keywords.map((keyword) => {
    // Typed quotes (straight or curly) are removed, so nothing is quoted twice.
    const text = keyword.replace(/["“”]/g, "").trim();
    const isPhrase = /\s/.test(text) && !text.startsWith("#");
    return isPhrase ? quotePhrase(text) : text;
  });
  return [...new Set(queries.filter(Boolean))];
}

// One phrase after another, to stay far from Bluesky's rate limits.
async function fetchPosts(
  source: SourceAdapter,
  queries: string[],
  since: Date,
) {
  const signal = AbortSignal.timeout(FETCH_TIME_LIMIT_MS);
  const posts: NormalizedPost[] = [];
  let unreadableCount = 0;
  let timedOut = false;

  for (const query of queries) {
    if (signal.aborted) {
      timedOut = true;
      break;
    }
    try {
      const found = await source.search({ query, since, signal });
      posts.push(...found.posts);
      unreadableCount += found.unreadableCount;
      timedOut ||= found.timedOut;
    } catch (error) {
      // A rate limit or network error. The adapter's messages are readable.
      throw new SearchError((error as Error).message);
    }
  }

  if (timedOut && posts.length === 0) {
    throw new SearchError("Bluesky took too long to answer. Try again later.");
  }
  return { posts, unreadableCount, timedOut };
}

// What the database already has about the fetched posts and their authors.
async function loadAlreadyKnown(userId: string, posts: NormalizedPost[]) {
  const stored = await prisma.lead.findMany({
    where: {
      platform: PLATFORM.bluesky,
      postUri: { in: posts.map((post) => post.uri) },
    },
    select: { postUri: true },
  });
  const recent = await prisma.lead.findMany({
    where: {
      authorId: { in: posts.map((post) => post.authorId) },
      createdAt: {
        gte: new Date(Date.now() - AUTHOR_COOLDOWN_DAYS * DAY_MS),
      },
      search: { userId },
    },
    select: { authorId: true },
  });

  return {
    storedUris: new Set(stored.map((lead) => lead.postUri)),
    recentAuthorIds: new Set(recent.map((lead) => lead.authorId)),
  };
}

// Judges in batches, a few at the same time. A failed batch does not stop the others.
async function judgeAll(
  posts: NormalizedPost[],
  model: ReturnType<typeof getModel>,
) {
  const batches: NormalizedPost[][] = [];
  for (let i = 0; i < posts.length; i += JUDGE_BATCH_SIZE) {
    batches.push(posts.slice(i, i + JUDGE_BATCH_SIZE));
  }

  const results: JudgeResult[] = [];
  const errors: AIError[] = [];

  for (let i = 0; i < batches.length; i += MAX_CONCURRENT_AI_CALLS) {
    const responses = await Promise.all(
      batches
        .slice(i, i + MAX_CONCURRENT_AI_CALLS)
        .map((batch) => judgeBatch(batch, model)),
    );
    for (const response of responses) {
      if (response.ok) results.push(...response.value);
      else errors.push(response.error);
    }
  }

  const allFailed = batches.length > 0 && errors.length === batches.length;
  if (allFailed) {
    throw new SearchError(
      errors.includes("rate_limit")
        ? "The AI limit was reached. Try again later."
        : "The AI could not judge the posts. Try again later.",
    );
  }
  return results;
}

// One rule for every level: under MIN_SCORE is not a lead.
function toLeads(
  searchId: string,
  posts: NormalizedPost[],
  results: JudgeResult[],
) {
  const byUri = new Map(results.map((result) => [result.uri, result]));

  return posts.flatMap((post) => {
    const result = byUri.get(post.uri);
    if (!result || result.score < MIN_SCORE) return [];

    // Listed one by one: only these fields of a post are ever stored.
    return [
      {
        searchId,
        platform: post.platform,
        postUri: post.uri,
        postUrl: post.url,
        authorId: post.authorId,
        authorHandle: post.authorHandle,
        authorName: post.authorName,
        text: post.text,
        postedAt: post.postedAt,
        lifeEvent: result.lifeEvent,
        score: result.score,
        level: result.level,
        reason: result.reason,
      },
    ];
  });
}

function getJudgeModel() {
  try {
    return getModel();
  } catch {
    throw new SearchError("The AI is not set up: AI_MODEL is missing.");
  }
}

export async function runPipeline(
  userId: string,
  input: SearchInput,
  source: SourceAdapter = bluesky,
): Promise<SearchOutcome> {
  const { id: searchId } = await prisma.search.create({
    data: {
      userId,
      keywords: input.keywords,
      lifeEvent: input.lifeEvent,
      sinceDays: input.sinceDays,
    },
    select: { id: true },
  });

  // Filled in step by step, so a failed search still shows how far it got.
  const counts = {
    fetchedCount: 0,
    unreadableCount: 0,
    filteredCount: 0,
    sentToAiCount: 0,
    judgedCount: 0,
  };

  try {
    // First, so a missing setting fails before anything is fetched.
    const model = getJudgeModel();
    const since = new Date(Date.now() - input.sinceDays * DAY_MS);

    const fetched = await fetchPosts(
      source,
      buildQueries(input.keywords),
      since,
    );
    counts.unreadableCount = fetched.unreadableCount;
    counts.fetchedCount = fetched.posts.length + fetched.unreadableCount;

    const known = await loadAlreadyKnown(userId, fetched.posts);
    const { posts, countBeforeCap } = applyFilters(fetched.posts, {
      since,
      ...known,
    });
    counts.filteredCount = countBeforeCap;
    counts.sentToAiCount = posts.length;

    // With no posts there are no batches, so the AI is not called.
    const results = await judgeAll(posts, model);
    counts.judgedCount = results.length;

    const notes: string[] = [];
    if (fetched.timedOut) {
      notes.push("Bluesky was slow, so not all posts were fetched.");
    }
    const notJudged = posts.length - results.length;
    if (notJudged > 0) notes.push(`${notJudged} posts could not be judged.`);

    // A missing draft never fails the search: the lead is saved without it.
    const drafted = await draftLeads(toLeads(searchId, posts, results), model);
    if (drafted.rejected > 0) {
      notes.push(`Drafts rejected by the safety checks: ${drafted.rejected}.`);
    }
    if (drafted.skipped > 0) {
      notes.push(
        `Leads without a draft because of the draft limit, time limit or AI limit: ${drafted.skipped}.`,
      );
    }
    if (drafted.failed > 0) {
      notes.push(`Drafts that could not be written: ${drafted.failed}.`);
    }
    const note = notes.join(" ") || null;

    // Together, so the counts never disagree with the saved leads.
    await prisma.$transaction(async (tx) => {
      // skipDuplicates: a search running at the same time may have saved a post.
      const { count } = await tx.lead.createMany({
        data: drafted.leads,
        skipDuplicates: true,
      });
      await tx.search.update({
        where: { id: searchId },
        data: { ...counts, leadCount: count, status: "done", error: note },
      });
    });

    return { searchId, status: "done", error: note };
  } catch (error) {
    let message = "The search failed. Try again.";
    if (error instanceof SearchError) {
      message = error.message;
    } else {
      // Only the type: a database error message could repeat post text.
      console.error("Search failed:", (error as Error).name);
    }

    await prisma.search.update({
      where: { id: searchId },
      data: { ...counts, status: "failed", error: message },
    });
    return { searchId, status: "failed", error: message };
  }
}
