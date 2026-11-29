// What every source returns, so the pipeline does not care where a post came from.
export type NormalizedPost = {
  platform: "bluesky";
  // The platform's own id for the post, used to recognise posts we already stored.
  uri: string;
  // The link a person opens in the browser.
  url: string;
  // The platform's permanent id for the account. Handles can change or be broken.
  // Only used while filtering: it has no database column.
  authorId: string;
  authorHandle: string;
  authorName: string | null;
  text: string;
  postedAt: Date;
  hasLink: boolean;
  hashtagCount: number;
};

export type SourceAdapter = {
  // Searches one phrase. Looping over several phrases is the pipeline's job.
  search(input: { query: string; since: Date }): Promise<NormalizedPost[]>;
};
