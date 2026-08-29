import { eq, and } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.js";
import { campaigns, apiKeys, forumTargets, accounts, forumPosts } from "../db/schema.js";
import { generateApiKey } from "../lib/api-key-crypto.js";
import { logger } from "../logger.js";
import type { McpErrorCategory } from "../errors.js";

const createCampaignInputSchema = z.object({
  userId: z.string().uuid(),
  name: z.string().min(1),
  targetUrl: z.string().url(),
  serviceName: z.string().min(1),
  serviceDescription: z.string().default(""),
  keyBenefits: z.array(z.string()).default([]),
  tone: z.enum(["subtle", "moderate", "direct"]).default("subtle"),
  avoidTopics: z.array(z.string()).default([]),
  exampleReplies: z.array(z.string()).default([]),
  requiresApproval: z.boolean().default(false),
});

export type CreateCampaignInput = z.infer<typeof createCampaignInputSchema>;

export type CampaignSummary = {
  id: string;
  name: string;
  targetUrl: string;
  serviceName: string;
  serviceDescription: string;
  keyBenefits: unknown;
  tone: string;
  avoidTopics: unknown;
  exampleReplies: unknown;
  requiresApproval: boolean;
  status: string;
  standingTenureDays: number;
  standingVolumeThreshold: number;
  linkDropCooldownDays: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CampaignStats = {
  forumTargets: number;
  accounts: number;
  totalPosts: number;
  genuinePosts: number;
  linkDrops: number;
};

export type CampaignDetail = CampaignSummary & {
  apiKeyStatus: "active" | "revoked" | "none";
  apiKeyLastUsedAt: Date | null;
  stats: CampaignStats;
};

type CreateCampaignSuccess = {
  ok: true;
  campaign: CampaignSummary;
  apiKey: string;
};

type CreateCampaignError = {
  ok: false;
  category: Extract<McpErrorCategory, "validation">;
  message: string;
};

export type CreateCampaignResult = CreateCampaignSuccess | CreateCampaignError;

type RotateApiKeySuccess = { ok: true; campaign: CampaignSummary; apiKey: string };
type RotateApiKeyError = { ok: false; category: Extract<McpErrorCategory, "not_found">; message: string };
export type RotateApiKeyResult = RotateApiKeySuccess | RotateApiKeyError;

type UpdateStatusSuccess = { ok: true; campaignId: string; status: string };
type UpdateStatusError = { ok: false; category: Extract<McpErrorCategory, "not_found" | "validation">; message: string };
export type UpdateCampaignStatusResult = UpdateStatusSuccess | UpdateStatusError;

const campaignColumns = {
  id: campaigns.id,
  name: campaigns.name,
  targetUrl: campaigns.targetUrl,
  serviceName: campaigns.serviceName,
  serviceDescription: campaigns.serviceDescription,
  keyBenefits: campaigns.keyBenefits,
  tone: campaigns.tone,
  avoidTopics: campaigns.avoidTopics,
  exampleReplies: campaigns.exampleReplies,
  requiresApproval: campaigns.requiresApproval,
  status: campaigns.status,
  standingTenureDays: campaigns.standingTenureDays,
  standingVolumeThreshold: campaigns.standingVolumeThreshold,
  linkDropCooldownDays: campaigns.linkDropCooldownDays,
  createdAt: campaigns.createdAt,
  updatedAt: campaigns.updatedAt,
};

export async function createCampaign(input: CreateCampaignInput): Promise<CreateCampaignResult> {
  const parsed = createCampaignInputSchema.safeParse(input);
  if (!parsed.success) {
    logger.warn({ issues: parsed.error.issues }, "createCampaign blocked: validation");
    return { ok: false, category: "validation", message: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  logger.info({ name: parsed.data.name }, "createCampaign called");

  const [campaign] = await db.insert(campaigns).values({
    userId: parsed.data.userId,
    name: parsed.data.name,
    targetUrl: parsed.data.targetUrl,
    serviceName: parsed.data.serviceName,
    serviceDescription: parsed.data.serviceDescription,
    keyBenefits: parsed.data.keyBenefits,
    tone: parsed.data.tone,
    avoidTopics: parsed.data.avoidTopics,
    exampleReplies: parsed.data.exampleReplies,
    requiresApproval: parsed.data.requiresApproval,
    status: "draft",
  }).returning(campaignColumns);

  if (!campaign) throw new Error("Failed to create campaign");

  const { raw, hash } = generateApiKey();
  await db.insert(apiKeys).values({
    campaignId: campaign.id,
    keyHash: hash,
    rawKey: raw,
    status: "active",
  });

  logger.info({ campaignId: campaign.id }, "createCampaign done");
  return { ok: true, campaign, apiKey: raw };
}

export async function listCampaigns(userId?: string): Promise<CampaignSummary[]> {
  const rows = userId
    ? await db.select(campaignColumns).from(campaigns).where(eq(campaigns.userId, userId))
    : await db.select(campaignColumns).from(campaigns);
  return rows.filter((r) => r.status !== "archived");
}

export async function getCampaignById(campaignId: string, userId?: string): Promise<CampaignDetail | undefined> {
  const [row] = await db
    .select(campaignColumns)
    .from(campaigns)
    .where(userId ? and(eq(campaigns.id, campaignId), eq(campaigns.userId, userId)) : eq(campaigns.id, campaignId))
    .limit(1);

  if (!row) return undefined;

  const [keyRow] = await db
    .select({ status: apiKeys.status, lastUsedAt: apiKeys.lastUsedAt })
    .from(apiKeys)
    .where(eq(apiKeys.campaignId, campaignId))
    .limit(1);

  const targets = await db
    .select({ id: forumTargets.id })
    .from(forumTargets)
    .where(eq(forumTargets.campaignId, campaignId));
  const targetIds = targets.map((t) => t.id);

  let totalAccounts = 0;
  let totalPosts = 0;
  let totalLinkDrops = 0;
  let totalGenuinePosts = 0;

  if (targetIds.length > 0) {
    const accountRows = await db.select({ id: accounts.id, forumTargetId: accounts.forumTargetId }).from(accounts);
    const relevantAccounts = accountRows.filter((a) => targetIds.includes(a.forumTargetId));
    totalAccounts = relevantAccounts.length;

    const accountIds = relevantAccounts.map((a) => a.id);
    if (accountIds.length > 0) {
      const postRows = await db.select({ accountId: forumPosts.accountId, isLinkDrop: forumPosts.isLinkDrop }).from(forumPosts);
      const relevantPosts = postRows.filter((p) => accountIds.includes(p.accountId));
      totalPosts = relevantPosts.length;
      totalLinkDrops = relevantPosts.filter((p) => p.isLinkDrop).length;
      totalGenuinePosts = relevantPosts.filter((p) => !p.isLinkDrop).length;
    }
  }

  return {
    ...row,
    apiKeyStatus: (keyRow?.status ?? "none") as CampaignDetail["apiKeyStatus"],
    apiKeyLastUsedAt: keyRow?.lastUsedAt ?? null,
    stats: {
      forumTargets: targets.length,
      accounts: totalAccounts,
      totalPosts,
      genuinePosts: totalGenuinePosts,
      linkDrops: totalLinkDrops,
    },
  };
}

export async function updateCampaignStatus(
  campaignId: string,
  status: string,
  userId?: string,
): Promise<UpdateCampaignStatusResult> {
  const validStatuses = ["draft", "active", "paused", "completed", "archived"];
  if (!validStatuses.includes(status)) {
    return { ok: false, category: "validation", message: `Invalid status: ${status}` };
  }

  const [existing] = await db
    .select({ id: campaigns.id })
    .from(campaigns)
    .where(userId ? and(eq(campaigns.id, campaignId), eq(campaigns.userId, userId)) : eq(campaigns.id, campaignId))
    .limit(1);

  if (!existing) {
    return { ok: false, category: "not_found", message: "Campaign not found" };
  }

  await db.update(campaigns).set({ status, updatedAt: new Date() }).where(eq(campaigns.id, campaignId));
  logger.info({ campaignId, status }, "updateCampaignStatus done");
  return { ok: true, campaignId, status };
}

export async function getCampaignApiKey(campaignId: string, userId?: string): Promise<string | undefined> {
  const [row] = userId
    ? await db
        .select({ rawKey: apiKeys.rawKey })
        .from(apiKeys)
        .innerJoin(campaigns, eq(apiKeys.campaignId, campaigns.id))
        .where(and(eq(apiKeys.campaignId, campaignId), eq(campaigns.userId, userId)))
        .limit(1)
    : await db
        .select({ rawKey: apiKeys.rawKey })
        .from(apiKeys)
        .where(eq(apiKeys.campaignId, campaignId))
        .limit(1);

  return row?.rawKey ?? undefined;
}

export async function rotateApiKey(campaignId: string, userId?: string): Promise<RotateApiKeyResult> {
  logger.info({ campaignId }, "rotateApiKey called");

  const [campaign] = await db
    .select(campaignColumns)
    .from(campaigns)
    .where(userId ? and(eq(campaigns.id, campaignId), eq(campaigns.userId, userId)) : eq(campaigns.id, campaignId))
    .limit(1);

  if (!campaign) {
    logger.warn({ campaignId }, "rotateApiKey blocked: not_found");
    return { ok: false, category: "not_found", message: "Campaign not found." };
  }

  const { raw, hash } = generateApiKey();

  const [updatedKey] = await db
    .update(apiKeys)
    .set({ keyHash: hash, rawKey: raw, status: "active", lastUsedAt: null, updatedAt: new Date() })
    .where(eq(apiKeys.campaignId, campaignId))
    .returning({ id: apiKeys.id });

  if (!updatedKey) {
    logger.warn({ campaignId }, "rotateApiKey blocked: no key row to rotate");
    return { ok: false, category: "not_found", message: "Campaign has no API key to rotate." };
  }

  logger.info({ campaignId }, "rotateApiKey done");
  return { ok: true, campaign, apiKey: raw };
}
