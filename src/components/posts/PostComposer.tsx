"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Globe, Loader2, Lock, Sparkles, Star, X } from "lucide-react";
import { toast } from "sonner";
import { CarouselUploader } from "@/components/shared/CarouselUploader";
import type { UploadedMedia } from "@/components/shared/MediaUploader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createPost } from "@/lib/actions/posts";
import { getGridImageUrl, getVideoPosterUrl } from "@/lib/cloudinary-url";
import type { InspirationSummary } from "@/lib/queries/posts";

interface PostComposerProps {
  username: string;
  initialInspiration?: InspirationSummary | null;
}

/** Formats a Date for an HTML `<input type="datetime-local">` value in local time. */
function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Media-first Instagram composer:
 * 1. User MUST upload an image or video via Cloudinary (`MediaUploader`)
 * 2. Optional caption (up to 2,200 chars)
 * 3. Optional Time-Capsule unlock date (locks media & caption until then)
 * 4. Publishes via `createPost` Server Action and redirects to the Home feed
 */
export function PostComposer({
  username,
  initialInspiration = null,
}: PostComposerProps) {
  const router = useRouter();
  const [mediaItems, setMediaItems] = React.useState<UploadedMedia[]>([]);
  const [caption, setCaption] = React.useState("");
  const [inspiration, setInspiration] =
    React.useState<InspirationSummary | null>(initialInspiration);
  const [audience, setAudience] = React.useState<"PUBLIC" | "CLOSE_FRIENDS">(
    "PUBLIC"
  );
  const [isCapsule, setIsCapsule] = React.useState(false);
  const [unlockLocal, setUnlockLocal] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function applyPreset(hoursFromNow: number) {
    setIsCapsule(true);
    setUnlockLocal(
      toDatetimeLocalValue(new Date(Date.now() + hoursFromNow * 3_600_000))
    );
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (mediaItems.length === 0) {
      setError("Please upload at least one photo or video before sharing.");
      return;
    }

    let unlockAtIso: string | undefined;
    if (isCapsule) {
      if (!unlockLocal) {
        setError("Choose when this Time Capsule should unlock, or turn it off.");
        return;
      }
      const parsed = new Date(unlockLocal);
      if (Number.isNaN(parsed.getTime())) {
        setError("Please choose a valid unlock date and time.");
        return;
      }
      unlockAtIso = parsed.toISOString();
    }

    setSubmitting(true);
    try {
      const result = await createPost({
        caption,
        mediaItems,
        audience,
        unlockAt: unlockAtIso,
        inspiredById: inspiration?.id,
      });

      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      toast.success(isCapsule ? "Time Capsule sealed!" : "Post shared!");
      router.push("/");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader>
        <CardTitle>Create new post</CardTitle>
        <p className="text-sm text-muted-foreground">
          Posting as <span className="font-medium text-foreground">@{username}</span>.
          Every post requires a photo or video.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {inspiration ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/35 p-3">
              <div className="flex min-w-0 items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    inspiration.mediaType === "VIDEO"
                      ? (getVideoPosterUrl(inspiration.mediaUrl, "grid") ??
                        inspiration.mediaUrl)
                      : getGridImageUrl(inspiration.mediaUrl)
                  }
                  alt={`Post by @${inspiration.authorUsername}`}
                  className="size-11 shrink-0 rounded-md object-cover"
                />
                <div className="min-w-0 text-xs">
                  <p className="inline-flex items-center gap-1 font-medium text-foreground">
                    <Sparkles className="size-3.5 text-amber-500" />
                    Inspired by @{inspiration.authorUsername}
                  </p>
                  <p className="text-muted-foreground">
                    This post will link back to the original.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove inspiration link"
                onClick={() => setInspiration(null)}
              >
                <X className="size-4" />
              </Button>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label>Photos or videos (up to 10)</Label>
            <CarouselUploader
              value={mediaItems}
              onChange={(next) => {
                setMediaItems(next);
                if (next.length > 0) setError(null);
              }}
              disabled={submitting}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="caption">Caption (optional)</Label>
              <span className="text-xs text-muted-foreground">
                {caption.length}/2200
              </span>
            </div>
            <Textarea
              id="caption"
              rows={4}
              maxLength={2200}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a caption..."
              disabled={submitting}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-muted/35 p-4">
            <p className="text-sm font-medium">Audience</p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="sm"
                variant={audience === "PUBLIC" ? "default" : "outline"}
                disabled={submitting}
                onClick={() => setAudience("PUBLIC")}
                className="justify-center gap-1.5"
              >
                <Globe className="size-4" />
                Everyone
              </Button>
              <Button
                type="button"
                size="sm"
                variant={audience === "CLOSE_FRIENDS" ? "default" : "outline"}
                disabled={submitting}
                onClick={() => setAudience("CLOSE_FRIENDS")}
                className={
                  audience === "CLOSE_FRIENDS"
                    ? "justify-center gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                    : "justify-center gap-1.5"
                }
              >
                <Star
                  className={
                    audience === "CLOSE_FRIENDS"
                      ? "size-4 fill-white"
                      : "size-4 text-emerald-500"
                  }
                />
                Close Friends
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {audience === "CLOSE_FRIENDS"
                ? "Only you and people on your Close Friends list can see this post."
                : "Visible to everyone allowed by your account privacy settings."}
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-muted/35 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-sm font-medium">
                  <Lock className="size-4 text-purple-500" />
                  <span>Time Capsule</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Lock this post until a future date. Followers see a live
                  countdown—media and caption stay hidden until it unlocks.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={isCapsule ? "default" : "outline"}
                disabled={submitting}
                onClick={() => {
                  const next = !isCapsule;
                  setIsCapsule(next);
                  if (next && !unlockLocal) {
                    setUnlockLocal(
                      toDatetimeLocalValue(new Date(Date.now() + 24 * 3_600_000))
                    );
                  }
                  setError(null);
                }}
              >
                {isCapsule ? "On" : "Off"}
              </Button>
            </div>

            {isCapsule ? (
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={submitting}
                    onClick={() => applyPreset(1)}
                  >
                    In 1 hour
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={submitting}
                    onClick={() => applyPreset(24)}
                  >
                    Tomorrow
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={submitting}
                    onClick={() => applyPreset(24 * 7)}
                  >
                    In 7 days
                  </Button>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="unlockAt" className="text-xs">
                    Unlock date &amp; time
                  </Label>
                  <Input
                    id="unlockAt"
                    type="datetime-local"
                    value={unlockLocal}
                    onChange={(e) => {
                      setUnlockLocal(e.target.value);
                      setError(null);
                    }}
                    disabled={submitting}
                  />
                </div>
              </div>
            ) : null}
          </div>

          {error ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || mediaItems.length === 0}
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                  {isCapsule ? "Sealing..." : "Sharing..."}
                </>
              ) : isCapsule ? (
                "Seal Capsule"
              ) : (
                "Share"
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
