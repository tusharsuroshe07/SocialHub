"use client";

import * as React from "react";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

interface DoubleTapHeartFrameProps {
  onDoubleTap: () => void;
  /** Optional single-tap handler (e.g. navigate to `/p/[id]` from the feed). */
  onSingleTap?: () => void;
  className?: string;
  children: React.ReactNode;
}

const DOUBLE_TAP_WINDOW_MS = 260;

/**
 * Wraps post photo media to detect desktop double-clicks and mobile double-taps,
 * replaying the centered heart pop animation on every double-tap.
 */
export function DoubleTapHeartFrame({
  onDoubleTap,
  onSingleTap,
  className,
  children,
}: DoubleTapHeartFrameProps) {
  const [burstId, setBurstId] = React.useState(0);
  const lastTapRef = React.useRef(0);
  const singleTapTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const burstTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
    };
  }, []);

  function triggerBurst() {
    setBurstId((n) => n + 1);
    onDoubleTap();
    if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
    burstTimerRef.current = setTimeout(() => setBurstId(0), 780);
  }

  function handleClick() {
    const now = Date.now();
    const elapsed = now - lastTapRef.current;

    if (elapsed > 0 && elapsed < DOUBLE_TAP_WINDOW_MS) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = 0;
      triggerBurst();
      return;
    }

    lastTapRef.current = now;

    if (onSingleTap) {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = setTimeout(() => {
        singleTapTimerRef.current = null;
        onSingleTap();
      }, DOUBLE_TAP_WINDOW_MS);
    }
  }

  return (
    <div
      onClick={handleClick}
      className={cn(
        "relative select-none",
        onSingleTap && "cursor-pointer",
        className
      )}
    >
      {children}

      {burstId > 0 ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <Heart
            key={burstId}
            className="animate-heart-pop size-24 fill-white text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.45)]"
          />
        </div>
      ) : null}
    </div>
  );
}
