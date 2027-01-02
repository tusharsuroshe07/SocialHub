import Link from "next/link";
import { notFound } from "next/navigation";
import { Hash } from "lucide-react";
import { PostGrid } from "@/components/posts/PostGrid";
import { EmptyState } from "@/components/shared/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getTagGridPosts } from "@/lib/queries/posts";
import { normalizeTag } from "@/lib/rich-text";

interface TagPageProps {
  params: Promise<{ tag: string }>;
}

export default async function TagPage({ params }: TagPageProps) {
  const viewer = await requireUser();
  const { tag: rawTag } = await params;

  let decodedTag = rawTag;
  try {
    decodedTag = decodeURIComponent(rawTag);
  } catch {
    notFound();
  }

  const tag = normalizeTag(decodedTag);
  if (!tag) {
    notFound();
  }

  const page = await getTagGridPosts({
    tag,
    viewerId: viewer.id,
    limit: 18,
  });

  // Reset PostGrid cleanly when switching tags or receiving fresh server data.
  const gridKey = [
    tag,
    page.nextCursor ?? "end",
    ...page.items.map(
      (p) => `${p.id}:${p.likeCount}:${p.commentCount}:${Number(p.isLocked)}`
    ),
  ].join("|");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full border border-border bg-muted/40">
          <Hash className="size-6 text-foreground" />
        </div>
        <div>
          <h1 className="text-xl font-semibold">#{tag}</h1>
          <p className="text-sm text-muted-foreground">
            Posts tagged with #{tag} on Social Hub.
          </p>
        </div>
      </div>

      {page.items.length === 0 ? (
        <EmptyState
          icon={Hash}
          title={`No posts for #${tag} yet`}
          description={`Share a photo or video with #${tag} in the caption to start this tag feed.`}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/create" className={buttonVariants()}>
                Create post
              </Link>
              <Link
                href="/explore"
                className={buttonVariants({ variant: "outline" })}
              >
                Explore posts
              </Link>
            </div>
          }
        />
      ) : (
        <PostGrid
          key={gridKey}
          initialItems={page.items}
          initialNextCursor={page.nextCursor}
          fetchUrlBase={`/api/posts?scope=tag&tag=${encodeURIComponent(tag)}`}
        />
      )}
    </div>
  );
}
