"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Film,
  ImagePlus,
  Loader2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { UploadedMedia } from "@/components/shared/MediaUploader";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MAX_CAROUSEL_ITEMS } from "@/lib/validations/post";

interface CarouselUploaderProps {
  value: UploadedMedia[];
  onChange: (next: UploadedMedia[]) => void;
  disabled?: boolean;
}

const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);
const MB = 1024 * 1024;

function discardUploadedAsset(media: UploadedMedia) {
  void fetch("/api/uploads/discard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      publicId: media.mediaPublicId,
      resourceType: media.mediaType === "VIDEO" ? "video" : "image",
    }),
    keepalive: true,
  }).catch(() => {});
}

async function uploadSinglePostFile(file: File): Promise<UploadedMedia> {
  const isImage = IMAGE_TYPES.has(file.type);
  const isVideo = VIDEO_TYPES.has(file.type);

  if (!isImage && !isVideo) {
    throw new Error(`"${file.name}": choose JPEG, PNG, WebP, GIF, MP4, or WebM.`);
  }

  const maxBytes = isVideo ? 25 * MB : 5 * MB;
  if (file.size > maxBytes) {
    throw new Error(
      `"${file.name}" exceeds the ${isVideo ? "25 MB" : "5 MB"} limit.`
    );
  }

  const resourceType = isVideo ? "video" : "image";
  const signRes = await fetch("/api/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ purpose: "post", resourceType }),
  });

  if (!signRes.ok) {
    const err = (await signRes.json().catch(() => null)) as { error?: string } | null;
    throw new Error(err?.error ?? "Could not authorize upload.");
  }

  const signed = (await signRes.json()) as {
    cloudName: string;
    apiKey: string;
    timestamp: number;
    folder: string;
    resourceType: "image" | "video";
    signature: string;
  };

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", signed.apiKey);
  formData.append("timestamp", String(signed.timestamp));
  formData.append("signature", signed.signature);
  formData.append("folder", signed.folder);

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${signed.cloudName}/${signed.resourceType}/upload`,
    { method: "POST", body: formData }
  );

  if (!uploadRes.ok) {
    throw new Error(`Cloudinary rejected "${file.name}".`);
  }

  const uploaded = (await uploadRes.json()) as {
    secure_url: string;
    public_id: string;
  };

  return {
    mediaUrl: uploaded.secure_url,
    mediaPublicId: uploaded.public_id,
    mediaType: isVideo ? "VIDEO" : "IMAGE",
  };
}

/**
 * Multi-file direct-to-Cloudinary uploader for Instagram-style carousel posts
 * (1–10 mixed images/videos) with reordering and orphan discard cleanup.
 */
export function CarouselUploader({
  value,
  onChange,
  disabled = false,
}: CarouselUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);

  const safeIndex = Math.min(activeIndex, Math.max(0, value.length - 1));
  const activeItem = value[safeIndex] ?? null;
  const remainingSlots = MAX_CAROUSEL_ITEMS - value.length;

  async function handleFilesSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selected.length === 0) return;

    if (remainingSlots <= 0) {
      toast.error(`You can attach up to ${MAX_CAROUSEL_ITEMS} items per post.`);
      return;
    }

    const batch = selected.slice(0, remainingSlots);
    if (selected.length > remainingSlots) {
      toast.info(
        `Only adding the first ${remainingSlots} file(s) to stay within ${MAX_CAROUSEL_ITEMS} slides.`
      );
    }

    setUploading(true);
    const added: UploadedMedia[] = [];
    try {
      for (const file of batch) {
        try {
          const item = await uploadSinglePostFile(file);
          added.push(item);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Upload failed.");
        }
      }

      if (added.length > 0) {
        const next = [...value, ...added];
        onChange(next);
        setActiveIndex(value.length);
        toast.success(
          added.length === 1
            ? "Media uploaded!"
            : `${added.length} items uploaded!`
        );
      }
    } finally {
      setUploading(false);
    }
  }

  function handleRemove(index: number) {
    const removed = value[index];
    if (removed) discardUploadedAsset(removed);
    const next = value.filter((_, i) => i !== index);
    onChange(next);
    setActiveIndex(Math.max(0, Math.min(safeIndex, next.length - 1)));
  }

  function handleMove(from: number, to: number) {
    if (to < 0 || to >= value.length) return;
    const next = [...value];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
    setActiveIndex(to);
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
        onChange={handleFilesSelected}
        className="hidden"
        disabled={disabled || uploading}
      />

      {activeItem ? (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-xl border border-border bg-black">
            {activeItem.mediaType === "VIDEO" ? (
              <video
                src={activeItem.mediaUrl}
                controls
                className="max-h-[380px] w-full bg-black object-contain"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeItem.mediaUrl}
                alt={`Slide ${safeIndex + 1} preview`}
                className="max-h-[380px] w-full object-contain"
              />
            )}

            <span className="absolute left-2.5 top-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur-sm">
              {safeIndex + 1} / {value.length}
            </span>

            <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
              {value.length > 1 ? (
                <>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="secondary"
                    aria-label="Move slide left"
                    disabled={disabled || uploading || safeIndex === 0}
                    onClick={() => handleMove(safeIndex, safeIndex - 1)}
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="secondary"
                    aria-label="Move slide right"
                    disabled={
                      disabled || uploading || safeIndex === value.length - 1
                    }
                    onClick={() => handleMove(safeIndex, safeIndex + 1)}
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </>
              ) : null}

              <Button
                type="button"
                size="icon-sm"
                variant="destructive"
                aria-label="Remove slide"
                disabled={disabled || uploading}
                onClick={() => handleRemove(safeIndex)}
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {value.map((item, idx) => (
              <button
                key={item.mediaPublicId}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  "relative size-16 shrink-0 overflow-hidden rounded-lg border-2 bg-black transition-opacity",
                  idx === safeIndex
                    ? "border-primary opacity-100"
                    : "border-transparent opacity-70 hover:opacity-100"
                )}
                aria-label={`View slide ${idx + 1}`}
              >
                {item.mediaType === "VIDEO" ? (
                  <div className="flex size-full items-center justify-center bg-zinc-900 text-white">
                    <Film className="size-5" />
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.mediaUrl}
                    alt={`Thumbnail ${idx + 1}`}
                    className="size-full object-cover"
                  />
                )}
                <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[10px] font-semibold text-white">
                  {idx + 1}
                </span>
              </button>
            ))}

            {remainingSlots > 0 ? (
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={() => inputRef.current?.click()}
                className="flex size-16 shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 text-xs text-muted-foreground transition-colors hover:bg-muted/40 disabled:opacity-50"
                aria-label="Add more photos or videos"
              >
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    <ImagePlus className="size-4" />
                    <span className="mt-0.5 text-[10px]">Add</span>
                  </>
                )}
              </button>
            ) : null}
          </div>

          <p className="text-xs text-muted-foreground">
            Slide 1 is used as the cover on Explore and profile grids. Up to{" "}
            {MAX_CAROUSEL_ITEMS} items total.
          </p>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 px-6 py-10 text-center transition-colors hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {uploading ? (
            <>
              <Loader2 className="mb-2 size-7 animate-spin text-muted-foreground" />
              <span className="text-sm font-medium">Uploading to Cloudinary...</span>
            </>
          ) : (
            <>
              <ImagePlus className="mb-2 size-7 text-muted-foreground" />
              <span className="text-sm font-medium">
                Select 1–{MAX_CAROUSEL_ITEMS} photos or videos to share
              </span>
              <span className="mt-1 text-xs text-muted-foreground">
                Images up to 5 MB · MP4/WebM videos up to 25 MB
              </span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
