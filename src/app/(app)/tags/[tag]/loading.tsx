import { Skeleton } from "@/components/ui/skeleton";

export default function TagLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Skeleton className="size-12 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-56" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 sm:gap-2 md:gap-4">
        {Array.from({ length: 9 }).map((_, idx) => (
          <Skeleton key={idx} className="aspect-square w-full rounded-none" />
        ))}
      </div>
    </div>
  );
}
