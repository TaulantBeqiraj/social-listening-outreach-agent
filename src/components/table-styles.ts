import type { CSSProperties } from "react";

// Shared by the two tables (leads, recent searches), so they look the same.

// The table scrolls sideways inside this box, never the page. "relative" matters:
// without it, an absolutely positioned child (the sr-only "Details" header) is
// placed relative to the page, escapes the scroll box and widens the whole page.
export const tableWrapClass = "surface relative overflow-x-auto";

export const headRowClass =
  "bg-table-head text-muted-foreground text-left text-xs tracking-[0.04em] uppercase";

export const headClass = "px-4 py-3 font-medium border-b";

export const cellClass = "px-4 py-3.5 border-b border-secondary";

// Rows fade in one after another when the page appears.
export const rowClass =
  "hover:bg-row-hover transition-colors motion-safe:animate-row-in";

// 40ms between rows, as in the prototype. Only the first 6 rows wait longer, so a
// list of 100 leads is not still appearing seconds later.
const ROW_DELAY_MS = 40;
const STAGGERED_ROWS = 6;

export function rowDelay(index: number): CSSProperties {
  return {
    animationDelay: `${Math.min(index, STAGGERED_ROWS - 1) * ROW_DELAY_MS}ms`,
  };
}
