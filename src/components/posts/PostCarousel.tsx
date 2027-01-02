"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DoubleTapHeartFrame } from "@/components/posts/DoubleTapHeartFrame";
import { getFeedImageUrl, getVideoPosterUrl } from "@/lib/cloudinary-url";
import type { PostMediaItem } from "@/lib/queries/posts";
import { cn } from "@/lib/utils";

interface PostCarouselProps {
  items: PostMediaItem[];
  alt: string;
  variant: "feed" | "detail";
  priority?: boolean;
  onDoubleTap: () => void;
  onSingleTap?: () => void;
}

const SWIPE_THRESHOLD_PX = 40;

/**
 * Instagram-style media carousel supporting arrow buttons, touch swipes,
 * dot indicators, slide counter (`1 / N`), and double-tap to like on images.
 * Single-slide posts render cleanly without carousel chrome.
 */
export function PostCarousel({
  items,
  alt,
  variant,
  priority = false,
  onDoubleTap,
  onSingleTap,
}: PostCarouselProps) {
  const [index, setIndex] = React.useState(0);
  const startXRef = React.useRef<number | null>(null);
  const swipedRef = React.useRef(false);

  const total = items.length;
  const safeIndex = Math.min(index, Math.max(0, total - 1));
  const current = items[safeIndex];
  const hasMultiple = total > 1;

  if (!current) return null;

  function goTo(next: number) {
    setIndex(Math.max(0, Math.min(total - 1, next)));
  }

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    startXRef.current = event.touches[0]?.clientX ?? null;
    swipedRef.current = false;
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    if (startXRef.current === null || !hasMultiple) return;
    const endX = event.changedTouches[0]?.clientX ?? startXRef.current;
    const deltaX = endX - startXRef.current;
    startXRef.current = null;

    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX) {
      swipedRef.current = true;
      if (deltaX < 0 && safeIndex < total - 1) goTo(safeIndex + 1);
      if (deltaX > 0 && safeIndex > 0) goTo(safeIndex - 1);
    }
  }

  const mediaClassName =
    variant === "feed"
      ? "aspect-square max-h-[580px] w-full object-cover"
      : "max-h-[75vh] w-full object-contain";

  const videoClassName =
    variant === "feed"
      ? "max-h-[580px] w-full bg-black object-contain"
      : "max-h-[75vh] w-full bg-black object-contain";

  return (
    <div
      className="relative w-full overflow-hidden bg-black"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {current.mediaType === "VIDEO" ? (
        <video
          key={current.url}
          src={current.url}
          poster={getVideoPosterUrl(current.url, "feed") ?? undefined}
          controls
          playsInline
          preload="metadata"
          className={videoClassName}
        />
      ) : (
        <DoubleTapHeartFrame
          onDoubleTap={onDoubleTap}
          onSingleTap={
            onSingleTap
              ? () => {
                  if (swipedRef.current) {
                    swipedRef.current = false;
                    return;
                  }
                  onSingleTap();
                }
              : undefined
          }
          className={
            variant === "detail"
              ? "flex h-full w-full items-center justify-center"
              : undefined
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getFeedImageUrl(current.url)}
            alt={hasMultiple ? `${alt} (${safeIndex + 1} of ${total})` : alt}
            className={mediaClassName}
            loading={priority && safeIndex === 0 ? "eager" : "lazy"}
            fetchPriority={priority && safeIndex === 0 ? "high" : "auto"}
          />
        </DoubleTapHeartFrame>
      )}

      {hasMultiple ? (
        <>
          <span className="pointer-events-none absolute right-3 top-3 z-10 rounded-full bg-black/65 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur-sm">
            {safeIndex + 1} / {total}
          </span>

          {safeIndex > 0 ? (
            <button
              type="button"
              aria-label="Previous slide"
              onClick={(e) => {
                e.stopPropagation();
                goTo(safeIndex - 1);
              }}
              className="absolute left-2.5 top-1/2 z-10 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
            >
              <ChevronLeft className="size-5" />
            </button>
          ) : null}

          {safeIndex < total - 1 ? (
            <button
              type="button"
              aria-label="Next slide"
              onClick={(e) => {
                e.stopPropagation();
                goTo(safeIndex + 1);
              }}
              className="absolute right-2.5 top-1/2 z-10 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
            >
              <ChevronRight className="size-5" />
            </button>
          ) : null}

          <div
            aria-label="Carousel slide indicators"
            className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex items-center justify-center gap-1.5"
          >
            {items.map((item, idx) => (
              <span
                key={`${item.url}-${idx}`}
                className={cn(
                  "rounded-full transition-all",
                  idx === safeIndex
                    ? "size-2 bg-white shadow"
                    : "size-1.5 bg-white/55"
                )}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
