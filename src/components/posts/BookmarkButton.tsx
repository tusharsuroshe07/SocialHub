"use client";

import * as React from "react";
import { Bookmark, Check, FolderPlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toggleBookmark } from "@/lib/actions/bookmarks";
import {
  createCollection,
  savePostToCollection,
} from "@/lib/actions/collections";
import type { CollectionSummary } from "@/lib/queries/collections";
import { cn } from "@/lib/utils";
import { MAX_COLLECTION_NAME_LENGTH } from "@/lib/validations/collection";

interface BookmarkButtonProps {
  postId: string;
  initialBookmarked: boolean;
}

/**
 * Private Save button opening a compact collection picker modal so users can
 * save posts to "All saved" or organize them into personal boards.
 * Collections load lazily when opened to keep feed renders fast.
 */
export function BookmarkButton({
  postId,
  initialBookmarked,
}: BookmarkButtonProps) {
  const [bookmarked, setBookmarked] = React.useState(initialBookmarked);
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [collections, setCollections] = React.useState<CollectionSummary[]>([]);
  const [currentCollectionId, setCurrentCollectionId] = React.useState<
    string | null
  >(null);
  const [newName, setNewName] = React.useState("");
  const [isPending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/collections?postId=${encodeURIComponent(postId)}`,
          { cache: "no-store", signal: controller.signal }
        );
        if (!res.ok) throw new Error("Could not load collections.");
        const data = (await res.json()) as {
          collections: CollectionSummary[];
          bookmarked: boolean;
          currentCollectionId: string | null;
        };
        if (cancelled) return;
        setCollections(data.collections);
        setBookmarked(data.bookmarked);
        setCurrentCollectionId(data.currentCollectionId);
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        toast.error("Could not load your collections.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [open, postId]);

  function handleSaveTo(collectionId: string | null, label: string) {
    startTransition(async () => {
      const result = await savePostToCollection({ postId, collectionId });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setBookmarked(true);
      setCurrentCollectionId(result.data.collectionId);
      setOpen(false);
      toast.success(`Saved to ${label}.`);
    });
  }

  function handleCreateAndSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;

    startTransition(async () => {
      const created = await createCollection({ name: trimmed });
      if (!created.ok) {
        toast.error(created.error);
        return;
      }

      const saved = await savePostToCollection({
        postId,
        collectionId: created.data.id,
      });
      if (!saved.ok) {
        toast.error(saved.error);
        return;
      }

      setCollections((prev) => [
        {
          id: created.data.id,
          name: created.data.name,
          count: 1,
          coverUrl: null,
          coverMediaType: null,
        },
        ...prev,
      ]);
      setNewName("");
      setBookmarked(true);
      setCurrentCollectionId(created.data.id);
      setOpen(false);
      toast.success(`Saved to ${created.data.name}.`);
    });
  }

  function handleUnsave() {
    if (!bookmarked) return;
    startTransition(async () => {
      const result = await toggleBookmark(postId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setBookmarked(result.data.bookmarked);
      if (!result.data.bookmarked) {
        setCurrentCollectionId(null);
      }
      setOpen(false);
      toast.success("Removed from saved.");
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={bookmarked ? "Manage saved post" : "Save post"}
        aria-pressed={bookmarked}
        className="cursor-pointer transition-transform active:scale-90 hover:opacity-75"
      >
        <Bookmark
          className={cn(
            "size-6 transition-colors",
            bookmarked ? "fill-foreground text-foreground" : "text-foreground"
          )}
        />
      </button>

      <Dialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Save post</DialogTitle>
            <DialogDescription>
              Only you can see your saved posts and collections.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="max-h-56 space-y-1 overflow-y-auto">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleSaveTo(null, "All saved")}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted/70 disabled:opacity-60",
                    bookmarked && currentCollectionId === null
                      ? "border-primary bg-muted/40 font-medium"
                      : "border-border"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Bookmark className="size-4" />
                    All saved
                  </span>
                  {bookmarked && currentCollectionId === null ? (
                    <Check className="size-4 text-primary" />
                  ) : null}
                </button>

                {collections.map((collection) => {
                  const selected =
                    bookmarked && currentCollectionId === collection.id;
                  return (
                    <button
                      key={collection.id}
                      type="button"
                      disabled={isPending}
                      onClick={() => handleSaveTo(collection.id, collection.name)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted/70 disabled:opacity-60",
                        selected
                          ? "border-primary bg-muted/40 font-medium"
                          : "border-border"
                      )}
                    >
                      <span className="min-w-0 truncate">
                        {collection.name}
                        <span className="ml-2 text-xs text-muted-foreground">
                          {collection.count}
                        </span>
                      </span>
                      {selected ? (
                        <Check className="size-4 shrink-0 text-primary" />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleCreateAndSave} className="flex gap-2">
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={MAX_COLLECTION_NAME_LENGTH}
                  placeholder="New collection (e.g. Travel)"
                  disabled={isPending}
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={isPending || !newName.trim()}
                  className="shrink-0 gap-1"
                >
                  <FolderPlus className="size-4" />
                  Save
                </Button>
              </form>

              {bookmarked ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isPending}
                  onClick={handleUnsave}
                  className="w-full gap-1.5 text-destructive hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                  Remove from saved
                </Button>
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
