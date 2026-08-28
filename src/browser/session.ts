import { logger } from "../logger.js";
import { env } from "../config.js";
import type { BrowserSession } from "../adapters/types.js";
import type { Page } from "playwright-core";

export async function createSession(): Promise<BrowserSession> {
  logger.info({ cdpUrl: env.openclawCdpUrl }, "creating browser session via CDP");

  const pw = await import("playwright-core");
  const browser = await pw.chromium.connectOverCDP(env.openclawCdpUrl);
  const contexts = browser.contexts();
  const context = contexts[0] ?? await browser.newContext();
  const pages = context.pages();
  const page = (pages[0] ?? await context.newPage()) as Page;

  return {
    page,
    cookies: [],
    localStorage: {},
    async close() {
      await page.close();
    },
  };
}

export async function restoreSession(
  _accountId: string,
  savedCookies: unknown[],
  savedLocalStorage: Record<string, string>,
): Promise<BrowserSession> {
  const session = await createSession();

  if (savedCookies.length > 0) {
    const page = session.page as Page;
    await page.context().addCookies(savedCookies as never);
    session.cookies = savedCookies;
  }

  if (savedLocalStorage && Object.keys(savedLocalStorage).length > 0) {
    session.localStorage = savedLocalStorage;
  }

  return session;
}

export async function saveSession(
  session: BrowserSession,
): Promise<{ cookies: unknown[]; localStorage: Record<string, string> }> {
  const page = session.page as Page;
  const cookies = await page.context().cookies();
  return { cookies, localStorage: session.localStorage };
}
