import { db } from "../db/client.js";
import { forumThreads, forumTargets } from "../db/schema.js";
import { eq, and } from "drizzle-orm";
import { analyzeThread as llmAnalyzeThread, type ThreadAnalysisResult } from "./llm.js";
import { logger } from "../logger.js";

export async function analyzeThreadFromUrl(
  threadUrl: string,
  forumTargetId: string,
  scrapeThread: (url: string) => Promise<{ title: string; posts: Array<{ author: string; content: string; postNumber: number }> }>,
): Promise<{ threadId: string; analysis: ThreadAnalysisResult }> {
  const [existing] = await db.select().from(forumThreads).where(
    and(
      eq(forumThreads.forumTargetId, forumTargetId),
      eq(forumThreads.url, threadUrl),
    )
  ).limit(1);

  if (existing?.analyzedAt) {
    return {
      threadId: existing.id,
      analysis: {
        sentiment: (existing.sentiment ?? "neutral") as ThreadAnalysisResult["sentiment"],
        participants: (existing.participants ?? []) as ThreadAnalysisResult["participants"],
        moderationLevel: (existing.moderationLevel ?? "moderate") as ThreadAnalysisResult["moderationLevel"],
        moderationRules: (existing.moderationRules ?? []) as string[],
        linkTolerance: (existing.linkTolerance ?? "contextual") as ThreadAnalysisResult["linkTolerance"],
        language: existing.language ?? "en",
        topic: existing.topic ?? "",
      },
    };
  }

  const threadData = await scrapeThread(threadUrl);
  const analysis = await llmAnalyzeThread({
    title: threadData.title,
    posts: threadData.posts,
    url: threadUrl,
  });

  let threadId = existing?.id;
  if (!threadId) {
    const [thread] = await db.insert(forumThreads).values({
      forumTargetId,
      url: threadUrl,
      title: threadData.title,
      topic: analysis.topic,
      language: analysis.language,
      sentiment: analysis.sentiment,
      participants: analysis.participants,
      moderationLevel: analysis.moderationLevel,
      moderationRules: analysis.moderationRules,
      linkTolerance: analysis.linkTolerance,
      analyzedAt: new Date(),
    }).returning();
    threadId = thread?.id;
  } else {
    await db.update(forumThreads).set({
      title: threadData.title,
      topic: analysis.topic,
      language: analysis.language,
      sentiment: analysis.sentiment,
      participants: analysis.participants,
      moderationLevel: analysis.moderationLevel,
      moderationRules: analysis.moderationRules,
      linkTolerance: analysis.linkTolerance,
      analyzedAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(forumThreads.id, threadId));
  }

  if (!threadId) throw new Error("Failed to create/update thread");

  logger.info({ threadId, url: threadUrl }, "thread analysis complete");
  return { threadId, analysis };
}
