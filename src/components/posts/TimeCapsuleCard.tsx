"use client";

import { Clock, Lock } from "lucide-react";
import { TimeCapsuleCountdown } from "@/components/posts/TimeCapsuleCountdown";
import { cn } from "@/lib/utils";

interface TimeCapsuleCardProps {
  unlockAt: string;
  mediaType: "IMAGE" | "VIDEO";
  variant: "feed" | "grid" | "detail";
  onUnlock?: () => void;
}

function formatUnlockDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/**
 * Locked teaser surface shown to non-owners before a Time-Capsule post unlocks.
 * No real media URL or caption is sent to the browser until `unlockAt` passes.
 */
export function TimeCapsuleCard({
  unlockAt,
  mediaType,
  variant,
  onUnlock,
}: TimeCapsuleCardProps) {
  const isGrid = variant === "grid";

  return (
    <div
      className={cn(
        "relative flex w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-950 text-center text-white",
        isGrid && "size-full p-2",
        variant === "feed" && "aspect-square max-h-[580px] p-8",
        variant === "detail" && "min-h-[360px] h-full w-full p-10 md:min-h-[520px]"
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 size-64 rounded-full bg-fuchsia-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 size-64 rounded-full bg-cyan-500/20 blur-3xl"
      />

      <div className="relative z-10 flex flex-col items-center gap-2">
        <div
          className={cn(
            "flex items-center justify-center rounded-full border border-white/20 bg-white/10 backdrop-blur-md",
            isGrid ? "size-9" : "size-16"
          )}
        >
          <Lock className={cn(isGrid ? "size-4" : "size-7")} />
        </div>

        <p
          className={cn(
            "font-semibold tracking-tight",
            isGrid ? "text-[11px]" : "mt-2 text-lg"
          )}
        >
          Time Capsule
        </p>

        {!isGrid ? (
          <p className="max-w-xs text-xs text-white/75">
            This {mediaType === "VIDEO" ? "video" : "photo"} and its caption are
            locked on the server until it opens for everyone.
          </p>
        ) : null}

        <div
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 font-mono font-semibold tabular-nums backdrop-blur-md",
            isGrid ? "px-2 py-0.5 text-[10px]" : "mt-2 px-4 py-1.5 text-sm"
          )}
        >
          <Clock className={cn(isGrid ? "size-2.5" : "size-3.5")} />
          <TimeCapsuleCountdown unlockAt={unlockAt} onUnlock={onUnlock} />
        </div>

        {!isGrid ? (
          <p
            className="mt-1 text-[11px] text-white/60"
            suppressHydrationWarning
          >
            Unlocks {formatUnlockDate(unlockAt)}
          </p>
        ) : null}
      </div>
    </div>
  );
}

interface TimeCapsuleOwnerBadgeProps {
  unlockAt: string;
  onUnlock?: () => void;
  compact?: boolean;
}

/** Small badge overlaid on the author's own preview of a locked Time-Capsule post. */
export function TimeCapsuleOwnerBadge({
  unlockAt,
  onUnlock,
  compact = false,
}: TimeCapsuleOwnerBadgeProps) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute left-2.5 top-2.5 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/65 font-medium text-white backdrop-blur-md",
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"
      )}
    >
      <Lock className={cn(compact ? "size-2.5" : "size-3")} />
      {compact ? (
        <TimeCapsuleCountdown unlockAt={unlockAt} onUnlock={onUnlock} />
      ) : (
        <span>
          Capsule · Unlocks in{" "}
          <TimeCapsuleCountdown
            unlockAt={unlockAt}
            onUnlock={onUnlock}
            className="font-mono tabular-nums"
          />
        </span>
      )}
    </div>
  );
}
