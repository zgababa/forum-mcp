import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "./auth";

export class UnauthorizedError extends Error {
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}

export type SessionUser = { id: string; email: string };

const getSession = cache((headers: Headers) => auth.api.getSession({ headers }));

export async function requireSession(headers: Headers): Promise<{ user: SessionUser }> {
  const session = await getSession(headers);
  if (!session) {
    throw new UnauthorizedError();
  }
  return { user: { id: session.user.id, email: session.user.email } };
}

export async function resolveSession(requestHeaders?: Headers): Promise<{ user: SessionUser }> {
  return requireSession(requestHeaders ?? (await headers()));
}

export async function isSignedIn(headers: Headers): Promise<boolean> {
  return (await getSession(headers)) !== null;
}
