import type {
  ForumAdapter,
  BrowserSession,
  AccountCredentials,
  LoginResult,
  ThreadData,
  PostResult,
  ProfileData,
  AccountStatus,
} from "./types.js";
import { logger } from "../logger.js";

export class DiscourseAdapter implements ForumAdapter {
  platform = "discourse" as const;

  async login(session: BrowserSession, credentials: AccountCredentials): Promise<LoginResult> {
    logger.info({ username: credentials.username }, "discourse: login");

    const page = session.page as { goto: (url: string) => Promise<void>; fill: (sel: string, val: string) => Promise<void>; click: (sel: string) => Promise<void>; waitForURL: (pattern: RegExp) => Promise<void>; context: () => { cookies: () => Promise<unknown[]> } };
    const pageUrl = (session.page as { url: () => string }).url();

    await page.goto(`${new URL(pageUrl).origin}/login`);
    await page.fill("#login-account-name", credentials.username);
    await page.fill("#login-account-password", credentials.password);
    await page.click("#login-button");
    await page.waitForURL(/\/$/);

    const cookies = await page.context().cookies();
    return { success: true, cookies };
  }

  async readThread(session: BrowserSession, url: string): Promise<ThreadData> {
    logger.info({ url }, "discourse: readThread");

    const apiUrl = url.replace(/\/$/, "") + ".json";
    const response = await fetch(apiUrl);
    const data = await response.json() as {
      title: string;
      post_stream: { posts: Array<{ username: string; cooked: string; post_number: number; created_at: string }> };
    };

    return {
      url,
      title: data.title,
      posts: data.post_stream.posts.map((p) => ({
        author: p.username,
        content: p.cooked,
        timestamp: p.created_at,
        postNumber: p.post_number,
      })),
      metadata: {},
    };
  }

  async postReply(session: BrowserSession, threadUrl: string, content: string): Promise<PostResult> {
    logger.info({ threadUrl }, "discourse: postReply");

    const page = session.page as {
      goto: (url: string) => Promise<void>;
      fill: (sel: string, val: string) => Promise<void>;
      click: (sel: string) => Promise<void>;
      waitForResponse: (matcher: (resp: { url: () => string }) => boolean) => Promise<{ ok: () => boolean }>;
    };

    await page.goto(threadUrl);
    await page.fill("#reply-control .d-editor-input", content);

    const [response] = await Promise.all([
      page.waitForResponse((resp) => resp.url().includes("/posts")),
      page.click("#reply-control .create"),
    ]);
    const success = response.ok();

    return success
      ? { success: true, postUrl: threadUrl }
      : { success: false, error: "Post request failed" };
  }

  async updateProfile(session: BrowserSession, profile: ProfileData): Promise<void> {
    logger.info("discourse: updateProfile");

    const page = session.page as {
      goto: (url: string) => Promise<void>;
      fill: (sel: string, val: string) => Promise<void>;
      click: (sel: string) => Promise<void>;
      waitForTimeout: (ms: number) => Promise<void>;
    };
    const pageUrl = (session.page as { url: () => string }).url();
    const origin = new URL(pageUrl).origin;

    await page.goto(`${origin}/my/preferences`);
    if (profile.bio) await page.fill("#edit-bio", profile.bio);
    if (profile.website) await page.fill("#edit-website", profile.website);
    if (profile.location) await page.fill("#edit-location", profile.location);
    await page.click(".save-user-button");
    await page.waitForTimeout(1000);
  }

  async checkAccountStatus(_session: BrowserSession): Promise<AccountStatus> {
    return {
      active: true,
      restricted: false,
      banned: false,
      warnings: [],
      restrictions: [],
    };
  }
}
