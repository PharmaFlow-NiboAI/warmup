import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { notFound, readBody, requireUser, route } from "@/lib/api";
import { addItem, getItems } from "@/lib/data/items";
import { itemTextSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ listId: string }> };

export const GET = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const { listId } = await params;
  const items = await getItems(await getDb(), user.id, listId);

  if (items === null) throw notFound();

  return NextResponse.json({ items });
});

export const POST = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const { listId } = await params;
  const { text } = await readBody(req, itemTextSchema);
  const item = await addItem(await getDb(), user.id, listId, text);

  if (item === null) throw notFound();

  return NextResponse.json({ item }, { status: 201 });
});
