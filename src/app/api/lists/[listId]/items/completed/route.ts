import { getDb } from "@/db";
import { notFound, requireUser, route } from "@/lib/api";
import { clearCompletedItems } from "@/lib/data/items";

type Ctx = { params: Promise<{ listId: string }> };

export const DELETE = route<Ctx>(async (req, { params }) => {
  const user = await requireUser(req);
  const { listId } = await params;
  const cleared = await clearCompletedItems(await getDb(), user.id, listId);

  if (!cleared) throw notFound();

  return new Response(null, { status: 204 });
});
