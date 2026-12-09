import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { ApiError, readBody, route } from "@/lib/api";
import { hashPassword } from "@/lib/password";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";
import { signupSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const { email, password } = await readBody(req, signupSchema);
  const db = await getDb();

  const passwordHash = await hashPassword(password);
  // ON CONFLICT avoids a race where two sign-ups with the same email arrive together.
  const rows = await db.query<{ id: string; email: string }>(
    `INSERT INTO users (email, password_hash) VALUES ($1, $2)
     ON CONFLICT (email) DO NOTHING
     RETURNING id, email`,
    [email, passwordHash],
  );
  const user = rows[0];
  if (!user) {
    throw new ApiError(409, "An account with this email already exists. Try logging in instead.", {
      email: "An account with this email already exists",
    });
  }

  const { token, expiresAt } = await createSession(db, user.id);
  const res = NextResponse.json({ user }, { status: 201 });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
  return res;
});
