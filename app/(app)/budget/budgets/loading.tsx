import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="animate-rise space-y-6">
      <header className="space-y-2">
        <Skeleton className="h-10 w-28 rounded-lg" />
        <Skeleton className="h-4 w-96 max-w-full rounded-md" />
      </header>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 rounded-lg" />
        ))}
      </div>
      <div className="rounded-lg border">
        <div className="flex items-center justify-between px-5 py-4">
          <Skeleton className="h-4 w-24 rounded-md" />
          <Skeleton className="h-8 w-24 rounded-md" />
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2 border-t px-5 py-4">
            <Skeleton className="h-4 w-40 rounded-md" />
            <Skeleton className="h-2 w-full rounded-md" />
            <Skeleton className="h-3 w-56 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
