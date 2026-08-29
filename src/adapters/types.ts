import { z } from "zod";

export const accountCredentialsSchema = z.object({
  username: z.string(),
  password: z.string(),
  email: z.string().optional(),
}).strict();

export type AccountCredentials = z.infer<typeof accountCredentialsSchema>;

export type LoginResult = {
  success: boolean;
  cookies?: unknown[];
  localStorage?: Record<string, string>;
  error?: string;
};

export type ThreadData = {
  url: string;
  title: string;
  posts: Array<{
    author: string;
    content: string;
    timestamp?: string;
    postNumber: number;
  }>;
  metadata: Record<string, unknown>;
};

export type PostResult = {
  success: boolean;
  postUrl?: string;
  error?: string;
};

export type ProfileData = {
  bio?: string;
  signature?: string;
  website?: string;
  location?: string;
  [key: string]: string | undefined;
};

export type AccountStatus = {
  active: boolean;
  restricted: boolean;
  banned: boolean;
  warnings: string[];
  restrictions: string[];
};

export interface ForumAdapter {
  platform: "discourse" | "generic";
  login(session: BrowserSession, credentials: AccountCredentials): Promise<LoginResult>;
  readThread(session: BrowserSession, url: string): Promise<ThreadData>;
  postReply(session: BrowserSession, threadUrl: string, content: string): Promise<PostResult>;
  updateProfile(session: BrowserSession, profile: ProfileData): Promise<void>;
  checkAccountStatus(session: BrowserSession): Promise<AccountStatus>;
}

export interface BrowserSession {
  page: unknown;
  cookies: unknown[];
  localStorage: Record<string, string>;
  close(): Promise<void>;
}
