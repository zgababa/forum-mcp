import { eq, and, lte } from "drizzle-orm";
import { db } from "../db/client.js";
import { forumPosts, accounts, forumTargets, forumThreads, campaigns } from "../db/schema.js";
import { logger } from "../logger.js";
import { createSession } from "../browser/session.js";
import { DiscourseAdapter } from "../adapters/discourse.js";
import { GenericAdapter } from "../adapters/generic.js";
import type { ForumAdapter } from "../adapters/types.js";
import { checkLinkDropGates } from "../standing.js";

const POLL_INTERVAL_MS = 60_000;
let intervalId: ReturnType<typeof setInterval> | null = null;

function getAdapter(platformType: string | null): ForumAdapter {
  switch (platformType) {
    case "discourse":
      return new DiscourseAdapter();
    default:
      return new GenericAdapter();
  }
}

export function startScheduler(): void {
  if (intervalId) return;

  logger.info("starting forum post scheduler");

  intervalId = setInterval(async () => {
    try {
      await processPendingPosts();
    } catch (err) {
      logger.error({ err }, "scheduler tick failed");
    }
  }, POLL_INTERVAL_MS);
}

export function stopScheduler(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    logger.info("scheduler stopped");
  }
}

async function processPendingPosts(): Promise<void> {
  const now = new Date();

  const duePosts = await db
    .select()
    .from(forumPosts)
    .where(
      and(
        eq(forumPosts.status, "scheduled"),
        lte(forumPosts.scheduledAt, now),
      )
    );

  if (duePosts.length === 0) return;

  logger.info({ count: duePosts.length }, "processing scheduled posts");

  for (const post of duePosts) {
    try {
      const [account] = await db.select().from(accounts).where(eq(accounts.id, post.accountId)).limit(1);
      if (!account) throw new Error(`Account not found for post ${post.id}`);

      const [target] = await db.select().from(forumTargets).where(eq(forumTargets.id, account.forumTargetId)).limit(1);
      if (!target) throw new Error(`Forum target not found for account ${account.id}`);

      const [thread] = await db.select().from(forumThreads).where(eq(forumThreads.id, post.threadId)).limit(1);
      if (!thread) throw new Error(`Thread not found for post ${post.id}`);

      if (post.isLinkDrop) {
        const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, target.campaignId)).limit(1);
        if (campaign) {
          const gateResult = await checkLinkDropGates(post.accountId, account.forumTargetId, campaign);
          if (!gateResult.passed) {
            logger.warn({ postId: post.id, reason: gateResult.reason }, "link-drop gate recheck failed, skipping");
            continue;
          }
        }
      }

      const adapter = getAdapter(target.platformType);
      const session = await createSession();

      try {
        const result = await adapter.postReply(session, thread.url, post.content);
        if (!result.success) {
          throw new Error(result.error ?? "Post execution failed");
        }
      } finally {
        await session.close();
      }

      await db.update(forumPosts).set({
        status: "posted",
        postedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(forumPosts.id, post.id));

      await db.update(accounts).set({
        postsMade: account.postsMade + 1,
        lastPostAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(accounts.id, post.accountId));

      logger.info({ postId: post.id }, "post executed and marked as posted");
    } catch (err) {
      logger.error({ err, postId: post.id }, "failed to process scheduled post");
      await db.update(forumPosts).set({
        status: "failed",
        error: err instanceof Error ? err.message : String(err),
        updatedAt: new Date(),
      }).where(eq(forumPosts.id, post.id));
    }
  }
}
