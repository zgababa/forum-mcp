import { ZodError } from "zod";

export type McpErrorCategory =
  | "not_found"
  | "conflict"
  | "external_api"
  | "validation"
  | "database"
  | "gate_blocked"
  | "unknown";

export class McpToolError extends Error {
  constructor(
    message: string,
    public readonly category: McpErrorCategory,
    public readonly isRetryable: boolean,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "McpToolError";
  }
}

export class ExternalApiError extends McpToolError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, "external_api", true, details);
    this.name = "ExternalApiError";
  }
}

const RETRYABLE_DB_CODE = /^(08|53|57)/;
const DB_MESSAGE = /\b(postgres|neon|econnrefused|connection refused|connection terminated|db error)\b/i;
const EXTERNAL_MESSAGE =
  /\b(deepinfra|llm request failed|fetch failed|econnreset|etimedout|socket hang up|enotfound|429|5\d\d)\b/i;

export function categorizeFailure(
  message: string,
  code?: string,
): { category: McpErrorCategory; isRetryable: boolean } {
  if ((code && RETRYABLE_DB_CODE.test(code)) || DB_MESSAGE.test(message)) {
    return { category: "database", isRetryable: true };
  }
  if (EXTERNAL_MESSAGE.test(message)) {
    return { category: "external_api", isRetryable: true };
  }
  return { category: "unknown", isRetryable: false };
}

export function classifyError(err: unknown): {
  category: McpErrorCategory;
  isRetryable: boolean;
  publicMessage: string;
} {
  if (err instanceof McpToolError) {
    return { category: err.category, isRetryable: err.isRetryable, publicMessage: err.message };
  }
  if (err instanceof ZodError) {
    return { category: "validation", isRetryable: false, publicMessage: "Stored data failed schema validation" };
  }

  const rawMessage = err instanceof Error ? err.message : String(err);
  const code =
    err && typeof err === "object" && "code" in err ? String((err as { code: unknown }).code) : undefined;
  const { category, isRetryable } = categorizeFailure(rawMessage, code);

  const publicMessage =
    category === "external_api"
      ? rawMessage
      : category === "database"
        ? "A database error occurred"
        : "An unexpected error occurred";

  return { category, isRetryable, publicMessage };
}
