// Prints normalized posts for one phrase, to check the Bluesky adapter by eye.
// Run: npx tsx --env-file=.env scripts/try-bluesky.ts "we just had a baby"
// Add quotes inside the argument to search the exact phrase: '"we just had a baby"'
import { bluesky } from "@/lib/sources/bluesky";

const SINCE_DAYS = 7;
const MAX_PRINTED = 25;

async function main() {
  const query = process.argv[2];
  if (!query) {
    console.error('Give a phrase, for example: "we just had a baby"');
    process.exitCode = 1;
    return;
  }

  const since = new Date(Date.now() - SINCE_DAYS * 24 * 60 * 60 * 1000);
  const { posts } = await bluesky.search({ query, since });

  for (const post of posts.slice(0, MAX_PRINTED)) {
    console.log(`\n${post.postedAt.toISOString()} @${post.authorHandle}`);
    console.log(post.text);
    console.log(
      `link: ${post.hasLink}, hashtags: ${post.hashtagCount}, ${post.url}`,
    );
  }
  console.log(
    `\n${posts.length} posts for ${query} in the last ${SINCE_DAYS} days (showing up to ${MAX_PRINTED}).`,
  );
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
