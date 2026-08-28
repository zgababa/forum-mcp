import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSignedIn } from "../../lib/session";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  if (!(await isSignedIn(await headers()))) {
    redirect("/");
  }

  return <>{children}</>;
}
