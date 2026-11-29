import { requireUser } from "@/lib/auth";

// Placeholder until the search page is built (step 12).
export default async function Home() {
  await requireUser();

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
      <h1 className="text-2xl font-semibold">
        Social Listening Outreach Agent
      </h1>
      <p className="text-muted-foreground">Work in progress.</p>
    </main>
  );
}
