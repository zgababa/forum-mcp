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

const DEFAULT_SELECTORS = {
  usernameInput: 'input[name="username"], input[name="user"], input[type="text"]',
  passwordInput: 'input[name="password"], input[type="password"]',
  submitButton: 'button[type="submit"], input[type="submit"]',
  replyTextarea: 'textarea[name="message"], textarea[name="content"], textarea',
  replySubmitButton: 'button[type="submit"], input[type="submit"]',
};

export class GenericAdapter implements ForumAdapter {
  platform = "generic" as const;

  async login(session: BrowserSession, credentials: AccountCredentials): Promise<LoginResult> {
    logger.info({ username: credentials.username }, "generic: login");

    const page = session.page as {
      fill: (sel: string, val: string) => Promise<void>;
      click: (sel: string) => Promise<void>;
      waitForNavigation: () => Promise<void>;
      context: () => { cookies: () => Promise<unknown[]> };
    };

    await page.fill(DEFAULT_SELECTORS.usernameInput, credentials.username);
    await page.fill(DEFAULT_SELECTORS.passwordInput, credentials.password);
    await page.click(DEFAULT_SELECTORS.submitButton);
    await page.waitForNavigation();

    const cookies = await page.context().cookies();
    return { success: true, cookies };
  }

  async readThread(session: BrowserSession, url: string): Promise<ThreadData> {
    logger.info({ url }, "generic: readThread");

    const page = session.page as {
      goto: (url: string) => Promise<void>;
      title: () => Promise<string>;
      $$eval: (sel: string, fn: (els: Element[]) => unknown[]) => Promise<unknown[]>;
    };

    await page.goto(url);
    const title = await page.title();

    const posts = await page.$$eval(".post, .message, article, .comment", (els) =>
      els.map((el, i) => ({
        author: (el.querySelector(".author, .username, .name")?.textContent ?? "unknown").trim(),
        content: (el.querySelector(".content, .body, .text, p")?.textContent ?? "").trim(),
        postNumber: i + 1,
      }))
    );

    return {
      url,
      title,
      posts: posts as ThreadData["posts"],
      metadata: {},
    };
  }

  async postReply(session: BrowserSession, _threadUrl: string, content: string): Promise<PostResult> {
    logger.info("generic: postReply");

    const page = session.page as {
      fill: (sel: string, val: string) => Promise<void>;
      click: (sel: string) => Promise<void>;
      waitForNavigation: () => Promise<void>;
      url: () => string;
    };

    await page.fill(DEFAULT_SELECTORS.replyTextarea, content);
    await page.click(DEFAULT_SELECTORS.replySubmitButton);
    await page.waitForNavigation();

    return { success: true, postUrl: page.url() };
  }

  async updateProfile(session: BrowserSession, profile: ProfileData): Promise<void> {
    logger.info("generic: updateProfile");
    // Generic profile update is heuristic — best effort
    const page = session.page as {
      fill: (sel: string, val: string) => Promise<void>;
      click: (sel: string) => Promise<void>;
      waitForTimeout: (ms: number) => Promise<void>;
    };

    if (profile.bio) {
      try { await page.fill('textarea[name="bio"], textarea[name="about"], #bio', profile.bio); } catch { /* not found */ }
    }
    if (profile.signature) {
      try { await page.fill('textarea[name="signature"], #signature', profile.signature); } catch { /* not found */ }
    }
    try { await page.click('button[type="submit"], input[type="submit"]'); } catch { /* not found */ }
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
