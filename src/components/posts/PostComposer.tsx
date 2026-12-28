"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  MediaUploader,
  type UploadedMedia,
} from "@/components/shared/MediaUploader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createPost } from "@/lib/actions/posts";

interface PostComposerProps {
  username: string;
}

/**
 * Media-first Instagram composer:
 * 1. User MUST upload an image or video via Cloudinary (`MediaUploader`)
 * 2. Optional caption (up to 2,200 chars)
 * 3. Publishes via `createPost` Server Action and redirects to the Home feed
 */
export function PostComposer({ username }: PostComposerProps) {
  const router = useRouter();
  const [media, setMedia] = React.useState<UploadedMedia | null>(null);
  const [caption, setCaption] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!media) {
      setError("Please upload a photo or video before sharing.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await createPost({
        caption,
        mediaUrl: media.mediaUrl,
        mediaPublicId: media.mediaPublicId,
        mediaType: media.mediaType,
      });

      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      toast.success("Post shared!");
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
          <div className="space-y-2">
            <Label>Photo or video</Label>
            <MediaUploader
              purpose="post"
              value={media}
              onChange={(next) => {
                setMedia(next);
                if (next) setError(null);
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
            <Button type="submit" disabled={submitting || !media}>
              {submitting ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                  Sharing...
                </>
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
