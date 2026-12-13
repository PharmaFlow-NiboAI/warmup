import { createHash, randomBytes } from "node:crypto";
import type { Db } from "@/db";

export { SESSION_COOKIE } from "./cookie-name";
export const SESSION_DAYS = 30;

export type SessionUser = { id: string; email: string };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Creates a session and returns the token to put in the cookie. Only its hash is stored. */
export async function createSession(db: Db, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  // Tidy up: expired sessions are otherwise only removed when someone tries to use them.
  await db.query("DELETE FROM sessions WHERE expires_at < now()");
  await db.query("INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, $3)", [
    hashToken(token),
    userId,
    expiresAt,
  ]);
  return { token, expiresAt };
}

/** Returns the logged-in user for a cookie token, or null if it's missing, unknown or expired. */
export async function validateSessionToken(db: Db, token: string | undefined): Promise<SessionUser | null> {
  if (!token || token.length > 100) return null;
  const rows = await db.query<{ id: string; email: string; expires_at: Date }>(
    `SELECT u.id, u.email, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = $1`,
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await invalidateSession(db, token);
    return null;
  }
  return { id: row.id, email: row.email };
}

export async function invalidateSession(db: Db, token: string) {
  await db.query("DELETE FROM sessions WHERE id = $1", [hashToken(token)]);
}

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true, // page JavaScript can't read it
    secure: process.env.NODE_ENV === "production", // HTTPS only once deployed
    sameSite: "lax" as const, // not sent on cross-site form posts
    path: "/",
    expires,
  };
}
