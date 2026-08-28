import { Hono } from "hono";
import { apiKeyMiddleware } from "./middleware/api-key.js";

export const app = new Hono();

app.get("/health", (c) => c.json({ status: "ok" }));

app.get("/me", apiKeyMiddleware, (c) => {
  const { campaignId } = c.get("apiKeyCtx");
  return c.json({ campaignId });
});
