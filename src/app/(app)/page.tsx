import { TestSearchButton } from "@/components/test-search-button";
import { requireUser } from "@/lib/auth";

// A search runs as a server action of this page, and this is its time limit in
// seconds: up to 60 for Bluesky, about 65 for the AI at worst, plus the database.
export const maxDuration = 180;

// Placeholder until the search page is built (step 12).
export default async function Home() {
  await requireUser();

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
      <h1 className="text-2xl font-semibold">
        Social Listening Outreach Agent
      </h1>
      <p className="text-muted-foreground">Work in progress.</p>
      <TestSearchButton />
    </main>
  );
}
