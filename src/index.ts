import "dotenv/config";
import { serve } from "@hono/node-server";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { cors } from "hono/cors";
import { app } from "./server.js";
import { apiKeyMiddleware } from "./middleware/api-key.js";
import type { ApiKeyContext } from "./middleware/api-key.js";
import { registerPingTool } from "./mcp/tools/ping.js";
import { registerCampaignTools } from "./mcp/tools/campaigns.js";
import { registerForumTargetTools } from "./mcp/tools/forum-targets.js";
import { registerAccountTools } from "./mcp/tools/accounts.js";
import { registerAnalysisTools } from "./mcp/tools/analysis.js";
import { registerReplyTools } from "./mcp/tools/replies.js";
import { registerProfileTools } from "./mcp/tools/profiles.js";
import { env } from "./config.js";
import { logger } from "./logger.js";
import { startScheduler } from "./scheduler/scheduler.js";

function buildMcpServer(ctx: ApiKeyContext) {
  const server = new McpServer(
    { name: "forum-mcp", version: "1.0.0" },
    { capabilities: { tools: {} } },
  );
  registerPingTool(server, ctx);
  registerCampaignTools(server, ctx);
  registerForumTargetTools(server, ctx);
  registerAccountTools(server, ctx);
  registerAnalysisTools(server, ctx);
  registerReplyTools(server, ctx);
  registerProfileTools(server, ctx);
  return server;
}

const mcpCors = cors({
  origin: "*",
  allowMethods: ["POST", "OPTIONS"],
  allowHeaders: ["Authorization", "Content-Type", "MCP-Protocol-Version", "Mcp-Method", "Mcp-Name"],
  maxAge: 86400,
});
app.use("/mcp", mcpCors);
app.use("/mcp/*", mcpCors);

app.all("/mcp", apiKeyMiddleware, async (c) => {
  const apiKeyCtx = c.get("apiKeyCtx");

  const handler = createMcpHandler(
    () => buildMcpServer(apiKeyCtx),
    { legacy: "stateless" }
  );

  return handler.fetch(c.req.raw, {
    authInfo: {
      token: "",
      clientId: apiKeyCtx.campaignId,
      scopes: [],
      extra: { apiKeyCtx },
    },
  });
});

serve({ fetch: app.fetch, port: env.port }, () => {
  logger.info({ port: env.port }, "MCP server started");
  startScheduler();
});
