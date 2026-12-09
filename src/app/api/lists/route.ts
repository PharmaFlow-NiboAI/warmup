import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { ApiError, requireUser, route } from "@/lib/api";
import { getListsForUser } from "@/lib/data/lists";

/** The signed-in user's lists, each with its open and total item counts. */
export const GET = route(async (req) => {
  const user = await requireUser(req);
  const lists = await getListsForUser(await getDb(), user.id);
  return NextResponse.json({ lists });
});

/** TODO(lists): create a list. Body { name }. Validate with listNameSchema, return 201 { list }. */
export const POST = route(async (req) => {
  await requireUser(req);
  throw new ApiError(501, "Creating lists isn't built yet");
});
