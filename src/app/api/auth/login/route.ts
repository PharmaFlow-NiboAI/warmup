import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { ApiError, readBody, route } from "@/lib/api";
import { burnPasswordCheck, verifyPassword } from "@/lib/password";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";
import { loginSchema } from "@/lib/validation";
import { recordFailedAttempt, resetAttempts, retryAfterSeconds } from "@/lib/login-attempts";

export const POST = route(async (req) => {
  const { email, password } = await readBody(req, loginSchema);

  // Rate limit per (IP, email) pair. Vercel sets the client IP header itself, so it can't be spoofed there.
  const retryAfter = retryAfterSeconds(req, email);
  if (retryAfter > 0) {
    return NextResponse.json(
      { error: { message: "Too many login attempts. Please try again later." } },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  const db = await getDb();

  const rows = await db.query<{ id: string; email: string; password_hash: string }>(
    "SELECT id, email, password_hash FROM users WHERE email = $1",
    [email],
  );
  const user = rows[0];
  const ok = user ? await verifyPassword(password, user.password_hash) : (await burnPasswordCheck(password), false);
  // Same message whether the email or the password is wrong, so it doesn't reveal who has an account.
  if (!user || !ok) {
    recordFailedAttempt(req, email);
    throw new ApiError(401, "Incorrect email or password");
  }

  // Successful login - clear this pair only, so other emails from this IP keep their count
  resetAttempts(req, email);

  const { token, expiresAt } = await createSession(db, user.id);
  const res = NextResponse.json({ user: { id: user.id, email: user.email } });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
  return res;
});
