import { eq, and, asc } from "drizzle-orm";
import { db } from "./db/client.js";
import { forumPosts, accounts, forumTargets } from "./db/schema.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export type Standing = {
  tenureDays: number;
  volume: number;
  eligible: boolean;
};

export async function getStanding(
  accountId: string,
  forumTargetId: string,
  tenureDaysThreshold: number,
  volumeThreshold: number,
): Promise<Standing> {
  const genuinePosts = await db
    .select({ createdAt: forumPosts.createdAt })
    .from(forumPosts)
    .innerJoin(accounts, eq(forumPosts.accountId, accounts.id))
    .where(
      and(
        eq(forumPosts.accountId, accountId),
        eq(accounts.forumTargetId, forumTargetId),
        eq(forumPosts.isLinkDrop, false),
        eq(forumPosts.status, "posted"),
      )
    )
    .orderBy(asc(forumPosts.createdAt));

  const volume = genuinePosts.length;

  if (volume === 0) {
    return { tenureDays: 0, volume: 0, eligible: false };
  }

  const firstPost = genuinePosts[0];
  if (!firstPost) {
    return { tenureDays: 0, volume: 0, eligible: false };
  }

  const tenureDays = Math.floor((Date.now() - firstPost.createdAt.getTime()) / DAY_MS);
  const eligible = tenureDays >= tenureDaysThreshold && volume >= volumeThreshold;

  return { tenureDays, volume, eligible };
}

export type GateResult = {
  passed: boolean;
  gate?: "standing" | "cooldown";
  reason: string;
};

export async function checkLinkDropGates(
  accountId: string,
  forumTargetId: string,
  campaign: {
    standingTenureDays: number;
    standingVolumeThreshold: number;
    linkDropCooldownDays: number;
  },
): Promise<GateResult> {
  const standing = await getStanding(
    accountId,
    forumTargetId,
    campaign.standingTenureDays,
    campaign.standingVolumeThreshold,
  );

  if (!standing.eligible) {
    return {
      passed: false,
      gate: "standing",
      reason: `Standing not met: ${standing.tenureDays}/${campaign.standingTenureDays} days tenure, ${standing.volume}/${campaign.standingVolumeThreshold} genuine posts`,
    };
  }

  const lastLinkDrop = await db
    .select({ postedAt: forumPosts.postedAt, createdAt: forumPosts.createdAt })
    .from(forumPosts)
    .innerJoin(accounts, eq(forumPosts.accountId, accounts.id))
    .where(
      and(
        eq(forumPosts.accountId, accountId),
        eq(accounts.forumTargetId, forumTargetId),
        eq(forumPosts.isLinkDrop, true),
        eq(forumPosts.status, "posted"),
      )
    )
    .orderBy(eq(forumPosts.postedAt, forumPosts.postedAt))
    .limit(1);

  if (lastLinkDrop.length > 0 && lastLinkDrop[0]) {
    const lastDropDate = lastLinkDrop[0].postedAt ?? lastLinkDrop[0].createdAt;
    const daysSinceLastDrop = Math.floor((Date.now() - lastDropDate.getTime()) / DAY_MS);

    if (daysSinceLastDrop < campaign.linkDropCooldownDays) {
      return {
        passed: false,
        gate: "cooldown",
        reason: `Cooldown not met: ${daysSinceLastDrop}/${campaign.linkDropCooldownDays} days since last Link Drop`,
      };
    }
  }

  return { passed: true, reason: "All gates passed" };
}
