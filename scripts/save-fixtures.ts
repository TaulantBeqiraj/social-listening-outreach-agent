// Fetches real posts as material for the test fixtures, into a file OUTSIDE the
// repository. The repository is public and the exact text of a post can be searched
// to find its author, so reword the posts and then delete the file.
// Run: npx tsx --env-file=.env scripts/save-fixtures.ts
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyFilters } from "@/lib/pipeline/filters";
import { PRESETS, quotePhrase } from "@/lib/pipeline/presets";
import { bluesky } from "@/lib/sources/bluesky";

const SINCE_DAYS = 30;
const MAX_PER_EVENT = 15;

// loss_of_parent is left out on purpose: those fixtures are written from scratch,
// so no real grieving person's post is ever fetched for them.
const EVENTS = ["new_home", "new_baby", "new_business"] as const;

async function fetchForEvent(lifeEvent: (typeof EVENTS)[number], since: Date) {
  const posts = [];
  for (const phrase of PRESETS[lifeEvent]) {
    const found = await bluesky.search({ query: quotePhrase(phrase), since });
    posts.push(...found.posts);
  }

  // The same filters as a real search, so the judge is measured on similar posts.
  const filtered = applyFilters(posts, {
    since,
    storedUris: new Set(),
    recentAuthorIds: new Set(),
  });

  // No handle, name, link or URI: rewording needs none of them.
  return filtered.posts.slice(0, MAX_PER_EVENT).map((post) => ({
    lifeEvent,
    postedAt: post.postedAt.toISOString().slice(0, 10),
    text: post.text,
  }));
}

async function main() {
  const since = new Date(Date.now() - SINCE_DAYS * 24 * 60 * 60 * 1000);
  const saved = [];

  for (const lifeEvent of EVENTS) {
    const posts = await fetchForEvent(lifeEvent, since);
    // Only counts are printed, never post text.
    console.log(`${lifeEvent}: ${posts.length} posts`);
    saved.push(...posts);
  }

  const folder = await mkdtemp(join(tmpdir(), "raw-posts-"));
  const file = join(folder, "raw.json");
  await writeFile(file, JSON.stringify(saved, null, 2), { mode: 0o600 });
  console.log(`\nSaved to ${file}\nDelete it after rewording.`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
