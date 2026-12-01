// Every value Lead.platform can have. The column is a plain string in the
// database, so code always uses these names and the type check catches a typo.
// "sample" is demo data written by scripts/seed-demo.ts, see sample-data.ts.
export const PLATFORM = {
  bluesky: "bluesky",
  sample: "sample",
} as const;

export type Platform = (typeof PLATFORM)[keyof typeof PLATFORM];

// What every source returns, so the pipeline does not care where a post came from.
export type NormalizedPost = {
  // Only real sources: a source never returns sample posts.
  platform: Exclude<Platform, typeof PLATFORM.sample>;
  // The platform's own id for the post, used to recognise posts we already stored.
  uri: string;
  // The link a person opens in the browser.
  url: string;
  // The platform's permanent id for the account. Handles can change or be broken.
  // Stored with a lead, to skip people who already have a recent one.
  authorId: string;
  authorHandle: string;
  authorName: string | null;
  text: string;
  postedAt: Date;
  hasLink: boolean;
  hashtagCount: number;
};

export type SourceResult = {
  posts: NormalizedPost[];
  // Posts the source returned but the adapter could not read.
  unreadableCount: number;
  // True if the signal stopped the search early, so there may be more posts.
  timedOut: boolean;
};

export type SourceAdapter = {
  // Searches one phrase. Looping over several phrases is the pipeline's job.
  // When "signal" aborts, it returns what it has instead of throwing.
  search(input: {
    query: string;
    since: Date;
    signal?: AbortSignal;
  }): Promise<SourceResult>;
};
