import { McpServer } from "@modelcontextprotocol/server";
import type { ApiKeyContext } from "../../middleware/api-key.js";
import { logger } from "../../logger.js";
import { z } from "zod";

export function registerPingTool(server: McpServer, ctx: ApiKeyContext) {
  server.registerTool(
    "ping",
    {
      description: "Returns the campaignId from the current API key context",
      inputSchema: z.object({}),
    },
    async () => {
      logger.info({ campaignId: ctx.campaignId }, "ping called");
      return { content: [{ type: "text", text: ctx.campaignId }] };
    }
  );
}
