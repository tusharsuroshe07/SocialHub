import { PostComposer } from "@/components/posts/PostComposer";
import { requireUser } from "@/lib/auth";

export default async function CreatePostPage() {
  const user = await requireUser();

  return <PostComposer username={user.username} />;
}
