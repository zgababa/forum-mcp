import type { BrowserSession } from "./types.js";

export type PlatformDetectionResult = {
  platform: "discourse" | "generic";
  confidence: number;
  metadata: Record<string, unknown>;
};

export async function detectForumPlatform(
  url: string,
  session?: BrowserSession,
): Promise<PlatformDetectionResult> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    const html = await response.text();

    if (
      html.includes('name="discourse') ||
      html.includes('Discourse/') ||
      html.includes('/discourse/') ||
      html.includes('content="Discourse"')
    ) {
      return {
        platform: "discourse",
        confidence: 0.95,
        metadata: { detectedVia: "html_meta" },
      };
    }

    if (html.includes('id="main-outlet"') || html.includes('class="crawler"')) {
      return {
        platform: "discourse",
        confidence: 0.9,
        metadata: { detectedVia: "html_structure" },
      };
    }

    return {
      platform: "generic",
      confidence: 0.5,
      metadata: { detectedVia: "default_fallback" },
    };
  } catch {
    return {
      platform: "generic",
      confidence: 0.3,
      metadata: { detectedVia: "fetch_failed", error: "Could not reach forum URL" },
    };
  }
}
