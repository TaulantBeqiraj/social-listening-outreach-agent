import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// PLACEHOLDER (step 12): shows the outcome of a search, so the new search page has
// somewhere to land. Step 13 replaces it with the funnel and the leads.
export default async function SearchPage({
  params,
}: PageProps<"/searches/[id]">) {
  const user = await requireUser();
  const { id } = await params;

  // userId in the filter: another user's search looks the same as a missing one.
  const search = await prisma.search.findFirst({
    where: { id, userId: user.id },
    select: { status: true, error: true, leadCount: true },
  });
  if (!search) notFound();

  return (
    <main className="mx-auto flex w-full max-w-280 flex-col gap-2 px-6 pt-8 pb-12">
      <h1 className="text-[28px] font-semibold tracking-tight">Search</h1>
      <p>Status: {search.status}</p>
      <p>Leads: {search.leadCount}</p>
      {search.error && <p className="text-subtle-foreground">{search.error}</p>}
      <Link href="/" className="underline underline-offset-4">
        Back to new search
      </Link>
    </main>
  );
}
