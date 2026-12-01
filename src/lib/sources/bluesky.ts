import { Agent, AtUri, CredentialSession, XRPCError } from "@atproto/api";
import { z } from "zod";
import { BLUESKY_LOGIN_TIMEOUT_MS, MAX_PAGES, PAGE_SIZE } from "@/lib/limits";
import {
  type NormalizedPost,
  PLATFORM,
  type SourceAdapter,
} from "@/lib/sources/types";

// The only two Bluesky calls in the app are login and searchPosts. Nothing here writes.
const SERVICE_URL = "https://bsky.social";

const LINK_FEATURE = "app.bsky.richtext.facet#link";
const TAG_FEATURE = "app.bsky.richtext.facet#tag";
const EXTERNAL_EMBED = "app.bsky.embed.external";
const RECORD_WITH_MEDIA_EMBED = "app.bsky.embed.recordWithMedia";

// A GIF is stored like a link card. This host was seen in live results on
// 29 November 2026. Without this rule, a happy post with a GIF would count as a link.
const GIF_HOST = "static.klipy.com";

const mediaSchema = z.object({
  $type: z.string(),
  // Set on a link card.
  external: z.object({ uri: z.string() }).optional(),
});

const embedSchema = mediaSchema.extend({
  // Set on a quote post that also has media, which can be a link card.
  media: mediaSchema.optional(),
});

// The part of a post we read. The library types "record" as unknown, because any
// app can write it, so it is checked before use.
const postSchema = z.object({
  uri: z.string(),
  indexedAt: z.iso.datetime({ offset: true }),
  author: z.object({
    did: z.string(),
    handle: z.string(),
    displayName: z.string().optional(),
  }),
  record: z.object({
    text: z.string(),
    createdAt: z.iso.datetime({ offset: true }),
    facets: z
      .array(
        z.object({
          features: z.array(
            z.object({ $type: z.string(), tag: z.string().optional() }),
          ),
        }),
      )
      .optional(),
    tags: z.array(z.string()).optional(),
    embed: embedSchema.optional(),
  }),
});

type PostRecord = z.infer<typeof postSchema>["record"];

function isLinkCard(embed: z.infer<typeof mediaSchema> | undefined) {
  if (embed?.$type !== EXTERNAL_EMBED) return false;

  const uri = embed.external?.uri ?? "";
  return !(URL.canParse(uri) && new URL(uri).hostname === GIF_HOST);
}

function hasLink(record: PostRecord) {
  const hasLinkFacet = record.facets?.some((facet) =>
    facet.features.some((feature) => feature.$type === LINK_FEATURE),
  );
  const hasLinkCard =
    isLinkCard(record.embed) ||
    (record.embed?.$type === RECORD_WITH_MEDIA_EMBED &&
      isLinkCard(record.embed.media));
  // Some apps post a URL as plain text, without marking it as a link.
  const hasUrlInText = /https?:\/\//i.test(record.text);

  return Boolean(hasLinkFacet) || hasLinkCard || hasUrlInText;
}

function countHashtags(record: PostRecord) {
  const facetTags = (record.facets ?? [])
    .flatMap((facet) => facet.features)
    .filter((feature) => feature.$type === TAG_FEATURE)
    .map((feature) => feature.tag ?? "");
  const allTags = [...facetTags, ...(record.tags ?? [])];

  // The same tag can be listed in both places, so each one is counted once.
  return new Set(allTags.filter(Boolean).map((tag) => tag.toLowerCase())).size;
}

function buildPostUrl(author: { did: string; handle: string }, uri: string) {
  // Bluesky returns "handle.invalid" for a broken handle. The DID always works.
  const profile =
    author.handle === "handle.invalid" ? author.did : author.handle;
  return `https://bsky.app/profile/${profile}/post/${new AtUri(uri).rkey}`;
}

