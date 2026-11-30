import { LoadingLabel } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// The review screen while it loads: the post and the AI judgment on the left,
// the message on the right, as in the prototype.
export default function LeadLoading() {
  return (
    <main className="page-shell gap-5 pt-7">
      <LoadingLabel />
      <Skeleton aria-hidden="true" className="h-5 w-32" />
      <div aria-hidden="true" className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
          <div className="surface flex flex-col gap-3 p-5 sm:p-6">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-[85%]" />
            <Skeleton className="h-3 w-[60%]" />
          </div>
          <div className="surface flex flex-col gap-3 p-5 sm:p-6">
            <Skeleton className="h-3.5 w-30" />
            <Skeleton className="h-2 w-full rounded-full" />
            <Skeleton className="h-3 w-[80%]" />
          </div>
        </div>
        <div className="surface flex min-w-0 flex-[1_1_420px] flex-col gap-3 p-5 sm:p-6">
          <Skeleton className="h-3.5 w-30" />
          <Skeleton className="h-28 w-full rounded-[10px]" />
          <Skeleton className="h-11 w-full rounded-[10px]" />
        </div>
      </div>
    </main>
  );
}
