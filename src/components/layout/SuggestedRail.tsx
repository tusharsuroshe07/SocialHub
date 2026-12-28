import Link from "next/link";
import { Sparkles } from "lucide-react";

export function SuggestedRail() {
  return (
    <aside className="hidden w-[300px] shrink-0 xl:block">
      <div className="sticky top-8 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground">
            Suggested for you
          </h2>
          <Link
            href="/explore"
            className="text-xs font-semibold text-foreground hover:text-muted-foreground"
          >
            Explore
          </Link>
        </div>

        <div className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <Sparkles className="size-4" />
            <span>Coming in Milestone 4</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed">
            Suggested accounts will appear here once Neon PostgreSQL, Auth.js,
            and the Follow graph are wired up.
          </p>
        </div>
      </div>
    </aside>
  );
}
