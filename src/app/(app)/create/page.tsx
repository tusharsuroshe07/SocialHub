import { PostComposer } from "@/components/posts/PostComposer";
import { requireUser } from "@/lib/auth";
import { getInspirationSource } from "@/lib/queries/posts";

interface CreatePostPageProps {
  searchParams: Promise<{ inspiredBy?: string }>;
}

export default async function CreatePostPage({
  searchParams,
}: CreatePostPageProps) {
  const user = await requireUser();
  const params = await searchParams;
  const initialInspiration = params.inspiredBy
    ? await getInspirationSource(params.inspiredBy, user.id)
    : null;

  return (
    <PostComposer
      username={user.username}
      initialInspiration={initialInspiration}
    />
  );
}
