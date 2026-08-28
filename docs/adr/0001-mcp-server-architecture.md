# MCP server architecture

We chose to build forum-mcp as an MCP server (not a standalone service) following the seo-mcp/demo-video-mcp pattern. The AI agent orchestrates campaigns via MCP tools; the server handles account management, browser automation, thread analysis, and posting. This keeps the architecture simple and leverages the existing MegaClaw infrastructure.
