import Link from "next/link";

// Shown when a lead or search does not exist. Another user's lead or search looks
// the same on purpose: the page must not tell whether it exists.
export default function AppNotFound() {
  return (
    <main className="page-shell motion-safe:animate-page-in">
      <div className="surface flex max-w-xl flex-col items-start gap-3 p-6">
        <h1 className="text-xl font-semibold">Not found</h1>
        <p className="text-subtle-foreground">
          This lead or search does not exist, or it was deleted.
        </p>
        <div className="flex gap-4">
          <Link href="/leads" className="text-link">
            Go to leads
          </Link>
          <Link href="/" className="text-link">
            Start a new search
          </Link>
        </div>
      </div>
    </main>
  );
}
