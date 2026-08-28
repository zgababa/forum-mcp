import Link from "next/link";
import { getCurrentUser, createCampaignAction } from "./actions";
import { CreateCampaignForm } from "./create-campaign-form";
import { listCampaigns } from "../../../src/tools/campaigns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function StatusBadge({ status }: { status: string }) {
  const variant = status === "active" ? "default" : status === "paused" ? "secondary" : status === "completed" ? "outline" : "secondary";
  return <Badge variant={variant}>{status}</Badge>;
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const campaigns = await listCampaigns();

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Signed in as {user.email}.</p>
      </div>

      <CreateCampaignForm action={createCampaignAction} />

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Your campaigns</h2>
        {campaigns.length === 0 ? (
          <p className="text-sm text-muted-foreground">No campaigns yet.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {campaigns.map((campaign) => (
              <Card key={campaign.id}>
                <CardHeader className="flex-row items-start justify-between gap-4">
                  <div>
                    <CardTitle>{campaign.name}</CardTitle>
                    <p className="text-sm text-muted-foreground">{campaign.targetUrl}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <StatusBadge status={campaign.status} />
                    <span className="text-[11px] text-muted-foreground">
                      Tone: {campaign.tone}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/dashboard/campaigns/${campaign.id}`}>Manage campaign</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
