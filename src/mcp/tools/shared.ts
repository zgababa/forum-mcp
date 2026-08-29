import { eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { campaigns } from "../../db/schema.js";
import { logger } from "../../logger.js";
import { McpToolError, type McpErrorCategory, categorizeFailure, classifyError } from "../../errors.js";

export { McpToolError, ExternalApiError, type McpErrorCategory } from "../../errors.js";

type TextContent = { type: "text"; text: string };
type ToolResult = { content: TextContent[]; isError?: boolean };

export function jsonContent(value: unknown): ToolResult {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value) }],
  };
}

export function errorContent(
  category: McpErrorCategory,
  message: string,
  isRetryable: boolean,
  details?: Record<string, unknown>,
): ToolResult {
  return {
    isError: true,
    content: [{
      type: "text" as const,
      text: JSON.stringify({ isError: true, errorCategory: category, isRetryable, message, ...(details ? { details } : {}) }),
    }],
  };
}

export async function withErrorHandling(fn: () => Promise<ToolResult>): Promise<ToolResult> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof McpToolError) {
      return errorContent(err.category, err.message, err.isRetryable, err.details);
    }
    const { category, isRetryable, publicMessage } = classifyError(err);
    logger.error({ err, category }, "MCP tool handler error");
    return errorContent(category, publicMessage, isRetryable);
  }
}

type CampaignRow = {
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
};

export async function getCampaignForKey(campaignId: string): Promise<CampaignRow | undefined> {
  const [row] = await db
    .select({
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
    })
    .from(campaigns)
    .where(eq(campaigns.id, campaignId))
    .limit(1);
  return row;
}

type ResolvedCampaign = { ok: true; campaign: CampaignRow } | { ok: false; result: ToolResult };

export async function resolveCampaign(campaignId: string, toolName: string): Promise<ResolvedCampaign> {
  const campaign = await getCampaignForKey(campaignId);
  if (!campaign) {
    logger.warn({ campaignId }, `${toolName} blocked: campaign_not_found`);
    return { ok: false, result: errorContent("not_found", "Campaign not found", false, { campaignId }) };
  }
  return { ok: true, campaign };
}
