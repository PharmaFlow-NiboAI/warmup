import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { ApiError, readBody, route } from "@/lib/api";
import { burnPasswordCheck, verifyPassword } from "@/lib/password";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";
import { loginSchema } from "@/lib/validation";
import { isRateLimited, recordFailedAttempt, resetAttempts } from "@/lib/login-attempts";

export const POST = route(async (req) => {
  // Rate limiting: check if this IP has too many failed attempts
  if (isRateLimited(req)) {
    throw new ApiError(429, "Too many login attempts. Please try again later.");
  }

  const { email, password } = await readBody(req, loginSchema);
  const db = await getDb();

  const rows = await db.query<{ id: string; email: string; password_hash: string }>(
    "SELECT id, email, password_hash FROM users WHERE email = $1",
    [email],
  );
  const user = rows[0];
  const ok = user ? await verifyPassword(password, user.password_hash) : (await burnPasswordCheck(password), false);
  // Same message whether the email or the password is wrong, so it doesn't reveal who has an account.
  if (!user || !ok) {
    recordFailedAttempt(req);
    throw new ApiError(401, "Incorrect email or password");
  }

  // Successful login - reset attempts for this IP
  resetAttempts(req);

  const { token, expiresAt } = await createSession(db, user.id);
  const res = NextResponse.json({ user: { id: user.id, email: user.email } });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
  return res;
});
