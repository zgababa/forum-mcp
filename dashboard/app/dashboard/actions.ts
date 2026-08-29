"use server";

import { headers } from "next/headers";
import { requireSession, type SessionUser } from "../../lib/session";
import {
  createCampaign,
  listCampaigns,
  getCampaignById,
  updateCampaignStatus,
  getCampaignApiKey,
  rotateApiKey,
  type CampaignSummary,
  type CampaignDetail,
} from "../../../src/tools/campaigns";

async function resolveSession(requestHeaders?: Headers) {
  return requireSession(requestHeaders ?? (await headers()));
}

export async function getCurrentUser(requestHeaders?: Headers): Promise<SessionUser> {
  const { user } = await resolveSession(requestHeaders);
  return user;
}

export type CreateCampaignActionInput = {
  name: string;
  targetUrl: string;
  serviceName: string;
  serviceDescription?: string;
  keyBenefits?: string[];
  tone?: "subtle" | "moderate" | "direct";
  avoidTopics?: string[];
  exampleReplies?: string[];
  requiresApproval?: boolean;
};

export type CampaignApiKeyActionResult = { ok: true; campaign: CampaignSummary; apiKey: string } | { ok: false; error: string };

export type CreateCampaignActionResult = CampaignApiKeyActionResult;

export async function createCampaignAction(
  input: CreateCampaignActionInput,
  requestHeaders?: Headers,
): Promise<CreateCampaignActionResult> {
  const { user } = await resolveSession(requestHeaders);

  const result = await createCampaign({
    userId: user.id,
    name: input.name,
    targetUrl: input.targetUrl,
    serviceName: input.serviceName,
    serviceDescription: input.serviceDescription ?? "",
    keyBenefits: input.keyBenefits ?? [],
    tone: input.tone ?? "subtle",
    avoidTopics: input.avoidTopics ?? [],
    exampleReplies: input.exampleReplies ?? [],
    requiresApproval: input.requiresApproval ?? false,
  });
  if (!result.ok) {
    return { ok: false, error: result.message };
  }

  return { ok: true, campaign: result.campaign, apiKey: result.apiKey };
}

export async function listCampaignsAction(requestHeaders?: Headers): Promise<CampaignSummary[]> {
  const { user } = await resolveSession(requestHeaders);
  return listCampaigns(user.id);
}

export async function getCampaignAction(campaignId: string, requestHeaders?: Headers): Promise<CampaignDetail | undefined> {
  const { user } = await resolveSession(requestHeaders);
  return getCampaignById(campaignId, user.id);
}

export type UpdateCampaignStatusActionResult = { ok: true; campaignId: string; status: string } | { ok: false; error: string };

export async function updateCampaignStatusAction(
  campaignId: string,
  status: string,
  requestHeaders?: Headers,
): Promise<UpdateCampaignStatusActionResult> {
  const { user } = await resolveSession(requestHeaders);

  const result = await updateCampaignStatus(campaignId, status, user.id);
  if (!result.ok) {
    return { ok: false, error: result.message };
  }

  return { ok: true, campaignId: result.campaignId, status: result.status };
}

export async function getCampaignApiKeyAction(campaignId: string, requestHeaders?: Headers): Promise<string | undefined> {
  const { user } = await resolveSession(requestHeaders);
  return getCampaignApiKey(campaignId, user.id);
}

export type RotateApiKeyActionResult = CampaignApiKeyActionResult;

export async function rotateApiKeyAction(
  campaignId: string,
  requestHeaders?: Headers,
): Promise<RotateApiKeyActionResult> {
  const { user } = await resolveSession(requestHeaders);

  const result = await rotateApiKey(campaignId, user.id);
  if (!result.ok) {
    return { ok: false, error: result.message };
  }

  return { ok: true, campaign: result.campaign, apiKey: result.apiKey };
}
