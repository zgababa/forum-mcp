import { eq, and, lte } from "drizzle-orm";
import { db } from "../db/client.js";
import { forumPosts, accounts, forumTargets } from "../db/schema.js";
import { logger } from "../logger.js";

export async function canPost(accountId: string, forumTargetId: string): Promise<{ allowed: boolean; reason?: string }> {
  const [account] = await db.select().from(accounts).where(eq(accounts.id, accountId)).limit(1);
  if (!account) return { allowed: false, reason: "Account not found" };
  if (account.status !== "active") return { allowed: false, reason: `Account status is '${account.status}'` };

  if (account.lastPostAt) {
    const hoursSinceLastPost = (Date.now() - account.lastPostAt.getTime()) / (1000 * 60 * 60);
    if (hoursSinceLastPost < 1) {
      return { allowed: false, reason: `Only ${Math.round(hoursSinceLastPost * 60)} minutes since last post. Minimum 1 hour.` };
    }
  }

  return { allowed: true };
}

export async function schedulePost(accountId: string, forumTargetId: string): Promise<Date> {
  const [account] = await db.select().from(accounts).where(eq(accounts.id, accountId)).limit(1);
  if (!account) return new Date();

  if (!account.lastPostAt) {
    return new Date();
  }

  const hoursSinceLastPost = (Date.now() - account.lastPostAt.getTime()) / (1000 * 60 * 60);
  if (hoursSinceLastPost >= 2) {
    return new Date();
  }

  const delayMs = (2 - hoursSinceLastPost) * 60 * 60 * 1000;
  return new Date(Date.now() + delayMs);
}
