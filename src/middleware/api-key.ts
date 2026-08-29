import { createMiddleware } from "hono/factory";
import { eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { apiKeys } from "../db/schema.js";
import { hashApiKey, generateApiKey } from "../lib/api-key-crypto.js";

export { hashApiKey, generateApiKey };

export type ApiKeyContext = { campaignId: string };

declare module "hono" {
  interface ContextVariableMap {
    apiKeyCtx: ApiKeyContext;
  }
}

export const apiKeyMiddleware = createMiddleware(async (c, next) => {
  const auth = c.req.header("Authorization");
  if (!auth?.startsWith("Bearer ")) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const rawKey = auth.slice(7);
  const keyHash = hashApiKey(rawKey);

  const [row] = await db
    .select({ campaignId: apiKeys.campaignId, status: apiKeys.status })
    .from(apiKeys)
    .where(eq(apiKeys.keyHash, keyHash))
    .limit(1);

  if (!row || row.status !== "active") {
    return c.json({ error: "Unauthorized" }, 401);
  }

  c.set("apiKeyCtx", { campaignId: row.campaignId });

  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.keyHash, keyHash));

  await next();
});
