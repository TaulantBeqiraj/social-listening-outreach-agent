import { Rss } from "lucide-react";
import { cn } from "@/lib/utils";

// The app's logo: a white icon on a blue rounded square. Used in the header and
// on the login page.
export function LogoMark({ large = false }: { large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-primary text-primary-foreground inline-flex shrink-0 items-center justify-center rounded-lg",
        large ? "size-8" : "size-7",
      )}
    >
      <Rss className={large ? "size-4.5" : "size-4"} />
    </span>
  );
}
