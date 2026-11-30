import {
  HeadingSkeleton,
  LoadingLabel,
  TableSkeleton,
} from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// One search while it loads: heading, the four funnel numbers, then its leads.
export default function SearchLoading() {
  return (
    <main className="page-shell gap-7">
      <LoadingLabel />
      <HeadingSkeleton />
      <div aria-hidden="true" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="surface flex flex-col gap-2.5 px-4 py-3.5"
          >
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-12" />
          </div>
        ))}
      </div>
      <TableSkeleton rows={3} />
    </main>
  );
}
