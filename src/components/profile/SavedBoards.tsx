"use client";

import * as React from "react";
import { Bookmark, Folder, FolderPlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PostGrid } from "@/components/posts/PostGrid";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createCollection, deleteCollection } from "@/lib/actions/collections";
import type { CollectionSummary } from "@/lib/queries/collections";
import type { PaginatedResult, PostGridTile } from "@/lib/queries/posts";
import { cn } from "@/lib/utils";
import { MAX_COLLECTION_NAME_LENGTH } from "@/lib/validations/collection";

interface SavedBoardsProps {
  profileId: string;
  initialSavedPage: PaginatedResult<PostGridTile>;
  initialCollections: CollectionSummary[];
}

function buildSavedGridKey(prefix: string, page: PaginatedResult<PostGridTile>) {
  return [
    prefix,
    page.nextCursor ?? "end",
    ...page.items.map(
      (p) => `${p.id}:${p.likeCount}:${p.commentCount}:${Number(p.isLocked)}`
    ),
  ].join("|");
}

/**
 * Owner-only Saved tab featuring "All saved" plus personal collection boards.
 * Deleting a board leaves its posts safely inside "All saved".
 */
export function SavedBoards({
  profileId,
  initialSavedPage,
  initialCollections,
}: SavedBoardsProps) {
  const [collections, setCollections] =
    React.useState<CollectionSummary[]>(initialCollections);
  const [activeId, setActiveId] = React.useState<string>("all");
  const [page, setPage] =
    React.useState<PaginatedResult<PostGridTile>>(initialSavedPage);
  const [loading, setLoading] = React.useState(false);
  const [showNewForm, setShowNewForm] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [isPending, startTransition] = React.useTransition();

  const loadBoard = React.useCallback(async (boardId: string) => {
    setActiveId(boardId);
    setLoading(true);
    try {
      const qs =
        boardId === "all"
          ? "scope=saved"
          : `scope=saved&collectionId=${encodeURIComponent(boardId)}`;
      const res = await fetch(`/api/posts?${qs}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Could not load saved posts.");
      const data = (await res.json()) as PaginatedResult<PostGridTile>;
      setPage(data);
    } catch {
      toast.error("Could not load this collection.");
    } finally {
      setLoading(false);
    }
  }, []);

  function handleCreateBoard(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;

    startTransition(async () => {
      const result = await createCollection({ name: trimmed });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setCollections((prev) => [
        {
          id: result.data.id,
          name: result.data.name,
          count: 0,
          coverUrl: null,
          coverMediaType: null,
        },
        ...prev,
      ]);
      setNewName("");
      setShowNewForm(false);
      toast.success(`Created "${result.data.name}".`);
    });
  }

  function handleDeleteBoard(collection: CollectionSummary) {
    startTransition(async () => {
      const result = await deleteCollection(collection.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setCollections((prev) => prev.filter((c) => c.id !== collection.id));
      toast.success(`Deleted "${collection.name}". Posts remain in All saved.`);
      if (activeId === collection.id) {
        void loadBoard("all");
      }
    });
  }

  const activeCollection = collections.find((c) => c.id === activeId);
  const fetchUrlBase =
    activeId === "all"
      ? "/api/posts?scope=saved"
      : `/api/posts?scope=saved&collectionId=${encodeURIComponent(activeId)}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void loadBoard("all")}
          className={cn(
            "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
            activeId === "all"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:bg-muted"
          )}
        >
          <Bookmark className="size-3.5" />
          All saved
        </button>

        {collections.map((collection) => {
          const active = activeId === collection.id;
          return (
            <div
              key={collection.id}
              className={cn(
                "inline-flex items-center rounded-full border text-xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted"
              )}
            >
              <button
                type="button"
                onClick={() => void loadBoard(collection.id)}
                className="inline-flex cursor-pointer items-center gap-1.5 py-1.5 pl-3.5 pr-2"
              >
                <Folder className="size-3.5" />
                <span>{collection.name}</span>
                <span className={active ? "text-primary-foreground/75" : "text-muted-foreground"}>
                  {collection.count}
                </span>
              </button>
              <button
                type="button"
                aria-label={`Delete ${collection.name} collection`}
                disabled={isPending}
                onClick={() => handleDeleteBoard(collection)}
                className={cn(
                  "cursor-pointer rounded-r-full py-1.5 pl-1 pr-2.5 opacity-75 transition-opacity hover:opacity-100",
                  active ? "text-primary-foreground" : "text-muted-foreground hover:text-destructive"
                )}
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          );
        })}

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setShowNewForm((prev) => !prev)}
          className="h-7 gap-1 rounded-full px-3 text-xs"
        >
          <FolderPlus className="size-3.5" />
          New board
        </Button>
      </div>

      {showNewForm ? (
        <form onSubmit={handleCreateBoard} className="flex max-w-sm gap-2">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={MAX_COLLECTION_NAME_LENGTH}
            placeholder="Board name (e.g. Portraits)"
            disabled={isPending}
            autoFocus
          />
          <Button
            type="submit"
            size="sm"
            disabled={isPending || !newName.trim()}
          >
            Create
          </Button>
        </form>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : page.items.length === 0 ? (
        <EmptyState
          icon={activeId === "all" ? Bookmark : Folder}
          title={
            activeCollection
              ? `No posts in "${activeCollection.name}"`
              : "No saved posts yet"
          }
          description={
            activeCollection
              ? "Tap the bookmark icon on any post to save it into this collection."
              : "Only you can see what you save. Tap the bookmark icon on any post to keep it here."
          }
        />
      ) : (
        <PostGrid
          key={buildSavedGridKey(`${profileId}:saved:${activeId}`, page)}
          initialItems={page.items}
          initialNextCursor={page.nextCursor}
          fetchUrlBase={fetchUrlBase}
        />
      )}
    </div>
  );
}
