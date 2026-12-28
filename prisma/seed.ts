import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { MediaType, PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("Set DIRECT_URL or DATABASE_URL in .env before seeding.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const DEMO_PASSWORD = "Password123!";

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const usersData = [
    {
      email: "maya@pulse.demo",
      username: "maya_lens",
      name: "Maya Patel",
      bio: "Street photography, coffee, and golden hour light.",
      image: "https://res.cloudinary.com/demo/image/upload/w_400,h_400,c_fill,g_face/woman.jpg",
      imagePublicId: "seed/avatar-maya",
    },
    {
      email: "arjun@pulse.demo",
      username: "arjun_travels",
      name: "Arjun Verma",
      bio: "Chasing coastlines and mountain trails.",
      image: "https://res.cloudinary.com/demo/image/upload/w_400,h_400,c_fill,g_face/smiling_man.jpg",
      imagePublicId: "seed/avatar-arjun",
    },
    {
      email: "sara@pulse.demo",
      username: "sara_cooks",
      name: "Sara Khan",
      bio: "Simple homemade recipes and weekend baking.",
      image: "https://res.cloudinary.com/demo/image/upload/w_400,h_400,c_fill,g_face/face_top.jpg",
      imagePublicId: "seed/avatar-sara",
    },
    {
      email: "dev@pulse.demo",
      username: "dev_minimal",
      name: "Dev Rao",
      bio: "Architecture, clean lines, and film frames.",
      image: "https://res.cloudinary.com/demo/image/upload/w_400,h_400,c_fill,g_face/man_standing.jpg",
      imagePublicId: "seed/avatar-dev",
    },
  ];

  const users = new Map<string, string>();
  for (const data of usersData) {
    const user = await prisma.user.upsert({
      where: { email: data.email },
      update: {},
      create: {
        ...data,
        passwordHash,
      },
      select: { id: true, username: true },
    });
    users.set(user.username, user.id);
  }

  const mayaId = users.get("maya_lens")!;
  const arjunId = users.get("arjun_travels")!;
  const saraId = users.get("sara_cooks")!;
  const devId = users.get("dev_minimal")!;

  const postsData = [
    {
      id: "seed_post_1",
      authorId: mayaId,
      caption: "Morning light cutting through the avenue.",
      mediaUrl: "https://res.cloudinary.com/demo/image/upload/v1312461204/sample.jpg",
      mediaPublicId: "seed/post-1",
      mediaType: MediaType.IMAGE,
    },
    {
      id: "seed_post_2",
      authorId: arjunId,
      caption: "Quiet morning by the water before the city wakes up.",
      mediaUrl: "https://res.cloudinary.com/demo/image/upload/w_1080,h_1080,c_fill/beach_huts.jpg",
      mediaPublicId: "seed/post-2",
      mediaType: MediaType.IMAGE,
    },
    {
      id: "seed_post_3",
      authorId: saraId,
      caption: "Fresh berries for weekend pancakes.",
      mediaUrl: "https://res.cloudinary.com/demo/image/upload/w_1080,h_1080,c_fill/strawberries.jpg",
      mediaPublicId: "seed/post-3",
      mediaType: MediaType.IMAGE,
    },
    {
      id: "seed_post_4",
      authorId: devId,
      caption: "Symmetry and shadows on an overcast afternoon.",
      mediaUrl: "https://res.cloudinary.com/demo/image/upload/w_1080,h_1080,c_fill/building.jpg",
      mediaPublicId: "seed/post-4",
      mediaType: MediaType.IMAGE,
    },
    {
      id: "seed_post_5",
      authorId: arjunId,
      caption: "Golden hour ocean waves on repeat.",
      mediaUrl: "https://res.cloudinary.com/demo/video/upload/sea_turtle.mp4",
      mediaPublicId: "seed/post-5",
      mediaType: MediaType.VIDEO,
    },
    {
      id: "seed_post_6",
      authorId: mayaId,
      caption: "Weekend road trip stop—couldn't skip this view.",
      mediaUrl: "https://res.cloudinary.com/demo/image/upload/w_1080,h_1080,c_fill/landscapes/nature-mountains.jpg",
      mediaPublicId: "seed/post-6",
      mediaType: MediaType.IMAGE,
    },
  ];

  for (const post of postsData) {
    await prisma.post.upsert({
      where: { id: post.id },
      update: {},
      create: post,
    });
  }

  const follows = [
    { followerId: mayaId, followingId: arjunId },
    { followerId: mayaId, followingId: saraId },
    { followerId: arjunId, followingId: mayaId },
    { followerId: saraId, followingId: mayaId },
    { followerId: devId, followingId: mayaId },
    { followerId: devId, followingId: arjunId },
  ];

  for (const follow of follows) {
    await prisma.follow.upsert({
      where: {
        followerId_followingId: {
          followerId: follow.followerId,
          followingId: follow.followingId,
        },
      },
      update: {},
      create: follow,
    });
  }

  const likes = [
    { userId: mayaId, postId: "seed_post_2" },
    { userId: mayaId, postId: "seed_post_3" },
    { userId: arjunId, postId: "seed_post_1" },
    { userId: saraId, postId: "seed_post_1" },
    { userId: devId, postId: "seed_post_2" },
    { userId: devId, postId: "seed_post_5" },
  ];

  for (const like of likes) {
    await prisma.like.upsert({
      where: { userId_postId: { userId: like.userId, postId: like.postId } },
      update: {},
      create: like,
    });
  }

  const bookmarks = [
    { userId: mayaId, postId: "seed_post_3" },
    { userId: mayaId, postId: "seed_post_4" },
  ];

  for (const bookmark of bookmarks) {
    await prisma.bookmark.upsert({
      where: {
        userId_postId: { userId: bookmark.userId, postId: bookmark.postId },
      },
      update: {},
      create: bookmark,
    });
  }

  const comments = [
    {
      id: "seed_comment_1",
      postId: "seed_post_1",
      authorId: arjunId,
      content: "Love the tones on this one!",
    },
    {
      id: "seed_comment_2",
      postId: "seed_post_1",
      authorId: saraId,
      content: "The colors are so calm.",
    },
    {
      id: "seed_comment_3",
      postId: "seed_post_2",
      authorId: mayaId,
      content: "Need to visit this spot soon.",
    },
  ];

  for (const comment of comments) {
    await prisma.comment.upsert({
      where: { id: comment.id },
      update: {},
      create: comment,
    });
  }

  const counts = await Promise.all([
    prisma.user.count(),
    prisma.post.count(),
    prisma.follow.count(),
    prisma.like.count(),
    prisma.bookmark.count(),
    prisma.comment.count(),
  ]);

  console.log("Seed complete:", {
    users: counts[0],
    posts: counts[1],
    follows: counts[2],
    likes: counts[3],
    bookmarks: counts[4],
    comments: counts[5],
    demoLogin: "maya@pulse.demo / " + DEMO_PASSWORD,
  });
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
