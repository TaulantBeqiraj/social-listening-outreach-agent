import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// PLACEHOLDER (step 13): shows the post, so the leads of a search have somewhere
// to open. Step 15 replaces it with the review screen.
export default async function LeadPage({ params }: PageProps<"/leads/[id]">) {
  const user = await requireUser();
  const { id } = await params;

  // A lead belongs to the user of its search; another user's lead looks missing.
  const lead = await prisma.lead.findFirst({
    where: { id, search: { userId: user.id } },
    select: { searchId: true, authorHandle: true, text: true, postUrl: true },
  });
  if (!lead) notFound();

  return (
    <main className="mx-auto flex w-full max-w-280 flex-col gap-4 px-6 pt-8 pb-12">
      <Link
        href={`/searches/${lead.searchId}`}
        className="text-subtle-foreground w-fit text-[13px] underline-offset-4 hover:underline"
      >
        ← Back to the search
      </Link>
      <h1 className="text-[28px] font-semibold tracking-tight">Lead</h1>
      <p className="text-subtle-foreground">@{lead.authorHandle}</p>
      <p className="whitespace-pre-line">{lead.text}</p>
      <a
        href={lead.postUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="w-fit underline underline-offset-4"
      >
        Open the original post
      </a>
    </main>
  );
}
