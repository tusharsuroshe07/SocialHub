import { notFound } from "next/navigation";
import { PostDetailClient } from "@/components/posts/PostDetailClient";
import { requireUser } from "@/lib/auth";
import { getPostComments } from "@/lib/queries/comments";
import { getInspiredByPost, getPostById } from "@/lib/queries/posts";

interface PostPageProps {
  params: Promise<{ id: string }>;
}

export default async function PostDetailPage({ params }: PostPageProps) {
  const viewer = await requireUser();
  const { id } = await params;

  const post = await getPostById(id, viewer.id);
  if (!post) {
    notFound();
  }

  const [initialComments, inspiredPosts] = await Promise.all([
    getPostComments({
      postId: post.id,
      viewerId: viewer.id,
      limit: 20,
    }),
    getInspiredByPost(post.id, viewer.id, 12),
  ]);

  return (
    <PostDetailClient
      post={post}
      initialComments={initialComments}
      inspiredPosts={inspiredPosts}
    />
  );
}
