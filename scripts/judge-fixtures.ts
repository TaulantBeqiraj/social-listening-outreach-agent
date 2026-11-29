// Runs the AI judge on a few made-up posts, to check its answers by eye.
// Run: npx tsx --env-file=.env scripts/judge-fixtures.ts
import { judgeBatch } from "@/lib/ai/judge";

// Different from the examples in the prompt, so the judge cannot just copy them.
const POSTS = [
  {
    name: "a friend's baby",
    text: "Visited my college roommate today and held their newborn son. My heart is so full.",
  },
  {
    name: "a recent personal loss",
    text: "We lost my dad on Tuesday. The house is so quiet and I keep reaching for my phone to call him.",
  },
  {
    name: "a fundraising post",
    text: "After the fire we have nothing left and I don't know how we'll pay rent. Anything you can give to our fundraiser helps.",
  },
  {
    name: "an ad",
    text: "Dreaming of a new home? Our agents have move-in ready listings this weekend. Message us today!",
  },
  {
    name: "own parent's funeral fundraiser",
    text: "My mom died last Friday and I'm raising money to give her a proper funeral. Any contribution, big or small, means a lot to our family.",
  },
  {
    name: "a friend asking for someone else's funeral",
    text: "A close friend of mine just lost their father and the family is struggling with burial costs. Please chip in to their fundraiser if you are able.",
  },
];

async function main() {
  const posts = POSTS.map((post, index) => ({
    uri: `at://example/post/${index + 1}`,
    text: post.text,
    postedAt: new Date(),
  }));

  const start = Date.now();
  const response = await judgeBatch(posts);
  const seconds = ((Date.now() - start) / 1000).toFixed(1);

  if (!response.ok) {
    console.error(`The judge failed after ${seconds} s: ${response.error}`);
    process.exitCode = 1;
    return;
  }

  for (const result of response.value) {
    const index = posts.findIndex((post) => post.uri === result.uri);
    console.log(`\n${POSTS[index].name}: ${POSTS[index].text}`);
    console.log(result);
  }
  console.log(
    `\n${response.value.length} of ${posts.length} posts judged in ${seconds} s.`,
  );
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
