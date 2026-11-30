import { Rss } from "lucide-react";
import { signOut } from "@/actions/auth";
import { AppNav } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Layouts do not re-run on client-side navigation, so every page under this
  // one must also call requireUser() itself.
  const user = await requireUser();

  return (
    <>
      <header className="bg-card border-b">
        <div className="mx-auto flex max-w-280 flex-wrap items-center gap-6 px-6 py-3">
          <div className="flex items-center gap-2 text-[15px] font-semibold">
            <Rss className="size-5" aria-hidden="true" />
            Outreach Agent
          </div>
          <div className="grow">
            <AppNav />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-subtle-foreground truncate">
              {user.email}
            </span>
            <form action={signOut}>
              <Button type="submit" variant="outline" className="h-9 px-3.5">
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
