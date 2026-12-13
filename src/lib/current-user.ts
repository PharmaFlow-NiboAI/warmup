import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { SESSION_COOKIE, validateSessionToken } from "./session";

/** For pages (server components). API routes use requireUser() from ./api instead. */
export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return validateSessionToken(await getDb(), token);
});

/** Use at the top of every page that shows list data. */
export async function requirePageUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Only allow redirects back to our own pages after login, never to another site. */
export function safeNext(next: string | undefined) {
  if (!next) return "/lists";
  try {
    // Parse it the way a browser would (browsers ignore tabs and newlines, so "/\t/evil.com" means "//evil.com"),
    // then keep it only if it still points at this site.
    const url = new URL(next, "https://this-site.invalid");
    return url.origin === "https://this-site.invalid" ? url.pathname + url.search + url.hash : "/lists";
  } catch {
    return "/lists";
  }
}
