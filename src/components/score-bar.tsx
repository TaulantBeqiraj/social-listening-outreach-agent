import type { Level } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

// The judge's score (0 to 100) as a number with a small bar. The bar is only a
// picture of the number next to it, so screen readers skip it. A do_not_contact
// lead gets a grey bar: a high score there does not mean "contact this person".
export function ScoreBar({
  score,
  level,
  wide = false,
}: {
  score: number;
  level: Level;
  wide?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2", wide && "gap-3")}>
      <div
        aria-hidden="true"
        className={cn(
          "bg-primary-soft overflow-hidden rounded-full",
          wide ? "h-2 grow" : "h-1.5 w-14",
        )}
      >
        <div
          className={cn(
            "motion-safe:animate-bar-grow h-full rounded-full",
            level === "do_not_contact"
              ? "bg-muted-foreground/30"
              : "bg-primary",
          )}
          style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
        />
      </div>
      <span className="font-semibold tabular-nums">{score}</span>
    </div>
  );
}
