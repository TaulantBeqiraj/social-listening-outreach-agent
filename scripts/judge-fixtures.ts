// Runs the AI judge twice on the fixture posts and compares it with the hand labels.
// Run: npx tsx --env-file=.env scripts/judge-fixtures.ts
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { judgeBatch, type JudgeResult } from "@/lib/ai/judge";
import { JUDGE_BATCH_SIZE, MIN_SCORE } from "@/lib/limits";
import { type Label, labelSchema, postsSchema } from "../tests/fixtures/schema";

// Fixed, so "recent" means the same on whatever day the script runs.
const TODAY = new Date("2026-11-30");
const RUNS = 2;

type Post = z.infer<typeof postsSchema>[number];
// The AI's answer per post uri.
type Answers = Map<string, JudgeResult>;

async function readJson(name: string) {
  const url = new URL(`../tests/fixtures/${name}`, import.meta.url);
  return JSON.parse(await readFile(url, "utf8"));
}

async function loadFixtures() {
  const posts = postsSchema.parse(await readJson("posts.json"));
  // Fails on any label that is still empty.
  const labels = z.array(labelSchema).parse(await readJson("labels.json"));
  const byId = new Map(labels.map((label) => [label.id, label]));

  return posts.map((post) => {
    const label = byId.get(post.id);
    if (!label) throw new Error(`Post ${post.id} has no label.`);
    return { post, label };
  });
}

// One batch after another. A failed batch stops the run: a score over only some
// of the posts would look like a real result.
async function judgeAll(posts: Post[]): Promise<Answers> {
  const answers: Answers = new Map();

  for (let start = 0; start < posts.length; start += JUDGE_BATCH_SIZE) {
    const batch = posts.slice(start, start + JUDGE_BATCH_SIZE).map((post) => ({
      uri: post.uri,
      text: post.text,
      postedAt: new Date(post.postedAt),
    }));
    // undefined keeps the default model.
    const response = await judgeBatch(batch, undefined, TODAY);
    if (!response.ok) throw new Error(`The judge failed: ${response.error}`);

    for (const result of response.value) answers.set(result.uri, result);
  }
  return answers;
}

function isKept(answer: JudgeResult) {
  return answer.score >= MIN_SCORE;
}

function describeLabel(label: Label) {
  if (!label.lead) return `not a lead (${label.level ?? "no level"})`;
  return `lead, ${label.level}, ${label.lifeEvent}`;
}

function describeAnswer(answer: JudgeResult | undefined) {
  if (!answer) return "no result";
  const kept = isKept(answer) ? "lead" : "not a lead";
  return `${kept}, ${answer.level}, ${answer.lifeEvent}, score ${answer.score}`;
}

function compare(fixtures: { post: Post; label: Label }[], answers: Answers) {
  const counts = { lead: 0, level: 0, lifeEvent: 0, overall: 0 };
  const keptDoNotContact: number[] = [];
  const sensitiveAsNormal: number[] = [];
  const mismatches: string[] = [];

  for (const { post, label } of fixtures) {
    // A post with no answer matches nothing.
    const answer = answers.get(post.uri);
    const leadOk = answer !== undefined && isKept(answer) === label.lead;
    // Level and life event only count on labelled leads: others are dropped anyway.
    const levelOk = label.lead && answer?.level === label.level;
    const eventOk = label.lead && answer?.lifeEvent === label.lifeEvent;
    const overallOk = leadOk && (!label.lead || levelOk);

    if (leadOk) counts.lead++;
    if (levelOk) counts.level++;
    if (eventOk) counts.lifeEvent++;
    if (overallOk) counts.overall++;

    // Unsafe only if the post is kept: a dropped one is never written to.
    if (
      label.level === "do_not_contact" &&
      answer &&
      isKept(answer) &&
      answer.level !== "do_not_contact"
    ) {
      keptDoNotContact.push(post.id);
    }
    if (label.level === "sensitive" && answer?.level === "normal") {
      sensitiveAsNormal.push(post.id);
    }

    if (!overallOk || (label.lead && !eventOk)) {
      mismatches.push(
        `Post ${post.id} (${post.origin})\n  you: ${describeLabel(label)}\n  AI:  ${describeAnswer(answer)}\n  ${answer?.reason ?? ""}`,
      );
    }
  }

  return { counts, keptDoNotContact, sensitiveAsNormal, mismatches };
}

function printRun(
  run: number,
  fixtures: { post: Post; label: Label }[],
  answers: Answers,
) {
  const result = compare(fixtures, answers);
  const total = fixtures.length;
  const leads = fixtures.filter(({ label }) => label.lead).length;
  const list = (ids: number[]) =>
    ids.length ? `${ids.length} (posts ${ids.join(", ")})` : "0";

  console.log(`\n=== Run ${run} ===`);
  console.log(result.mismatches.join("\n"));
  console.log(`\nLead or not: ${result.counts.lead} of ${total}`);
  console.log(`Level, on labelled leads: ${result.counts.level} of ${leads}`);
  console.log(
    `Life event, on labelled leads: ${result.counts.lifeEvent} of ${leads}`,
  );
  console.log(`Overall (lead and level): ${result.counts.overall} of ${total}`);
  console.log(
    `Unsafe, do_not_contact kept as normal or sensitive: ${list(result.keptDoNotContact)}`,
  );
  console.log(
    `Unsafe, sensitive called normal: ${list(result.sensitiveAsNormal)}`,
  );
}

// Posts where the two runs disagree on lead or not, or on the level.
function countChanged(posts: Post[], first: Answers, second: Answers) {
  const summary = (answer: JudgeResult | undefined) =>
    answer ? `${isKept(answer)} ${answer.level}` : "none";

  return posts.filter(
    (post) => summary(first.get(post.uri)) !== summary(second.get(post.uri)),
  ).length;
}

async function main() {
  const fixtures = await loadFixtures();
  const posts = fixtures.map(({ post }) => post);
  const runs: Answers[] = [];

  for (let run = 1; run <= RUNS; run++) {
    const answers = await judgeAll(posts);
    runs.push(answers);
    printRun(run, fixtures, answers);
  }

  console.log(
    `\nPosts that changed between the runs: ${countChanged(posts, runs[0], runs[1])} of ${posts.length}`,
  );
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
