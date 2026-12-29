import { Skeleton } from "@/components/ui/skeleton";

export default function ProfileLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-12">
        <Skeleton className="size-20 rounded-full md:size-36" />
        <div className="flex-1 space-y-4">
          <Skeleton className="mx-auto h-6 w-40 sm:mx-0" />
          <div className="flex justify-center gap-6 sm:justify-start">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-20" />
          </div>
          <Skeleton className="mx-auto h-4 w-56 sm:mx-0" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 sm:gap-2 md:gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <Skeleton key={idx} className="aspect-square w-full rounded-none" />
        ))}
      </div>
    </div>
  );
}
