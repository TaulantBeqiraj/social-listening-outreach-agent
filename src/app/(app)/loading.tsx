import {
  HeadingSkeleton,
  LoadingLabel,
  TableSkeleton,
} from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// The new search page while it loads: the form, then the recent searches.
// Pages further down have their own loading.tsx, which replaces this one there.
export default function NewSearchLoading() {
  return (
    <main className="page-shell gap-7">
      <LoadingLabel />
      <HeadingSkeleton />
      <div
        aria-hidden="true"
        className="surface flex flex-col gap-6 p-5 sm:p-7"
      >
        <div className="flex flex-wrap gap-2.5">
          {[28, 28, 36, 32, 22].map((width, index) => (
            <Skeleton
              key={index}
              className="h-10 rounded-full"
              style={{ width: `${width * 4}px` }}
            />
          ))}
        </div>
        <Skeleton className="h-24 w-full rounded-[10px]" />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Skeleton className="h-10.5 w-45 rounded-lg" />
          <Skeleton className="h-11.5 w-36 rounded-[10px]" />
        </div>
      </div>
      <Skeleton aria-hidden="true" className="h-5 w-40" />
      <TableSkeleton rows={3} />
    </main>
  );
}
