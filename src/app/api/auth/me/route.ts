import { NextResponse } from "next/server";
import { requireUser, route } from "@/lib/api";

export const GET = route(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json({ user });
});
