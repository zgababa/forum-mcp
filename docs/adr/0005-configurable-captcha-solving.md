# Configurable captcha solving

Captcha solving uses a configurable provider (2Captcha, Anti-Captcha, CapSolver) via env vars. The MCP has a CaptchaSolver interface with implementations for each provider. Default is 2Captcha. This avoids coupling to a single provider and lets users choose based on cost, speed, and success rate for their target forums.
