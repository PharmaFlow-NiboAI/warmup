import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { notFound, readBody, requireUser, route } from "@/lib/api";
import { deleteItem, updateItem } from "@/lib/data/items";
import { itemUpdateSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ itemId: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const { itemId } = await params;
  const changes = await readBody(req, itemUpdateSchema);
  const item = await updateItem(await getDb(), user.id, itemId, changes);

  if (item === null) throw notFound();

  return NextResponse.json({ item });
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const { itemId } = await params;
  const deleted = await deleteItem(await getDb(), user.id, itemId);

  if (!deleted) throw notFound();

  return new Response(null, { status: 204 });
});
