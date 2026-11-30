import {
  headClass,
  headRowClass,
  tableWrapClass,
} from "@/components/table-styles";
import { Skeleton } from "@/components/ui/skeleton";

// Placeholders for the loading.tsx files, shaped like the real pages so nothing
// jumps when the content arrives. Hidden from screen readers; each loading.tsx
// announces "Loading" once instead.

export function LoadingLabel() {
  return (
    <p role="status" className="sr-only">
      Loading…
    </p>
  );
}

export function HeadingSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <Skeleton className="h-8 w-52" />
      <Skeleton className="h-4 w-full max-w-120" />
    </div>
  );
}

// The leads table with grey blocks in place of the rows, as in the prototype.
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-hidden="true" className={tableWrapClass}>
      <table className="w-full min-w-200 border-collapse">
        <thead>
          <tr className={headRowClass}>
            <th className={`${headClass} w-36`}>Level</th>
            <th className={headClass}>Post</th>
            <th className={`${headClass} w-40`}>Event</th>
            <th className={`${headClass} w-30`}>Score</th>
            <th className={`${headClass} w-28`}>Status</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, index) => (
            <tr
              key={index}
              className="[&>td]:border-secondary [&>td]:border-b [&>td]:px-4 [&>td]:py-4.5"
            >
              <td>
                <Skeleton className="h-5 w-19 rounded-full" />
              </td>
              <td>
                <Skeleton className="h-3 w-35" />
                <Skeleton className="mt-2.5 h-3 w-[90%]" />
              </td>
              <td>
                <Skeleton className="h-3 w-22" />
              </td>
              <td>
                <Skeleton className="h-2 w-18 rounded-full" />
              </td>
              <td>
                <Skeleton className="h-5 w-14 rounded-full" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
