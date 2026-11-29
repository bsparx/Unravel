import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-5xl px-5 py-8 md:px-8 md:py-12"
      role="status"
      aria-label="Loading Skills"
    >
      <span className="sr-only">Loading Skills</span>
      <header className="mb-8 space-y-3">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-5 w-full max-w-sm" />
      </header>
      <Skeleton className="mb-8 h-10 w-40 rounded-full" />
      {/* Shaped like the tab: the scene, its strip, today's card, the roadmaps. */}
      <div className="space-y-6">
        <Skeleton className="aspect-[16/9] w-full rounded-2xl sm:aspect-[2/1] lg:aspect-[21/9]" />
        <div className="flex gap-1.5">
          {Array.from({ length: 14 }, (_, index) => (
            <Skeleton key={index} className="size-4 rounded-full" />
          ))}
        </div>
        <Skeleton className="h-40 rounded-2xl" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-44 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
