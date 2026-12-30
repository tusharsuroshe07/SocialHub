"use client";

import * as React from "react";
import { Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { updatePostCaption } from "@/lib/actions/posts";

interface EditCaptionButtonProps {
  postId: string;
  initialCaption: string | null;
  onUpdated: (caption: string | null) => void;
}

const MAX_CAPTION_LENGTH = 2200;

/**
 * Author-only trigger that opens a modal to edit or clear a post's caption.
 * Ownership and length limits are re-validated on the server.
 */
export function EditCaptionButton({
  postId,
  initialCaption,
  onUpdated,
}: EditCaptionButtonProps) {
  const [open, setOpen] = React.useState(false);
  const [caption, setCaption] = React.useState(initialCaption ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  function handleOpen() {
    // Always sync draft text to the latest saved caption when reopening.
    setCaption(initialCaption ?? "");
    setError(null);
    setOpen(true);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await updatePostCaption({ postId, caption });
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      setOpen(false);
      onUpdated(result.data.caption);
      toast.success("Caption updated.");
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Edit caption"
        onClick={handleOpen}
        className="text-muted-foreground hover:text-foreground"
      >
        <Pencil className="size-4" />
      </Button>

      <Dialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit caption</DialogTitle>
            <DialogDescription>
              Update your post caption. Leave it blank to remove the caption.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                maxLength={MAX_CAPTION_LENGTH}
                rows={4}
                placeholder="Write a caption..."
                disabled={isPending}
                autoFocus
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="text-destructive">{error ?? ""}</span>
                <span>
                  {caption.length} / {MAX_CAPTION_LENGTH}
                </span>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
