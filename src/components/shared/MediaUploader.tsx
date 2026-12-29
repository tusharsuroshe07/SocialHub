"use client";

import * as React from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface UploadedMedia {
  mediaUrl: string;
  mediaPublicId: string;
  mediaType: "IMAGE" | "VIDEO";
}

interface MediaUploaderProps {
  purpose: "post" | "avatar";
  value: UploadedMedia | null;
  onChange: (value: UploadedMedia | null) => void;
  disabled?: boolean;
  className?: string;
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

/**
 * Reusable direct-to-Cloudinary uploader used for both avatars and posts.
 * Flow: client MIME/size check -> POST /api/uploads/sign -> direct POST to Cloudinary -> returns URL + public_id.
 * Also discards unsubmitted uploads when replaced or removed so orphan files don't pile up.
 */
export function MediaUploader({
  purpose,
  value,
  onChange,
  disabled = false,
  className,
}: MediaUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);

  const accept =
    purpose === "avatar"
      ? "image/jpeg,image/png,image/webp,image/gif"
      : "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm";

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const isImage = IMAGE_TYPES.has(file.type);
    const isVideo = VIDEO_TYPES.has(file.type);

    if (!isImage && !(purpose === "post" && isVideo)) {
      toast.error(
        purpose === "avatar"
          ? "Please choose a JPEG, PNG, WebP, or GIF image."
          : "Choose a JPEG, PNG, WebP, GIF image or MP4/WebM video."
      );
      return;
    }

    const maxBytes = isVideo
      ? 25 * MB
      : purpose === "avatar"
        ? 3 * MB
        : 5 * MB;

    if (file.size > maxBytes) {
      const maxLabel = isVideo ? "25 MB" : purpose === "avatar" ? "3 MB" : "5 MB";
      toast.error(`File is too large. Maximum allowed size is ${maxLabel}.`);
      return;
    }

    const resourceType = isVideo ? "video" : "image";
    setUploading(true);

    try {
      const signRes = await fetch("/api/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose, resourceType }),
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
        {
          method: "POST",
          body: formData,
        }
      );

      if (!uploadRes.ok) {
        throw new Error("Cloudinary rejected the upload. Please try again.");
      }

      const uploaded = (await uploadRes.json()) as {
        secure_url: string;
        public_id: string;
      };

      // Clean up previously selected temp upload before replacing it.
      if (value) {
        discardUploadedAsset(value);
      }

      onChange({
        mediaUrl: uploaded.secure_url,
        mediaPublicId: uploaded.public_id,
        mediaType: isVideo ? "VIDEO" : "IMAGE",
      });
      toast.success(purpose === "avatar" ? "Photo uploaded!" : "Media uploaded!");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Upload failed. Please try again."
      );
    } finally {
      setUploading(false);
    }
  }

  function handleRemove() {
    if (value) {
      discardUploadedAsset(value);
    }
    onChange(null);
  }

  return (
    <div className={cn("space-y-3", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFileSelect}
        className="hidden"
        disabled={disabled || uploading}
      />

      {value ? (
        <div className="relative overflow-hidden rounded-xl border border-border bg-muted/30">
          {value.mediaType === "VIDEO" ? (
            <video
              src={value.mediaUrl}
              controls
              className="max-h-[420px] w-full bg-black object-contain"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value.mediaUrl}
              alt="Upload preview"
              className={cn(
                "w-full object-cover",
                purpose === "avatar" ? "h-48 w-48 rounded-xl" : "max-h-[420px]"
              )}
            />
          )}
          <div className="absolute right-2 top-2 flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
            >
              Replace
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="destructive"
              aria-label="Remove uploaded media"
              disabled={disabled || uploading}
              onClick={handleRemove}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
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
                {purpose === "avatar"
                  ? "Click to upload a profile photo"
                  : "Select a photo or video to share"}
              </span>
              <span className="mt-1 text-xs text-muted-foreground">
                {purpose === "avatar"
                  ? "JPEG, PNG, WebP, or GIF · Max 3 MB"
                  : "Images up to 5 MB · MP4/WebM videos up to 25 MB"}
              </span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
