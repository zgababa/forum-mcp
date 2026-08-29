import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { ApiKeyContext } from "../../middleware/api-key.js";
import { db } from "../../db/client.js";
import { forumTargets } from "../../db/schema.js";
import { logger } from "../../logger.js";
import { jsonContent, resolveCampaign, withErrorHandling } from "./shared.js";

export function registerForumTargetTools(server: McpServer, ctx: ApiKeyContext) {
  server.registerTool(
    "add_forum_target",
    {
      description: "Add a forum target to the campaign. Platform type is auto-detected if not provided.",
      inputSchema: z.object({
        forumUrl: z.string().url(),
        platformType: z.enum(["discourse", "generic"]).optional(),
      }),
    },
    async (input) => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "add_forum_target");
      if (!resolved.ok) return resolved.result;

      logger.info({ forumUrl: input.forumUrl, campaignId: ctx.campaignId }, "add_forum_target called");

      const [target] = await db.insert(forumTargets).values({
        campaignId: ctx.campaignId,
        forumUrl: input.forumUrl,
        platformType: input.platformType ?? null,
        status: "pending",
      }).returning();

      if (!target) throw new Error("Failed to create forum target");

      logger.info({ targetId: target.id }, "forum target created");
      return jsonContent({ forumTarget: target });
    })
  );

  server.registerTool(
    "list_forum_targets",
    {
      description: "List all forum targets for the current campaign.",
      inputSchema: z.object({}),
    },
    async () => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "list_forum_targets");
      if (!resolved.ok) return resolved.result;

      const targets = await db.select().from(forumTargets);
      const campaignTargets = targets.filter((t) => t.campaignId === ctx.campaignId);
      return jsonContent({ forumTargets: campaignTargets });
    })
  );
}
