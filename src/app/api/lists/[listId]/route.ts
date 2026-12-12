import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { ApiError, readBody, requireUser, route } from "@/lib/api";
import { deleteList, renameList } from "@/lib/data/lists";
import { listNameSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ listId: string }> };

/** Rename a list. Body { name }. 404 if it isn't the user's. Return { list }. */
export const PATCH = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const { listId } = await params;
  const { name } = await readBody(req, listNameSchema);
  const list = await renameList(await getDb(), user.id, listId, name);
  if (!list) throw new ApiError(404, "Not found");
  return NextResponse.json({ list });
});

/** Delete a list and its items (the database cascades). 404 if not the user's. Return 204. */
export const DELETE = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const { listId } = await params;
  const deleted = await deleteList(await getDb(), user.id, listId);
  if (!deleted) throw new ApiError(404, "Not found");
  return new NextResponse(null, { status: 204 });
});
