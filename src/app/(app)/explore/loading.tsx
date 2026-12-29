import { Skeleton } from "@/components/ui/skeleton";

export default function ExploreLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid grid-cols-3 gap-1 sm:gap-2 md:gap-4">
        {Array.from({ length: 9 }).map((_, idx) => (
          <Skeleton key={idx} className="aspect-square w-full rounded-none" />
        ))}
      </div>
    </div>
  );
}
