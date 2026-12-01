import Link from "next/link";
import { signOut } from "@/actions/auth";
import { AppNav } from "@/components/app-nav";
import { LogoMark } from "@/components/logo-mark";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { avatarInitial } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Layouts do not re-run on client-side navigation, so every page under this
  // one must also call requireUser() itself.
  const user = await requireUser();

  // The badge on "Leads": how much work is waiting. Owner checked through the search.
  // A failed count only hides the badge: an error in this layout would replace
  // every page, and (app)/error.tsx cannot catch errors of its own layout.
  const newLeadCount = await prisma.lead
    .count({ where: { status: "new", search: { userId: user.id } } })
    .catch(() => 0);
  const email = user.email ?? "";

  return (
    <>
      {/* Sticky and slightly see-through, as in the prototype. Always one row.
          What does not fit is left out, never cut short or wrapped:
          - the email and avatar appear together from lg (1024px), where even a
            long email fits in full;
          - the name "Outreach Agent" appears from sm (640px);
          - the logo tile is hidden under 360px, the narrowest phones. */}
      <header className="bg-card/85 shadow-header sticky top-0 z-10 border-b backdrop-blur-md">
        <div className="mx-auto flex max-w-280 items-center gap-3 px-4 py-3 sm:gap-6 sm:px-6">
          {/* The logo goes home (New search). It is not a nav tab, so it never
              gets aria-current; AppNav marks the current page. The label starts
              with the visible name, so voice control ("click Outreach Agent")
              still works. */}
          <Link
            href="/"
            aria-label="Outreach Agent, home"
            className="focus-visible:ring-ring/50 hidden shrink-0 items-center gap-2.5 rounded-lg text-[15px] font-semibold whitespace-nowrap outline-none focus-visible:ring-3 min-[360px]:flex"
          >
            <LogoMark />
            <span className="hidden sm:inline">Outreach Agent</span>
          </Link>
          <div className="grow">
            <AppNav newLeadCount={newLeadCount} />
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="bg-avatar text-primary-soft-foreground hidden size-7.5 shrink-0 items-center justify-center rounded-full text-xs font-semibold lg:flex"
            >
              {avatarInitial(email) ?? "?"}
            </span>
            <span className="text-subtle-foreground hidden whitespace-nowrap lg:inline">
              {email}
            </span>
            <form action={signOut}>
              <Button type="submit" variant="outline" className="h-8.5 px-3">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>
      {children}
    </>
  );
}
