import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateObject } from "ai";
import { z } from "zod";
import { env } from "../config.js";
import { logger } from "../logger.js";

const provider = createOpenAICompatible({
  name: "deepinfra",
  apiKey: env.deepinfraApiKey,
  baseURL: env.deepinfraBaseUrl,
});

const threadAnalysisSchema = z.object({
  sentiment: z.enum(["positive", "negative", "neutral", "mixed"]),
  participants: z.array(z.object({
    username: z.string(),
    role: z.string().optional(),
    postCount: z.number().int().optional(),
    sentiment: z.string().optional(),
    influence: z.string().optional(),
  })),
  moderationLevel: z.enum(["strict", "moderate", "lax"]),
  moderationRules: z.array(z.string()),
  linkTolerance: z.enum(["direct", "contextual", "profile_only", "none"]),
  language: z.string(),
  topic: z.string(),
  insertionPoint: z.number().int().optional(),
  notes: z.string().optional(),
});

export type ThreadAnalysisResult = z.infer<typeof threadAnalysisSchema>;

export async function analyzeThread(threadData: {
  title: string;
  posts: Array<{ author: string; content: string; postNumber: number }>;
  url: string;
}): Promise<ThreadAnalysisResult> {
  const model = provider(env.deepinfraModelAnalysis);

  const prompt = `Analyze this forum thread and provide structured output.

Thread URL: ${threadData.url}
Title: ${threadData.title}

Posts:
${threadData.posts.map((p) => `[${p.postNumber}] ${p.author}: ${p.content}`).join("\n\n")}

Determine:
1. Overall sentiment (positive/negative/neutral/mixed)
2. Participants with their roles, influence level, and sentiment
3. Moderation level (strict/moderate/lax) and specific rules observed
4. Link tolerance (direct/contextual/profile_only/none) — how tolerant is this thread of promotional links?
5. Language of the thread
6. Main topic
7. Best insertion point (post number) for a new reply
8. Any notes for crafting a reply`;

  const { object } = await generateObject({
    model,
    schema: threadAnalysisSchema,
    prompt,
  });

  logger.info({ url: threadData.url, sentiment: object.sentiment, moderationLevel: object.moderationLevel }, "thread analysis complete");
  return object;
}

const replyDraftSchema = z.object({
  content: z.string(),
});

export async function draftReply(params: {
  threadTitle: string;
  threadTopic: string;
  sentiment: string;
  moderationLevel: string;
  linkTolerance: string;
  language: string;
  persona: {
    name: string;
    writingStyle?: string;
    tone?: string;
    interests?: string[];
    expertise?: string[];
    backstory?: string;
  };
  campaignTone: string;
  targetUrl: string;
  serviceName: string;
  keyBenefits: string[];
  linkStrategy: string;
  isLinkDrop: boolean;
  existingPosts: Array<{ author: string; content: string }>;
}): Promise<string> {
  const model = provider(env.deepinfraModelWriter);

  const personaDesc = [
    `Name: ${params.persona.name}`,
    params.persona.writingStyle ? `Writing style: ${params.persona.writingStyle}` : "",
    params.persona.tone ? `Tone: ${params.persona.tone}` : "",
    params.persona.interests?.length ? `Interests: ${params.persona.interests.join(", ")}` : "",
    params.persona.expertise?.length ? `Expertise: ${params.persona.expertise.join(", ")}` : "",
    params.persona.backstory ? `Backstory: ${params.persona.backstory}` : "",
  ].filter(Boolean).join("\n");

  const prompt = `You are posting on a forum as this persona:
${personaDesc}

Thread: "${params.threadTitle}" — Topic: ${params.threadTopic}
Sentiment: ${params.sentiment} | Moderation: ${params.moderationLevel} | Link tolerance: ${params.linkTolerance}
Language: ${params.language}

Campaign tone: ${params.campaignTone}
Service: ${params.serviceName}
${params.keyBenefits.length > 0 ? `Key benefits: ${params.keyBenefits.join(", ")}` : ""}
Target URL: ${params.targetUrl}
Link strategy: ${params.linkStrategy}
${params.isLinkDrop ? "This is a LINK DROP — you must include a promotional link." : "This is a GENUINE POST — no promotional link needed, just build reputation."}

Existing posts in thread:
${params.existingPosts.map((p) => `${p.author}: ${p.content}`).join("\n")}

Write a natural-sounding forum reply in ${params.language}. Match the persona's voice. Be helpful and contribute to the discussion. If inserting a link, do it naturally according to the link strategy.`;

  const { object } = await generateObject({
    model,
    schema: replyDraftSchema,
    prompt,
  });

  return object.content;
}
