import { McpServer } from "@modelcontextprotocol/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { ApiKeyContext } from "../../middleware/api-key.js";
import { db } from "../../db/client.js";
import { accounts, forumTargets } from "../../db/schema.js";
import { logger } from "../../logger.js";
import { jsonContent, resolveCampaign, withErrorHandling, errorContent } from "./shared.js";

export function registerProfileTools(server: McpServer, ctx: ApiKeyContext) {
  server.registerTool(
    "update_profile",
    {
      description: "Update an account's persona profile.",
      inputSchema: z.object({
        accountId: z.string().uuid(),
        persona: z.object({
          name: z.string(),
          age: z.number().int().optional(),
          location: z.string().optional(),
          interests: z.array(z.string()).default([]),
          writingStyle: z.string().optional(),
          tone: z.string().optional(),
          bio: z.string().optional(),
          signature: z.string().optional(),
          backstory: z.string().optional(),
          expertise: z.array(z.string()).default([]),
        }).strict(),
      }),
    },
    async (input) => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "update_profile");
      if (!resolved.ok) return resolved.result;

      const [account] = await db.select().from(accounts).where(eq(accounts.id, input.accountId)).limit(1);
      if (!account) return errorContent("not_found", "Account not found", false, { accountId: input.accountId });

      const [target] = await db.select().from(forumTargets).where(eq(forumTargets.id, account.forumTargetId)).limit(1);
      if (!target || target.campaignId !== ctx.campaignId) {
        return errorContent("not_found", "Account not found in this campaign", false, { accountId: input.accountId });
      }

      await db.update(accounts).set({
        persona: input.persona,
        updatedAt: new Date(),
      }).where(eq(accounts.id, input.accountId));

      logger.info({ accountId: input.accountId }, "persona updated");
      return jsonContent({ accountId: input.accountId, persona: input.persona });
    })
  );
}
