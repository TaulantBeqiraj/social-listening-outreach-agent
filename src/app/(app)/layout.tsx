import { signOut } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Layouts do not re-run on client-side navigation, so every page under this
  // one must also call requireUser() itself.
  const user = await requireUser();

  return (
    <>
      <header className="flex items-center justify-end gap-3 border-b p-3">
        <span className="text-muted-foreground truncate text-sm">
          {user.email}
        </span>
        <form action={signOut}>
          <Button type="submit" variant="outline" size="sm">
            Sign out
          </Button>
        </form>
      </header>
      {children}
    </>
  );
}
