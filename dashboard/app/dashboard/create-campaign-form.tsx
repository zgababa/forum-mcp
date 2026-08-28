"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { createCampaignAction, CreateCampaignActionInput } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type CreateCampaignFormProps = {
  action: typeof createCampaignAction;
};

type CreateCampaignFormState = {
  name: string;
  targetUrl: string;
  serviceName: string;
  serviceDescription: string;
  tone: string;
};

const EMPTY_FORM: CreateCampaignFormState = {
  name: "",
  targetUrl: "",
  serviceName: "",
  serviceDescription: "",
  tone: "subtle",
};

export function CreateCampaignForm({ action }: CreateCampaignFormProps) {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [createdApiKey, setCreatedApiKey] = useState<string | null>(null);

  function updateField(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreatedApiKey(null);

    const input: CreateCampaignActionInput = {
      name: form.name,
      targetUrl: form.targetUrl,
      serviceName: form.serviceName,
      serviceDescription: form.serviceDescription || undefined,
      tone: form.tone as "subtle" | "moderate" | "direct",
    };

    const result = await action(input);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    setCreatedApiKey(result.apiKey);
    setForm(EMPTY_FORM);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New campaign</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" type="text" name="name" value={form.name} onChange={updateField} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="serviceName">Service name</Label>
            <Input id="serviceName" type="text" name="serviceName" value={form.serviceName} onChange={updateField} required />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="targetUrl">Target URL</Label>
            <Input
              id="targetUrl"
              type="url"
              name="targetUrl"
              placeholder="https://example.com"
              value={form.targetUrl}
              onChange={updateField}
              required
            />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="serviceDescription">Service description</Label>
            <Input
              id="serviceDescription"
              type="text"
              name="serviceDescription"
              placeholder="Optional description of the service being promoted"
              value={form.serviceDescription}
              onChange={updateField}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tone">Tone</Label>
            <Select value={form.tone} onValueChange={(value) => setForm((current) => ({ ...current, tone: value }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="subtle">Subtle</SelectItem>
                <SelectItem value="moderate">Moderate</SelectItem>
                <SelectItem value="direct">Direct</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" className="sm:col-span-2 sm:w-fit">
            Create campaign
          </Button>
        </form>
        {error && (
          <Alert variant="destructive" className="mt-4">
            <AlertDescription role="alert">{error}</AlertDescription>
          </Alert>
        )}
        {createdApiKey && (
          <Alert className="mt-4">
            <AlertDescription>
              Campaign API Key (shown once, save it now):{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{createdApiKey}</code>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
