import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// A native <select> with its own chevron. The browser's arrow sits at a different
// distance in every browser, so it is hidden, and the chevron is placed 12px from
// the right edge: the same as the 12px text padding on the left.
export function SelectBox({ className, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        {...props}
        className={cn(
          "bg-card focus-visible:border-ring focus-visible:ring-ring/30 w-full cursor-pointer appearance-none rounded-lg border pr-9 pl-3 outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      />
      <ChevronDown
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
      />
    </div>
  );
}
