import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().default(4001),
  LOG_LEVEL: z.string().default("info"),
  DEEPINFRA_API_KEY: z.string().default(""),
  DEEPINFRA_BASE_URL: z.string().default("https://api.deepinfra.com/v1/openai"),
  DEEPINFRA_MODEL_ANALYSIS: z.string().default("deepseek-ai/DeepSeek-V3.2"),
  DEEPINFRA_MODEL_WRITER: z.string().default("moonshotai/Kimi-K2.5"),
  CAPTCHA_PROVIDER: z.enum(["2captcha", "anticaptcha", "capsolver"]).default("2captcha"),
  CAPTCHA_API_KEY: z.string().default(""),
  OPENCLAW_CDP_URL: z.string().default("http://localhost:9222"),
  BETTER_AUTH_URL: z.string().default("http://localhost:4310"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
  throw new Error(`Invalid environment variables: ${issues}`);
}

const e = parsed.data;

export const env = {
  databaseUrl: e.DATABASE_URL,
  port: e.PORT,
  logLevel: e.LOG_LEVEL,
  deepinfraApiKey: e.DEEPINFRA_API_KEY,
  deepinfraBaseUrl: e.DEEPINFRA_BASE_URL,
  deepinfraModelAnalysis: e.DEEPINFRA_MODEL_ANALYSIS,
  deepinfraModelWriter: e.DEEPINFRA_MODEL_WRITER,
  captchaProvider: e.CAPTCHA_PROVIDER,
  captchaApiKey: e.CAPTCHA_API_KEY,
  openclawCdpUrl: e.OPENCLAW_CDP_URL,
  dashboardBaseUrl: e.BETTER_AUTH_URL,
};
