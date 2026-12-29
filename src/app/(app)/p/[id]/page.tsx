import { notFound } from "next/navigation";
import { PostDetailClient } from "@/components/posts/PostDetailClient";
import { requireUser } from "@/lib/auth";
import { getPostComments } from "@/lib/queries/comments";
import { getPostById } from "@/lib/queries/posts";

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

  const initialComments = await getPostComments({
    postId: post.id,
    viewerId: viewer.id,
    limit: 20,
  });

  return <PostDetailClient post={post} initialComments={initialComments} />;
}
