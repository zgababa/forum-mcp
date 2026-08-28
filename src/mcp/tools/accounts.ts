import { McpServer } from "@modelcontextprotocol/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { ApiKeyContext } from "../../middleware/api-key.js";
import { db } from "../../db/client.js";
import { accounts, forumTargets } from "../../db/schema.js";
import { logger } from "../../logger.js";
import { jsonContent, resolveCampaign, withErrorHandling, errorContent } from "./shared.js";

const personaSchema = z.object({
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
}).strict();

export function registerAccountTools(server: McpServer, ctx: ApiKeyContext) {
  server.registerTool(
    "add_account",
    {
      description: "Add a forum account to a forum target with a persona profile.",
      inputSchema: z.object({
        forumTargetId: z.string().uuid(),
        username: z.string().min(1),
        password: z.string().min(1),
        email: z.string().email().optional(),
        persona: personaSchema,
      }),
    },
    async (input) => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "add_account");
      if (!resolved.ok) return resolved.result;

      const [target] = await db.select().from(forumTargets).where(eq(forumTargets.id, input.forumTargetId)).limit(1);
      if (!target || target.campaignId !== ctx.campaignId) {
        return errorContent("not_found", "Forum target not found in this campaign", false, { forumTargetId: input.forumTargetId });
      }

      logger.info({ forumTargetId: input.forumTargetId, username: input.username }, "add_account called");

      const [account] = await db.insert(accounts).values({
        forumTargetId: input.forumTargetId,
        username: input.username,
        password: input.password,
        email: input.email ?? null,
        persona: input.persona,
        status: "active",
      }).returning();

      if (!account) throw new Error("Failed to create account");

      logger.info({ accountId: account.id }, "account created");
      return jsonContent({ account });
    })
  );

  server.registerTool(
    "check_account_health",
    {
      description: "Check the health status of an account: posts made, deleted, warnings, restrictions.",
      inputSchema: z.object({
        accountId: z.string().uuid(),
      }),
    },
    async (input) => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "check_account_health");
      if (!resolved.ok) return resolved.result;

      const [account] = await db.select().from(accounts).where(eq(accounts.id, input.accountId)).limit(1);
      if (!account) {
        return errorContent("not_found", "Account not found", false, { accountId: input.accountId });
      }

      const [target] = await db.select().from(forumTargets).where(eq(forumTargets.id, account.forumTargetId)).limit(1);
      if (!target || target.campaignId !== ctx.campaignId) {
        return errorContent("not_found", "Account not found in this campaign", false, { accountId: input.accountId });
      }

      return jsonContent({
        accountId: account.id,
        username: account.username,
        status: account.status,
        postsMade: account.postsMade,
        postsDeleted: account.postsDeleted,
        warningsReceived: account.warningsReceived,
        restrictions: account.restrictions,
        lastLoginAt: account.lastLoginAt,
        lastPostAt: account.lastPostAt,
      });
    })
  );
}
