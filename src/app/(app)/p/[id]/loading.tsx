import { Skeleton } from "@/components/ui/skeleton";

export default function PostDetailLoading() {
  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-xl border border-border bg-card md:min-h-[540px] md:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)]">
      <Skeleton className="aspect-square w-full rounded-none md:h-[540px]" />
      <div className="flex flex-col justify-between p-4">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-8 rounded-full" />
            <Skeleton className="h-4 w-28" />
          </div>
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}
