import {
  HeadingSkeleton,
  LoadingLabel,
  TableSkeleton,
} from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// The leads inbox while it loads: heading, the four filters, then the table.
export default function LeadsLoading() {
  return (
    <main className="page-shell gap-6">
      <LoadingLabel />
      <HeadingSkeleton />
      <div aria-hidden="true" className="flex flex-wrap gap-3">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-9.5 w-35 rounded-lg" />
          </div>
        ))}
      </div>
      <TableSkeleton />
    </main>
  );
}
