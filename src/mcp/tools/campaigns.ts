import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { ApiKeyContext } from "../../middleware/api-key.js";
import { logger } from "../../logger.js";
import { jsonContent, resolveCampaign, withErrorHandling } from "./shared.js";
import {
  createCampaign,
  listCampaigns,
  updateCampaignStatus,
} from "../../tools/campaigns.js";

export function registerCampaignTools(server: McpServer, ctx: ApiKeyContext) {
  server.registerTool(
    "list_campaigns",
    {
      description: "List all campaigns that are not archived.",
      inputSchema: z.object({}),
    },
    async () => withErrorHandling(async () => {
      const active = await listCampaigns();
      return jsonContent({ campaigns: active });
    })
  );

  server.registerTool(
    "start_campaign",
    {
      description: "Activate a campaign. Sets status to 'active'.",
      inputSchema: z.object({}),
    },
    async () => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "start_campaign");
      if (!resolved.ok) return resolved.result;

      const result = await updateCampaignStatus(ctx.campaignId, "active");
      if (!result.ok) throw new Error(result.message);
      return jsonContent({ campaignId: ctx.campaignId, status: "active" });
    })
  );

  server.registerTool(
    "pause_campaign",
    {
      description: "Pause a campaign. Sets status to 'paused'.",
      inputSchema: z.object({}),
    },
    async () => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "pause_campaign");
      if (!resolved.ok) return resolved.result;

      const result = await updateCampaignStatus(ctx.campaignId, "paused");
      if (!result.ok) throw new Error(result.message);
      return jsonContent({ campaignId: ctx.campaignId, status: "paused" });
    })
  );

  server.registerTool(
    "resume_campaign",
    {
      description: "Resume a paused campaign. Sets status to 'active'.",
      inputSchema: z.object({}),
    },
    async () => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "resume_campaign");
      if (!resolved.ok) return resolved.result;

      const result = await updateCampaignStatus(ctx.campaignId, "active");
      if (!result.ok) throw new Error(result.message);
      return jsonContent({ campaignId: ctx.campaignId, status: "active" });
    })
  );

  server.registerTool(
    "complete_campaign",
    {
      description: "Mark a campaign as completed.",
      inputSchema: z.object({}),
    },
    async () => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "complete_campaign");
      if (!resolved.ok) return resolved.result;

      const result = await updateCampaignStatus(ctx.campaignId, "completed");
      if (!result.ok) throw new Error(result.message);
      return jsonContent({ campaignId: ctx.campaignId, status: "completed" });
    })
  );

  server.registerTool(
    "archive_campaign",
    {
      description: "Archive a campaign. Hidden from list_campaigns.",
      inputSchema: z.object({}),
    },
    async () => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "archive_campaign");
      if (!resolved.ok) return resolved.result;

      const result = await updateCampaignStatus(ctx.campaignId, "archived");
      if (!result.ok) throw new Error(result.message);
      return jsonContent({ campaignId: ctx.campaignId, status: "archived" });
    })
  );

  server.registerTool(
    "get_campaign_status",
    {
      description: "Get campaign status with aggregated stats: forum targets, accounts, posts, link drops.",
      inputSchema: z.object({}),
    },
    async () => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "get_campaign_status");
      if (!resolved.ok) return resolved.result;

      const { getCampaignById } = await import("../../tools/campaigns.js");
      const detail = await getCampaignById(ctx.campaignId);
      if (!detail) throw new Error("Campaign not found");

      return jsonContent({
        campaign: detail,
        stats: detail.stats,
      });
    })
  );
}
