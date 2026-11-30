"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "New search" },
  { href: "/leads", label: "Leads" },
];

// A client component only because it needs the current path to mark the page
// the user is on.
export function AppNav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1">
      {LINKS.map((link) => {
        // "/" must match exactly, or it would match every page. A lead's review
        // page counts as Leads.
        const isCurrent =
          link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-2 transition-colors",
              isCurrent
                ? "bg-primary text-primary-foreground font-medium"
                : "text-subtle-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
