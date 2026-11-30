"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "New search" },
  { href: "/leads", label: "Leads" },
];

// A client component only because it needs the current path to mark the page
// the user is on. newLeadCount comes from the layout, which reads it on the server.
export function AppNav({ newLeadCount }: { newLeadCount: number }) {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1">
      {LINKS.map((link) => {
        // "/" must match exactly, or it would match every page. A lead's review
        // page counts as Leads.
        const isCurrent =
          link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        const showCount = link.href === "/leads" && newLeadCount > 0;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              // Slightly narrower on a phone, so the header fits in one row.
              "inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 whitespace-nowrap transition-colors duration-200 sm:px-3",
              isCurrent
                ? "bg-primary-soft text-primary-soft-foreground font-semibold"
                : "text-subtle-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            {link.label}
            {showCount && (
              <span className="bg-primary text-primary-foreground rounded-full px-1.75 text-[11px] leading-4.5 font-semibold tabular-nums">
                {newLeadCount}
                <span className="sr-only"> new</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
