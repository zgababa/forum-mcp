"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { rotateApiKeyAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

type RotateApiKeyButtonProps = {
  campaignId: string;
  action: typeof rotateApiKeyAction;
};

export function RotateApiKeyButton({ campaignId, action }: RotateApiKeyButtonProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [rotatedApiKey, setRotatedApiKey] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onRotate() {
    const confirmed = window.confirm(
      "Rotate this campaign's API key? The current key stops working immediately once the new one is generated.",
    );
    if (!confirmed) return;

    setPending(true);
    setError(null);
    setRotatedApiKey(null);

    try {
      const result = await action(campaignId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setRotatedApiKey(result.apiKey);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="outline" size="sm" onClick={onRotate} disabled={pending} className="w-fit">
        {pending ? "Rotating…" : "Rotate key"}
      </Button>
      {error && (
        <Alert variant="destructive">
          <AlertDescription role="alert">{error}</AlertDescription>
        </Alert>
      )}
      {rotatedApiKey && (
        <Alert>
          <AlertDescription>
            New Campaign API Key (shown once, save it now):{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{rotatedApiKey}</code>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
