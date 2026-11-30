// Prints a draft for every fixture lead that may be contacted, to be read by a person.
// Run: npx tsx --env-file=.env scripts/draft-fixtures.ts
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { draftMessage } from "@/lib/ai/draft";
import { labelSchema, postsSchema } from "../tests/fixtures/schema";

// One call every 4.5 seconds is about 13 per minute, under the limit of 15.
const PAUSE_MS = 4_500;

async function readJson(name: string) {
  const url = new URL(`../tests/fixtures/${name}`, import.meta.url);
  return JSON.parse(await readFile(url, "utf8"));
}

async function main() {
  const posts = postsSchema.parse(await readJson("posts.json"));
  const labels = z.array(labelSchema).parse(await readJson("labels.json"));
  const byId = new Map(labels.map((label) => [label.id, label]));
  let count = 0;

  for (const post of posts) {
    // The level and life event come from the hand labels, so only drafting is tested.
    const label = byId.get(post.id);
    if (!label?.lead || !label.level || !label.lifeEvent) continue;
    if (label.level === "do_not_contact") continue;

    const result = await draftMessage(
      { text: post.text, lifeEvent: label.lifeEvent },
      label.level,
    );
    count++;
    console.log(`\n--- ${count}. Post ${post.id} (${label.level}) ---`);
    console.log(`Post:  ${post.text}`);
    console.log(
      result.ok
        ? `Draft (${result.value.length} characters): ${result.value}`
        : `No draft: ${result.error}`,
    );
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
