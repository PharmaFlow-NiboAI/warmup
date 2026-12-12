import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { readBody, requireUser, route } from "@/lib/api";
import { createList, getListsForUser } from "@/lib/data/lists";
import { listNameSchema } from "@/lib/validation";

/** The signed-in user's lists, each with its open and total item counts. */
export const GET = route(async (req) => {
  const user = await requireUser(req);
  const lists = await getListsForUser(await getDb(), user.id);
  return NextResponse.json({ lists });
});

/** Create a new list. Body { name }. Validate with listNameSchema, return 201 { list }. */
export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { name } = await readBody(req, listNameSchema);
  const list = await createList(await getDb(), user.id, name);
  return NextResponse.json({ list }, { status: 201 });
});
