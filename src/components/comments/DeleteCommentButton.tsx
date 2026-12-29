"use client";

import * as React from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteComment } from "@/lib/actions/comments";

interface DeleteCommentButtonProps {
  commentId: string;
  onDeleted: (commentId: string) => void;
}

/** Author-only comment delete button (ownership is re-checked on the server). */
export function DeleteCommentButton({
  commentId,
  onDeleted,
}: DeleteCommentButtonProps) {
  const [isPending, startTransition] = React.useTransition();

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteComment(commentId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      onDeleted(commentId);
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label="Delete comment"
      disabled={isPending}
      onClick={handleDelete}
      className="shrink-0 text-muted-foreground hover:text-destructive"
    >
      {isPending ? (
        <Loader2 className="size-3 animate-spin" />
      ) : (
        <Trash2 className="size-3.5" />
      )}
    </Button>
  );
}
