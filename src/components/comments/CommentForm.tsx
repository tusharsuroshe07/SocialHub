"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createComment } from "@/lib/actions/comments";
import type { CommentDTO } from "@/lib/queries/comments";
import { commentSchema, type CommentInput } from "@/lib/validations/comment";

interface CommentFormProps {
  postId: string;
  onCreated: (comment: CommentDTO) => void;
}

/** Comment composer validated with the shared Zod `commentSchema`. */
export function CommentForm({ postId, onCreated }: CommentFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CommentInput>({
    resolver: zodResolver(commentSchema),
    defaultValues: { content: "" },
  });

  async function onSubmit(values: CommentInput) {
    const result = await createComment(postId, values);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    reset();
    onCreated(result.data);
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-1.5 border-t border-border p-3"
      noValidate
    >
      <div className="flex items-center gap-2">
        <Input
          placeholder="Add a comment..."
          autoComplete="off"
          maxLength={500}
          aria-label="Add a comment"
          aria-invalid={Boolean(errors.content)}
          disabled={isSubmitting}
          {...register("content")}
        />
        <Button type="submit" size="sm" variant="ghost" disabled={isSubmitting}>
          {isSubmitting ? "Posting..." : "Post"}
        </Button>
      </div>
      {errors.content ? (
        <p className="text-xs text-destructive">{errors.content.message}</p>
      ) : null}
    </form>
  );
}
