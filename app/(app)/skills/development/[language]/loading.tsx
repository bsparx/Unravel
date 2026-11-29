import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-4xl px-5 py-8 md:px-8 md:py-12"
      role="status"
      aria-label="Loading the roadmap"
    >
      <span className="sr-only">Loading the roadmap</span>
      <div className="space-y-6">
        <Skeleton className="h-5 w-20" />
        <div className="flex items-start gap-4">
          <Skeleton className="size-14 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-5 w-full max-w-sm" />
          </div>
        </div>
        <Skeleton className="h-2 w-full rounded-full" />
      </div>
      <div className="mt-12 space-y-2">
        <Skeleton className="mb-4 h-8 w-48" />
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-16 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
