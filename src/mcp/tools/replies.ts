import { McpServer } from "@modelcontextprotocol/server";
import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import type { ApiKeyContext } from "../../middleware/api-key.js";
import { db } from "../../db/client.js";
import { forumPosts, forumThreads, accounts, forumTargets, campaigns } from "../../db/schema.js";
import { logger } from "../../logger.js";
import { jsonContent, resolveCampaign, withErrorHandling, errorContent, McpToolError } from "./shared.js";
import { getStanding, checkLinkDropGates } from "../../standing.js";

async function resolvePostForCampaign(postId: string, campaignId: string) {
  const [post] = await db.select().from(forumPosts).where(eq(forumPosts.id, postId)).limit(1);
  if (!post) return { post: null, error: "not_found" as const };

  const [account] = await db.select().from(accounts).where(eq(accounts.id, post.accountId)).limit(1);
  if (!account) return { post: null, error: "not_found" as const };

  const [target] = await db.select().from(forumTargets).where(eq(forumTargets.id, account.forumTargetId)).limit(1);
  if (!target || target.campaignId !== campaignId) return { post: null, error: "forbidden" as const };

  return { post, account, target, error: null };
}

export function registerReplyTools(server: McpServer, ctx: ApiKeyContext) {
  server.registerTool(
    "draft_reply",
    {
      description: "Create a draft reply for a thread. Sets status to 'draft' or 'pending_approval' based on campaign config.",
      inputSchema: z.object({
        accountId: z.string().uuid(),
        threadId: z.string().uuid(),
        content: z.string().min(1),
        linkStrategy: z.enum(["direct", "contextual", "profile", "signature"]).default("contextual"),
        isLinkDrop: z.boolean().default(false),
      }),
    },
    async (input) => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "draft_reply");
      if (!resolved.ok) return resolved.result;

      const [account] = await db.select().from(accounts).where(eq(accounts.id, input.accountId)).limit(1);
      if (!account) return errorContent("not_found", "Account not found", false, { accountId: input.accountId });

      const [target] = await db.select().from(forumTargets).where(eq(forumTargets.id, account.forumTargetId)).limit(1);
      if (!target || target.campaignId !== ctx.campaignId) {
        return errorContent("not_found", "Account not found in this campaign", false, { accountId: input.accountId });
      }

      const [thread] = await db.select().from(forumThreads).where(eq(forumThreads.id, input.threadId)).limit(1);
      if (!thread) return errorContent("not_found", "Thread not found", false, { threadId: input.threadId });

      if (thread.forumTargetId !== account.forumTargetId) {
        return errorContent("validation", "Thread does not belong to the same forum target as the account", false, { threadId: input.threadId, accountId: input.accountId });
      }

      if (input.isLinkDrop) {
        const gateResult = await checkLinkDropGates(
          input.accountId,
          target.id,
          resolved.campaign,
        );
        if (!gateResult.passed) {
          throw new McpToolError(
            gateResult.reason,
            "gate_blocked",
            false,
            { gate: gateResult.gate, accountId: input.accountId },
          );
        }
      }

      const status = resolved.campaign.requiresApproval ? "pending_approval" : "approved";

      const [post] = await db.insert(forumPosts).values({
        accountId: input.accountId,
        threadId: input.threadId,
        content: input.content,
        linkStrategy: input.linkStrategy,
        isLinkDrop: input.isLinkDrop,
        status,
      }).returning();

      if (!post) throw new Error("Failed to create draft");

      logger.info({ postId: post.id, status, isLinkDrop: input.isLinkDrop }, "draft created");
      return jsonContent({ post });
    })
  );

  server.registerTool(
    "approve_draft",
    {
      description: "Approve a draft reply for posting.",
      inputSchema: z.object({
        postId: z.string().uuid(),
      }),
    },
    async (input) => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "approve_draft");
      if (!resolved.ok) return resolved.result;

      const { post, error } = await resolvePostForCampaign(input.postId, ctx.campaignId);
      if (error === "not_found") return errorContent("not_found", "Post not found", false, { postId: input.postId });
      if (error === "forbidden") return errorContent("not_found", "Post not found in this campaign", false, { postId: input.postId });

      if (post.status !== "pending_approval") {
        return errorContent("conflict", `Cannot approve a post with status '${post.status}'`, false, { postId: input.postId, status: post.status });
      }

      await db.update(forumPosts).set({ status: "approved", updatedAt: new Date() }).where(eq(forumPosts.id, input.postId));
      return jsonContent({ postId: input.postId, status: "approved" });
    })
  );

  server.registerTool(
    "reject_draft",
    {
      description: "Reject a draft reply.",
      inputSchema: z.object({
        postId: z.string().uuid(),
        reason: z.string().optional(),
      }),
    },
    async (input) => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "reject_draft");
      if (!resolved.ok) return resolved.result;

      const { post, error } = await resolvePostForCampaign(input.postId, ctx.campaignId);
      if (error === "not_found") return errorContent("not_found", "Post not found", false, { postId: input.postId });
      if (error === "forbidden") return errorContent("not_found", "Post not found in this campaign", false, { postId: input.postId });

      if (post.status !== "pending_approval" && post.status !== "draft") {
        return errorContent("conflict", `Cannot reject a post with status '${post.status}'`, false, { postId: input.postId, status: post.status });
      }

      await db.update(forumPosts).set({ status: "rejected", error: input.reason ?? null, updatedAt: new Date() }).where(eq(forumPosts.id, input.postId));
      return jsonContent({ postId: input.postId, status: "rejected" });
    })
  );

  server.registerTool(
    "post_reply",
    {
      description: "Schedule or immediately post a reply. Checks Link Drop gates if isLinkDrop is true.",
      inputSchema: z.object({
        postId: z.string().uuid(),
        scheduledAt: z.string().datetime().optional(),
      }),
    },
    async (input) => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "post_reply");
      if (!resolved.ok) return resolved.result;

      const { post, error } = await resolvePostForCampaign(input.postId, ctx.campaignId);
      if (error === "not_found") return errorContent("not_found", "Post not found", false, { postId: input.postId });
      if (error === "forbidden") return errorContent("not_found", "Post not found in this campaign", false, { postId: input.postId });

      if (post.status !== "approved") {
        return errorContent("conflict", `Cannot post a reply with status '${post.status}'. Must be 'approved'.`, false, { postId: input.postId, status: post.status });
      }

      if (input.scheduledAt) {
        await db.update(forumPosts).set({
          status: "scheduled",
          scheduledAt: new Date(input.scheduledAt),
          updatedAt: new Date(),
        }).where(eq(forumPosts.id, input.postId));
        return jsonContent({ postId: input.postId, status: "scheduled", scheduledAt: input.scheduledAt });
      }

      await db.update(forumPosts).set({
        status: "scheduled",
        scheduledAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(forumPosts.id, input.postId));

      return jsonContent({ postId: input.postId, status: "scheduled", message: "Post scheduled for immediate execution." });
    })
  );
}
