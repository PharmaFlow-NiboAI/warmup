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

/** Creates a new list for the given user. */
export async function createList(db: Db, userId: string, name: string): Promise<ListSummary> {
  const rows = await db.query<{
    id: string;
    name: string;
    created_at: Date;
  }>(
    `INSERT INTO lists (user_id, name) VALUES ($1, $2)
     RETURNING id, name, created_at`,
    [userId, name],
  );
  const row = rows[0];
  return {
    id: row.id,
    name: row.name,
    openCount: 0,
    totalCount: 0,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/**
 * Renames a list owned by the given user.
 * Returns the updated list, or null if no such list belongs to the user.
 */
export async function renameList(
  db: Db,
  userId: string,
  listId: string,
  name: string,
): Promise<ListSummary | null> {
  if (!isUuid(listId)) return null;
  const rows = await db.query<{
    id: string;
    name: string;
    created_at: Date;
    open_count: number;
    total_count: number;
  }>(
    `UPDATE lists SET name = $1, updated_at = now()
     WHERE id = $2 AND user_id = $3
     RETURNING id, name, created_at,
       (SELECT count(*)::int FROM items WHERE items.list_id = lists.id AND NOT items.done) AS open_count,
       (SELECT count(*)::int FROM items WHERE items.list_id = lists.id) AS total_count`,
    [name, listId, userId],
  );
  if (!rows[0]) return null;
  const row = rows[0];
  return {
    id: row.id,
    name: row.name,
    openCount: row.open_count,
    totalCount: row.total_count,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/**
 * Deletes a list owned by the given user (cascades to items via FK).
 * Returns true if a row was deleted, false if no such list belongs to the user.
 */
export async function deleteList(db: Db, userId: string, listId: string): Promise<boolean> {
  if (!isUuid(listId)) return false;
  const rows = await db.query<{ id: string }>(
    "DELETE FROM lists WHERE id = $1 AND user_id = $2 RETURNING id",
    [listId, userId],
  );
  return rows.length > 0;
}
