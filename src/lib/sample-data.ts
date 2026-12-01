// How sample (demo) data is recognised, without a column of its own.
// The seed script (scripts/seed-demo.ts) writes it; the app labels it "Sample".
import { PLATFORM } from "@/lib/sources/types";

// Sample searches have readable fixed ids like "sample-new-baby". Real search ids
// are UUIDs, so they can never start with this.
export const SAMPLE_SEARCH_ID_PREFIX = "sample-";

export function isSampleSearch(searchId: string) {
  return searchId.startsWith(SAMPLE_SEARCH_ID_PREFIX);
}

// Sample leads have the platform PLATFORM.sample. The pipeline only looks up
// PLATFORM.bluesky posts, so a sample lead never blocks a real post.
export function isSampleLead(platform: string) {
  return platform === PLATFORM.sample;
}
