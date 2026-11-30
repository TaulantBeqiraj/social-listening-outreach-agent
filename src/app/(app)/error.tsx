"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

// Shown in place of a signed-in page when it fails to load, for example when the
// database cannot be reached. The header stays, so the person can move on. The
// real error only goes to the browser console: in production it is a generic
// message with an id, never a stack trace.
export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="page-shell motion-safe:animate-page-in">
      <div
        role="alert"
        className="surface flex max-w-xl flex-col items-start gap-3 p-6"
      >
        <h1 className="text-xl font-semibold">This page could not be loaded</h1>
        <p className="text-subtle-foreground">
          The database or the network may be busy for a moment. Try again, and
          if it keeps failing, come back in a few minutes.
        </p>
        <Button onClick={() => retry()} className="h-10 px-4">
          Try again
        </Button>
      </div>
    </main>
  );
}
