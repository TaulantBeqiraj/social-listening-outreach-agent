import type { Level } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

export const LEVEL_LABELS: Record<Level, string> = {
  normal: "Normal",
  sensitive: "Sensitive",
  do_not_contact: "Do not contact",
};

// Green, amber and red, from the theme variables in globals.css.
const LEVEL_COLORS: Record<Level, string> = {
  normal: "bg-success text-success-foreground",
  sensitive: "bg-warning text-warning-foreground",
  do_not_contact: "bg-danger text-danger-foreground",
};

export function LevelBadge({ level }: { level: Level }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        LEVEL_COLORS[level],
      )}
    >
      {LEVEL_LABELS[level]}
    </span>
  );
}
