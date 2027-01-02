import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="animate-rise space-y-6" aria-label="Loading tierlist">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-10 w-36 rounded-lg" />
          <Skeleton className="h-4 w-72 rounded-md" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-11 w-24 rounded-lg" />
          <Skeleton className="h-11 w-32 rounded-lg" />
        </div>
      </div>

      <Skeleton className="h-16 w-full rounded-[20px]" />

      <div className="bg-card border-border overflow-hidden rounded-[20px] border">
        {Array.from({ length: 7 }).map((_, idx) => (
          <div
            key={idx}
            className="border-border/60 flex min-h-24 items-center gap-4 border-b p-3.5 last:border-b-0"
          >
            <Skeleton className="h-14 w-20 shrink-0 rounded-xl" />
            <div className="flex flex-wrap gap-3">
              <Skeleton className="size-[4.125rem] rounded-2xl" />
              <Skeleton className="size-[4.125rem] rounded-2xl" />
              <Skeleton className="size-[4.125rem] rounded-2xl" />
            </div>
          </div>
        ))}
      </div>

      <div className="bg-card border-border rounded-[20px] border p-5">
        <Skeleton className="mb-4 h-5 w-28 rounded-md" />
        <div className="flex flex-wrap gap-3">
          {Array.from({ length: 10 }).map((_, idx) => (
            <Skeleton key={idx} className="size-[4.125rem] rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
