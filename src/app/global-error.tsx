"use client";

import { Geist } from "next/font/google";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import "./globals.css";

// This file replaces the root layout when the root layout itself fails, so it
// brings its own <html>, <body>, styles and font. It is the last safety net:
// errors inside a signed-in page are caught first by (app)/error.tsx.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    // In production this is a generic message with an id, never a stack trace.
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <title>Something went wrong</title>
        <main className="page-shell">
          <div
            role="alert"
            className="surface flex max-w-xl flex-col items-start gap-3 p-6"
          >
            <h1 className="text-xl font-semibold">
              This page could not be loaded
            </h1>
            <p className="text-subtle-foreground">
              The database or the network may be busy for a moment. Try again,
              and if it keeps failing, come back in a few minutes.
            </p>
            <Button onClick={() => retry()} className="h-10 px-4">
              Try again
            </Button>
          </div>
        </main>
      </body>
    </html>
  );
}
