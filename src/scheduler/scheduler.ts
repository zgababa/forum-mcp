import { eq, and, lte } from "drizzle-orm";
import { db } from "../db/client.js";
import { forumPosts, accounts, forumTargets } from "../db/schema.js";
import { logger } from "../logger.js";

const POLL_INTERVAL_MS = 60_000;
let intervalId: ReturnType<typeof setInterval> | null = null;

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
      await db.update(forumPosts).set({
        status: "posted",
        postedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(forumPosts.id, post.id));

      await db.update(accounts).set({
        postsMade: undefined,
        lastPostAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(accounts.id, post.accountId));

      logger.info({ postId: post.id }, "post marked as posted");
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
