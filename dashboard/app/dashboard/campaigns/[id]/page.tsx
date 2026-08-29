import { notFound } from "next/navigation";
import { getCampaignAction, getCampaignApiKeyAction, rotateApiKeyAction, updateCampaignStatusAction } from "../../actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MaskedInput } from "../../masked-input";
import { RotateApiKeyButton } from "../../rotate-api-key-button";

function StatusBadge({ status }: { status: string }) {
  const variant = status === "active" ? "default" : status === "paused" ? "secondary" : status === "completed" ? "outline" : "secondary";
  return <Badge variant={variant}>{status}</Badge>;
}

async function updateStatus(campaignId: string, formData: FormData) {
  "use server";
  const status = formData.get("status") as string;
  await updateCampaignStatusAction(campaignId, status);
}

export default async function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campaign = await getCampaignAction(id);
  if (!campaign) notFound();

  const apiKey = await getCampaignApiKeyAction(id);

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{campaign.name}</h1>
        <p className="text-sm text-muted-foreground">{campaign.targetUrl}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Status</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <StatusBadge status={campaign.status} />
            </div>
            <div className="flex flex-wrap gap-2">
              {campaign.status !== "active" && (
                <form action={updateStatus.bind(null, id)}>
                  <input type="hidden" name="status" value="active" />
                  <Button type="submit" size="sm" variant="outline">Activate</Button>
                </form>
              )}
              {campaign.status === "active" && (
                <form action={updateStatus.bind(null, id)}>
                  <input type="hidden" name="status" value="paused" />
                  <Button type="submit" size="sm" variant="outline">Pause</Button>
                </form>
              )}
              {campaign.status !== "completed" && campaign.status !== "archived" && (
                <form action={updateStatus.bind(null, id)}>
                  <input type="hidden" name="status" value="completed" />
                  <Button type="submit" size="sm" variant="outline">Complete</Button>
                </form>
              )}
              {campaign.status !== "archived" && (
                <form action={updateStatus.bind(null, id)}>
                  <input type="hidden" name="status" value="archived" />
                  <Button type="submit" size="sm" variant="outline">Archive</Button>
                </form>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Configuration</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <div><span className="text-muted-foreground">Service:</span> {campaign.serviceName}</div>
            {campaign.serviceDescription && (
              <div><span className="text-muted-foreground">Description:</span> {campaign.serviceDescription}</div>
            )}
            <div><span className="text-muted-foreground">Tone:</span> {campaign.tone}</div>
            <div><span className="text-muted-foreground">Requires approval:</span> {campaign.requiresApproval ? "Yes" : "No"}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Standing thresholds</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <div><span className="text-muted-foreground">Tenure days:</span> {campaign.standingTenureDays}</div>
            <div><span className="text-muted-foreground">Volume threshold:</span> {campaign.standingVolumeThreshold}</div>
            <div><span className="text-muted-foreground">Link drop cooldown:</span> {campaign.linkDropCooldownDays} days</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Stats</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <div><span className="text-muted-foreground">Forum targets:</span> {campaign.stats.forumTargets}</div>
            <div><span className="text-muted-foreground">Accounts:</span> {campaign.stats.accounts}</div>
            <div><span className="text-muted-foreground">Total posts:</span> {campaign.stats.totalPosts}</div>
            <div><span className="text-muted-foreground">Genuine posts:</span> {campaign.stats.genuinePosts}</div>
            <div><span className="text-muted-foreground">Link drops:</span> {campaign.stats.linkDrops}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">API Key</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {apiKey ? (
            <MaskedInput value={apiKey} readOnly copyable />
          ) : (
            <p className="text-sm text-muted-foreground">No API key stored.</p>
          )}
          <div className="flex items-center gap-4">
            <Badge variant={campaign.apiKeyStatus === "active" ? "default" : "secondary"}>
              {campaign.apiKeyStatus}
            </Badge>
            {campaign.apiKeyLastUsedAt && (
              <span className="text-xs text-muted-foreground">
                Last used: {new Date(campaign.apiKeyLastUsedAt).toLocaleString()}
              </span>
            )}
          </div>
          <RotateApiKeyButton campaignId={id} action={rotateApiKeyAction} />
        </CardContent>
      </Card>
    </main>
  );
}
