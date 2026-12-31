"use client";

import * as React from "react";
import { formatCountdown } from "@/lib/time-capsule";

interface TimeCapsuleCountdownProps {
  unlockAt: string;
  onUnlock?: () => void;
  className?: string;
}

/**
 * Hydration-safe live countdown for Time-Capsule posts.
 * Ticks every second when under an hour remains (otherwise every 30s)
 * and calls `onUnlock` once when the timestamp passes so the parent can refresh.
 */
export function TimeCapsuleCountdown({
  unlockAt,
  onUnlock,
  className,
}: TimeCapsuleCountdownProps) {
  const [label, setLabel] = React.useState<string | null>(null);
  const firedRef = React.useRef(false);

  React.useEffect(() => {
    firedRef.current = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    function tick() {
      const nowMs = Date.now();
      const targetMs = Date.parse(unlockAt);
      const diffMs = targetMs - nowMs;

      if (Number.isNaN(diffMs) || diffMs <= 0) {
        setLabel("Unlocked!");
        if (!firedRef.current) {
          firedRef.current = true;
          onUnlock?.();
        }
        return;
      }

      setLabel(formatCountdown(unlockAt, nowMs));
      const delay = diffMs <= 3_600_000 ? 1000 : 30_000;
      timerId = setTimeout(tick, delay);
    }

    tick();

    return () => {
      if (timerId) clearTimeout(timerId);
    };
  }, [unlockAt, onUnlock]);

  return (
    <span className={className} suppressHydrationWarning>
      {label ?? "..."}
    </span>
  );
}
