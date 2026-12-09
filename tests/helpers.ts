import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { POST as signup } from "@/app/api/auth/signup/route";

const BASE = "http://localhost:3000";

/** Builds a request the way a browser on our own site would send it. */
export function request(
  path: string,
  { method = "GET", body, cookie, origin = BASE }: { method?: string; body?: unknown; cookie?: string; origin?: string | null } = {},
) {
  const headers: Record<string, string> = { host: "localhost:3000" };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (cookie) headers.cookie = cookie;
  if (origin && method !== "GET") headers.origin = origin;
  return new NextRequest(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** "session=abc" from a response's Set-Cookie header, ready to send back. */
export function sessionCookie(res: Response) {
  const raw = res.headers.get("set-cookie") ?? "";
  const match = raw.match(/session=([^;]*)/);
  return match ? `session=${match[1]}` : "";
}

const noCtx = { params: Promise.resolve({}) };

/** Signs up a user through the real API and returns their id and session cookie. */
export async function signUp(email: string, password = "correct horse battery") {
  const res = await signup(request("/api/auth/signup", { method: "POST", body: { email, password } }), noCtx);
  const data = await res.json();
  return { id: data.user.id as string, cookie: sessionCookie(res) };
}

/** Inserts a list (and optional items) straight into the database, for tests that need data. */
export async function makeList(userId: string, name: string, items: { text: string; done?: boolean }[] = []) {
  const db = await getDb();
  const [list] = await db.query<{ id: string }>("INSERT INTO lists (user_id, name) VALUES ($1, $2) RETURNING id", [
    userId,
    name,
  ]);
  for (const item of items) {
    await db.query("INSERT INTO items (list_id, text, done) VALUES ($1, $2, $3)", [list.id, item.text, item.done ?? false]);
  }
  return list.id;
}

export const ctx = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) });
