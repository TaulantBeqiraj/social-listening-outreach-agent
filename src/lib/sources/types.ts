// What every source returns, so the pipeline does not care where a post came from.
export type NormalizedPost = {
  platform: "bluesky";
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
