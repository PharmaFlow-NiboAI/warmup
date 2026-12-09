import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { route } from "@/lib/api";
import { invalidateSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export const POST = route(async (req) => {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) await invalidateSession(await getDb(), token);
  const res = new NextResponse(null, { status: 204 });
  res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(new Date(0)));
  return res;
});
