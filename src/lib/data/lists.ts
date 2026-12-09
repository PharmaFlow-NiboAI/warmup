import type { Db } from "@/db";
import { isUuid } from "@/lib/validation";

/**
 * THE RULE for every query in this folder: it must include the user's id, e.g. `AND user_id = $2`.
 * If a row isn't theirs, act as if it doesn't exist (the route returns 404, not 403),
 * so nobody can find out which ids belong to other people.
 */

export type ListSummary = {
  id: string;
  name: string;
  openCount: number;
  totalCount: number;
  createdAt: string;
};

export async function getListsForUser(db: Db, userId: string): Promise<ListSummary[]> {
  const rows = await db.query<{
    id: string;
    name: string;
    open_count: number;
    total_count: number;
    created_at: Date;
  }>(
    `SELECT l.id, l.name, l.created_at,
            count(i.id) FILTER (WHERE NOT i.done)::int AS open_count,
            count(i.id)::int AS total_count
       FROM lists l
       LEFT JOIN items i ON i.list_id = l.id
      WHERE l.user_id = $1
      GROUP BY l.id
      ORDER BY l.created_at, l.id`,
    [userId],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    openCount: r.open_count,
    totalCount: r.total_count,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

/** The list if this user owns it, otherwise null. Use it before touching a list or its items. */
export async function getOwnedList(db: Db, userId: string, listId: string) {
  if (!isUuid(listId)) return null;
  const rows = await db.query<{ id: string; name: string }>(
    "SELECT id, name FROM lists WHERE id = $1 AND user_id = $2",
    [listId, userId],
  );
  return rows[0] ?? null;
}

// TODO(lists): createList(db, userId, name), renameList(db, userId, listId, name),
// deleteList(db, userId, listId). Rename and delete must use `WHERE id = $1 AND user_id = $2`
// and return null/false when no row matched, so the route can answer 404.
