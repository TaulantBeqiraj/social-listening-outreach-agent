// Adds the sample searches and leads for the demo user, or removes them.
// Run:    npx tsx --env-file=.env scripts/seed-demo.ts
// Remove: npx tsx --env-file=.env scripts/seed-demo.ts --remove
//
// Safe to run again: it first deletes its own sample data, then writes it fresh,
// so statuses changed while testing go back to the start. It only touches rows
// with the sample markers (src/lib/sample-data.ts), never other data.
import { createClient } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";
import { SAMPLE_SEARCH_ID_PREFIX } from "@/lib/sample-data";
import { PLATFORM } from "@/lib/sources/types";
import { buildDemoSearches } from "./demo-data";

function readEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name} in .env`);
  }
  return value;
}

// The demo user's id. Users live in Supabase's own schema, so the admin API
// finds them; the secret key is only ever used in scripts.
async function findDemoUserId() {
  const supabase = createClient(
    readEnv("NEXT_PUBLIC_SUPABASE_URL"),
    readEnv("SUPABASE_SECRET_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  // Sign-ups are off, so the project has a handful of users: one page is enough.
  const { data, error } = await supabase.auth.admin.listUsers({
    perPage: 1000,
  });
  if (error) {
    throw new Error(`Could not list users: ${error.code ?? error.status}`);
  }
  const email = readEnv("DEMO_USER_EMAIL").toLowerCase();
  const user = data.users.find((u) => u.email?.toLowerCase() === email);
  if (!user) {
    throw new Error(
      "The demo user does not exist. Run scripts/create-demo-user.ts first.",
    );
  }
  return user.id;
}

// Only rows with a sample marker. Deleting the searches also deletes their leads
// (onDelete: Cascade); the first line catches any sample lead outside them.
function deleteSampleData() {
  return [
    prisma.lead.deleteMany({ where: { platform: PLATFORM.sample } }),
    prisma.search.deleteMany({
      where: { id: { startsWith: SAMPLE_SEARCH_ID_PREFIX } },
    }),
  ];
}

async function main() {
  const remove = process.argv.includes("--remove");

  if (remove) {
    const [leads, searches] = await prisma.$transaction(deleteSampleData());
    console.log(
      `Removed ${searches.count} sample searches and ${leads.count} sample leads.`,
    );
    return;
  }

  const userId = await findDemoUserId();
  const searches = buildDemoSearches(userId, new Date());

  // One transaction: if any write fails, nothing is deleted or half-written.
  await prisma.$transaction([
    ...deleteSampleData(),
    ...searches.map((data) => prisma.search.create({ data })),
  ]);

  const leadCount = searches.reduce((sum, s) => sum + s.leadCount, 0);
  console.log(
    `Seeded ${searches.length} sample searches with ${leadCount} sample leads.`,
  );
}

main()
  .catch((error) => {
    console.error("Failed:", (error as Error).message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
