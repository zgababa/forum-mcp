import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { isSignedIn } from "../lib/session";
import { Button } from "@/components/ui/button";

export default async function LandingPage() {
  if (await isSignedIn(await headers())) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-4xl font-bold tracking-tight">forum-mcp</h1>
      <p className="text-muted-foreground">Sign in or sign up to continue.</p>
      <div className="flex gap-3">
        <Button asChild variant="outline">
          <Link href="/sign-in">Sign in</Link>
        </Button>
        <Button asChild>
          <Link href="/sign-up">Sign up</Link>
        </Button>
      </div>
    </main>
  );
}
