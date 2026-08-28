import { draftReply as llmDraftReply } from "./llm.js";
import { db } from "../db/client.js";
import { forumPosts, forumThreads } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { logger } from "../logger.js";

export async function generateReplyDraft(params: {
  threadId: string;
  accountId: string;
  persona: {
    name: string;
    writingStyle?: string;
    tone?: string;
    interests?: string[];
    expertise?: string[];
    backstory?: string;
  };
  campaign: {
    tone: string;
    targetUrl: string;
    serviceName: string;
    keyBenefits: string[];
  };
  linkStrategy: string;
  isLinkDrop: boolean;
}): Promise<string> {
  const [thread] = await db.select().from(forumThreads).where(eq(forumThreads.id, params.threadId)).limit(1);
  if (!thread) throw new Error("Thread not found");

  const existingPosts = await db.select().from(forumPosts).where(eq(forumPosts.threadId, params.threadId));

  const content = await llmDraftReply({
    threadTitle: thread.title,
    threadTopic: thread.topic,
    sentiment: thread.sentiment ?? "neutral",
    moderationLevel: thread.moderationLevel ?? "moderate",
    linkTolerance: thread.linkTolerance ?? "contextual",
    language: thread.language ?? "en",
    persona: params.persona,
    campaignTone: params.campaign.tone,
    targetUrl: params.campaign.targetUrl,
    serviceName: params.campaign.serviceName,
    keyBenefits: params.campaign.keyBenefits,
    linkStrategy: params.linkStrategy,
    isLinkDrop: params.isLinkDrop,
    existingPosts: existingPosts.map((p) => ({ author: "user", content: p.content })),
  });

  logger.info({ threadId: params.threadId, isLinkDrop: params.isLinkDrop }, "reply draft generated");
  return content;
}
