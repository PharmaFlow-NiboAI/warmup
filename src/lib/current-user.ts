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
  const base = "https://this-site.invalid";
  try {
    // Parse it the way a browser would (browsers ignore tabs and newlines, so "/\t/evil.com" means "//evil.com").
    const url = new URL(next, base);
    const path = url.pathname + url.search + url.hash;
    // Check the string we'll actually return too: "/.//evil.com" parses as this site but rebuilds as "//evil.com".
    const staysHere = url.origin === base && new URL(path, base).origin === base;
    const isListPage = url.pathname === "/lists" || url.pathname.startsWith("/lists/");
    return staysHere && isListPage ? path : "/lists";
  } catch {
    return "/lists";
  }
}