// Returns null for a post we cannot read, so one odd post never fails a search.
export function normalizePost(post: unknown): NormalizedPost | null {
  const parsed = postSchema.safeParse(post);
  if (!parsed.success) return null;
  const { uri, indexedAt, author, record } = parsed.data;

  // createdAt is set by the author's app and can be wrong, even in the future.
  // indexedAt is set by Bluesky, so the earlier of the two is the safer date.
  const postedAt = new Date(
    Math.min(Date.parse(record.createdAt), Date.parse(indexedAt)),
  );

  return {
    platform: PLATFORM.bluesky,
    uri,
    url: buildPostUrl(author, uri),
    authorId: author.did,
    authorHandle: author.handle,
    authorName: author.displayName || null,
    text: record.text,
    postedAt,
    hasLink: hasLink(record),
    hashtagCount: countHashtags(record),
  };
}

function readEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name}`);
  }
  return value;
}

// login() takes no abort signal, so the timeout is added here. The session's own
// calls (login, refresh) pass a URL. Searches pass a Request, which already
// carries the signal given to searchPosts.
const fetchWithLoginTimeout: typeof fetch = (input, init) => {
  if (input instanceof Request) return fetch(input, init);

  const signal = AbortSignal.timeout(BLUESKY_LOGIN_TIMEOUT_MS);
  return fetch(input, { ...init, signal });
};

async function logIn() {
  const session = new CredentialSession(
    new URL(SERVICE_URL),
    fetchWithLoginTimeout,
  );
  await session.login({
    identifier: readEnv("BLUESKY_HANDLE"),
    password: readEnv("BLUESKY_APP_PASSWORD"),
  });
  return { session, agent: new Agent(session) };
}

// Bluesky allows 30 logins per 5 minutes and 300 per day for an account, so one
// login is reused. We keep the promise, not the result, so two searches that
// start together share it.
let login: ReturnType<typeof logIn> | undefined;

async function getAgent() {
  // The session is gone if the library could not refresh it: log in again.
  // "login === previous" stops a second caller from dropping the new login.
  const previous = login;
  if (previous && !(await previous).session.hasSession && login === previous) {
    login = undefined;
  }

  login ??= logIn().catch((error) => {
    // Forget a failed login, so the next search can try again.
    login = undefined;
    throw error;
  });
  return (await login).agent;
}

// Turns library errors into a message that can be shown to the user.
function toReadableError(error: unknown) {
  if (!(error instanceof XRPCError)) return error;

  let message = "Bluesky is not available right now. Try again later.";
  if (error.status === 401) {
    message = "Bluesky rejected the login. Check the handle and app password.";
  } else if (error.status === 429) {
    message = "Bluesky's rate limit was reached. Wait a few minutes.";
  }
  return new Error(message, { cause: error });
}

async function search({
  query,
  since,
  signal,
}: Parameters<SourceAdapter["search"]>[0]) {
  const posts: NormalizedPost[] = [];
  let unreadableCount = 0;
  let timedOut = false;
  let cursor: string | undefined;

  try {
    const agent = await getAgent();

    for (let page = 0; page < MAX_PAGES; page++) {
      if (signal?.aborted) {
        timedOut = true;
        break;
      }

      const { data } = await agent.app.bsky.feed.searchPosts(
        {
          q: query,
          lang: "en",
          since: since.toISOString(),
          sort: "latest",
          limit: PAGE_SIZE,
          cursor,
        },
        { signal },
      );
      for (const raw of data.posts) {
        const post = normalizePost(raw);
        if (post) posts.push(post);
        else unreadableCount++;
      }

      cursor = data.cursor;
      if (!cursor) break;
    }
  } catch (error) {
    // Our own time limit cancelled the request: keep the pages we already have.
    if (!signal?.aborted) throw toReadableError(error);
    timedOut = true;
  }

  return { posts, unreadableCount, timedOut };
}

export const bluesky: SourceAdapter = { search };
