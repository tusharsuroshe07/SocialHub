import { createNotification, removeNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { extractHashtags, extractMentions } from "@/lib/rich-text";

interface SyncPostMetadataInput {
  postId: string;
  authorId: string;
  caption: string | null;
  /** Skip MENTION notifications for locked Time-Capsule posts so secrets aren't spoiled. */
  isLockedCapsule?: boolean;
}

/**
 * Synchronizes `Hashtag`/`PostHashtag` and `Mention` rows for a post caption,
 * and sends/removes `MENTION` notifications as mentions are added or removed.
 * Runs best-effort so metadata errors never break publishing a post.
 */
export async function syncPostMentionsAndHashtags(
  input: SyncPostMetadataInput
): Promise<void> {
  const tags = extractHashtags(input.caption);
  const usernames = extractMentions(input.caption);

  try {
    // 1. Sync Hashtag & PostHashtag rows
    await prisma.postHashtag.deleteMany({ where: { postId: input.postId } });
    if (tags.length > 0) {
      for (const name of tags) {
        const tag = await prisma.hashtag.upsert({
          where: { name },
          create: { name },
          update: {},
          select: { id: true },
        });
        await prisma.postHashtag.upsert({
          where: {
            postId_hashtagId: {
              postId: input.postId,
              hashtagId: tag.id,
            },
          },
          create: {
            postId: input.postId,
            hashtagId: tag.id,
          },
          update: {},
        });
      }
    }

    // 2. Sync Mention rows & notifications
    const previousMentions = await prisma.mention.findMany({
      where: { postId: input.postId },
      select: { mentionedUserId: true },
    });
    const prevIds = new Set(previousMentions.map((m) => m.mentionedUserId));

    const matchedUsers =
      usernames.length > 0
        ? await prisma.user.findMany({
            where: {
              username: { in: usernames },
              id: { not: input.authorId }, // Never notify or store self-mentions.
            },
            select: { id: true },
          })
        : [];
    const nextIds = new Set(matchedUsers.map((u) => u.id));

    await prisma.mention.deleteMany({ where: { postId: input.postId } });
    if (matchedUsers.length > 0) {
      await prisma.mention.createMany({
        data: matchedUsers.map((u) => ({
          postId: input.postId,
          mentionedUserId: u.id,
        })),
        skipDuplicates: true,
      });
    }

    // Remove alerts for users removed during caption edit.
    for (const removedId of prevIds) {
      if (!nextIds.has(removedId)) {
        await removeNotification({
          recipientId: removedId,
          actorId: input.authorId,
          type: "MENTION",
          postId: input.postId,
        });
      }
    }

    // Send alerts for newly mentioned users unless this post is a locked capsule.
    if (!input.isLockedCapsule) {
      for (const nextId of nextIds) {
        if (!prevIds.has(nextId)) {
          await createNotification({
            recipientId: nextId,
            actorId: input.authorId,
            type: "MENTION",
            postId: input.postId,
          });
        }
      }
    }
  } catch (error) {
    console.error("syncPostMentionsAndHashtags failed:", error);
  }
}
