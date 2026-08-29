import {
  pgTable,
  text,
  uuid,
  timestamp,
  jsonb,
  integer,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const session = pgTable("session", {
  id: uuid("id").defaultRandom().primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const account = pgTable("account", {
  id: uuid("id").defaultRandom().primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  issuer: text("issuer"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const verification = pgTable("verification", {
  id: uuid("id").defaultRandom().primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const campaigns = pgTable("campaigns", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  targetUrl: text("target_url").notNull(),
  serviceName: text("service_name").notNull(),
  serviceDescription: text("service_description").notNull().default(""),
  keyBenefits: jsonb("key_benefits").$type<string[]>().notNull().default([]),
  tone: text("tone").notNull().default("subtle"),
  avoidTopics: jsonb("avoid_topics").$type<string[]>().notNull().default([]),
  exampleReplies: jsonb("example_replies").$type<string[]>().notNull().default([]),
  requiresApproval: boolean("requires_approval").notNull().default(false),
  status: text("status").notNull().default("draft"),
  standingTenureDays: integer("standing_tenure_days").notNull().default(14),
  standingVolumeThreshold: integer("standing_volume_threshold").notNull().default(10),
  linkDropCooldownDays: integer("link_drop_cooldown_days").notNull().default(7),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const forumTargets = pgTable("forum_targets", {
  id: uuid("id").defaultRandom().primaryKey(),
  campaignId: uuid("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
  forumUrl: text("forum_url").notNull(),
  platformType: text("platform_type"),
  language: text("language"),
  status: text("status").notNull().default("pending"),
  detectionResult: jsonb("detection_result"),
  formSelectors: jsonb("form_selectors"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  campaignIdx: index("forum_targets_campaign_idx").on(t.campaignId),
}));

export const accounts = pgTable("accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  forumTargetId: uuid("forum_target_id").notNull().references(() => forumTargets.id, { onDelete: "cascade" }),
  username: text("username").notNull(),
  password: text("password").notNull(),
  email: text("email"),
  persona: jsonb("persona").notNull().default({}),
  status: text("status").notNull().default("active"),
  sessionCookies: jsonb("session_cookies"),
  sessionExpiresAt: timestamp("session_expires_at", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  lastPostAt: timestamp("last_post_at", { withTimezone: true }),
  postsMade: integer("posts_made").notNull().default(0),
  postsDeleted: integer("posts_deleted").notNull().default(0),
  warningsReceived: integer("warnings_received").notNull().default(0),
  restrictions: jsonb("restrictions").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  forumTargetIdx: index("accounts_forum_target_idx").on(t.forumTargetId),
}));

export const forumThreads = pgTable("forum_threads", {
  id: uuid("id").defaultRandom().primaryKey(),
  forumTargetId: uuid("forum_target_id").notNull().references(() => forumTargets.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  title: text("title").notNull().default(""),
  topic: text("topic").notNull().default(""),
  language: text("language"),
  sentiment: text("sentiment"),
  participants: jsonb("participants").$type<Array<{
    username: string;
    role?: string;
    postCount?: number;
    sentiment?: string;
    influence?: string;
  }>>().notNull().default([]),
  moderationLevel: text("moderation_level"),
  moderationRules: jsonb("moderation_rules").$type<string[]>().notNull().default([]),
  linkTolerance: text("link_tolerance"),
  analyzedAt: timestamp("analyzed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  forumTargetUrlIdx: uniqueIndex("forum_threads_target_url_idx").on(t.forumTargetId, t.url),
}));

export const forumPosts = pgTable("forum_posts", {
  id: uuid("id").defaultRandom().primaryKey(),
  accountId: uuid("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  threadId: uuid("thread_id").notNull().references(() => forumThreads.id, { onDelete: "cascade" }),
  content: text("content").notNull().default(""),
  linkStrategy: text("link_strategy").notNull().default("contextual"),
  isLinkDrop: boolean("is_link_drop").notNull().default(false),
  status: text("status").notNull().default("draft"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  postedAt: timestamp("posted_at", { withTimezone: true }),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  accountIdx: index("forum_posts_account_idx").on(t.accountId),
  threadIdx: index("forum_posts_thread_idx").on(t.threadId),
  statusScheduledIdx: index("forum_posts_status_scheduled_idx").on(t.status, t.scheduledAt),
}));

export const apiKeys = pgTable("api_keys", {
  id: uuid("id").defaultRandom().primaryKey(),
  campaignId: uuid("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
  keyHash: text("key_hash").notNull().unique(),
  rawKey: text("raw_key"),
  status: text("status").notNull().default("active"),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  keyHashIdx: uniqueIndex("api_keys_key_hash_idx").on(t.keyHash),
}));
