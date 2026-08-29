import { McpServer } from "@modelcontextprotocol/server";
import { eq, and } from "drizzle-orm";
import { z } from "zod";
import type { ApiKeyContext } from "../../middleware/api-key.js";
import { db } from "../../db/client.js";
import { forumThreads, forumTargets } from "../../db/schema.js";
import { logger } from "../../logger.js";
import { jsonContent, resolveCampaign, withErrorHandling, errorContent } from "./shared.js";

export function registerAnalysisTools(server: McpServer, ctx: ApiKeyContext) {
  server.registerTool(
    "analyze_thread",
    {
      description: "Analyze a forum thread: sentiment, participants, moderation level, link tolerance, language. Stores the analysis and returns it.",
      inputSchema: z.object({
        forumTargetId: z.string().uuid(),
        threadUrl: z.string().url(),
      }),
    },
    async (input) => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "analyze_thread");
      if (!resolved.ok) return resolved.result;

      const [target] = await db.select().from(forumTargets).where(eq(forumTargets.id, input.forumTargetId)).limit(1);
      if (!target || target.campaignId !== ctx.campaignId) {
        return errorContent("not_found", "Forum target not found in this campaign", false, { forumTargetId: input.forumTargetId });
      }

      logger.info({ threadUrl: input.threadUrl, forumTargetId: input.forumTargetId }, "analyze_thread called");

      const existing = await db.select().from(forumThreads).where(
        and(
          eq(forumThreads.forumTargetId, input.forumTargetId),
          eq(forumThreads.url, input.threadUrl),
        )
      ).limit(1);

      if (existing.length > 0 && existing[0]) {
        if (existing[0].analyzedAt) {
          return jsonContent({
            thread: existing[0],
            cached: true,
            message: "Thread already analyzed. Use the existing analysis.",
          });
        }
        return jsonContent({
          thread: existing[0],
          cached: false,
          message: "Thread record exists but analysis is incomplete. Use the browser to scrape the thread, then call update_thread_analysis with the results.",
        });
      }

      const [thread] = await db.insert(forumThreads).values({
        forumTargetId: input.forumTargetId,
        url: input.threadUrl,
        title: "",
        topic: "",
        analyzedAt: null,
      }).returning();

      if (!thread) throw new Error("Failed to create thread record");

      return jsonContent({
        thread,
        cached: false,
        message: "Thread record created. Use the browser to scrape the thread, then call update_thread_analysis with the results.",
      });
    })
  );

  server.registerTool(
    "update_thread_analysis",
    {
      description: "Update a thread record with analysis results (after browser scraping + LLM analysis).",
      inputSchema: z.object({
        threadId: z.string().uuid(),
        title: z.string(),
        topic: z.string(),
        language: z.string().optional(),
        sentiment: z.enum(["positive", "negative", "neutral", "mixed"]),
        participants: z.array(z.object({
          username: z.string(),
          role: z.string().optional(),
          postCount: z.number().int().optional(),
          sentiment: z.string().optional(),
          influence: z.string().optional(),
        })).default([]),
        moderationLevel: z.enum(["strict", "moderate", "lax"]),
        moderationRules: z.array(z.string()).default([]),
        linkTolerance: z.enum(["direct", "contextual", "profile_only", "none"]),
      }),
    },
    async (input) => withErrorHandling(async () => {
      const resolved = await resolveCampaign(ctx.campaignId, "update_thread_analysis");
      if (!resolved.ok) return resolved.result;

      const [thread] = await db.select().from(forumThreads).where(eq(forumThreads.id, input.threadId)).limit(1);
      if (!thread) {
        return errorContent("not_found", "Thread not found", false, { threadId: input.threadId });
      }

      const [target] = await db.select().from(forumTargets).where(eq(forumTargets.id, thread.forumTargetId)).limit(1);
      if (!target || target.campaignId !== ctx.campaignId) {
        return errorContent("not_found", "Thread not found in this campaign", false, { threadId: input.threadId });
      }

      await db.update(forumThreads).set({
        title: input.title,
        topic: input.topic,
        language: input.language ?? null,
        sentiment: input.sentiment,
        participants: input.participants,
        moderationLevel: input.moderationLevel,
        moderationRules: input.moderationRules,
        linkTolerance: input.linkTolerance,
        analyzedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(forumThreads.id, input.threadId));

      logger.info({ threadId: input.threadId }, "thread analysis updated");
      return jsonContent({ threadId: input.threadId, status: "analyzed" });
    })
  );
}
