import { createHash, randomBytes } from "node:crypto";

const API_KEY_PREFIX = "fmp_";

export function hashApiKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex");
}

export function generateApiKey(): { raw: string; hash: string } {
  const raw = `${API_KEY_PREFIX}${randomBytes(32).toString("hex")}`;
  return { raw, hash: hashApiKey(raw) };
}
