import type { Db } from "@/db";
import { getOwnedList } from "./lists";
import { isUuid } from "@/lib/validation";

type Item = {
  id: string;
  text: string;
  done: boolean;
};

export async function getItems(
  db: Db,
  userId: string,
  listId: string,
): Promise<Item[] | null> {
  const list = await getOwnedList(db, userId, listId);
  if (!list) return null;

  return db.query<Item>(
    `SELECT i.id, i.text, i.done
       FROM items i
       JOIN lists l ON l.id = i.list_id
      WHERE l.id = $1 AND l.user_id = $2
      ORDER BY i.done, i.created_at, i.id`,
    [listId, userId],
  );
}

export async function addItem(
  db: Db,
  userId: string,
  listId: string,
  text: string,
): Promise<Item | null> {
  const list = await getOwnedList(db, userId, listId);
  if (!list) return null;

  const [item] = await db.query<Item>(
    `INSERT INTO items (list_id, text)
     SELECT id, $3
       FROM lists
      WHERE id = $1 AND user_id = $2
     RETURNING id, text, done`,
    [listId, userId, text],
  );

  return item ?? null;
}

export async function updateItem(
  db: Db,
  userId: string,
  itemId: string,
  changes: Partial<Pick<Item, "text" | "done">>,
): Promise<Item | null> {
  if (!isUuid(itemId)) return null;

  const [item] = await db.query<Item>(
    `UPDATE items i
        SET text = COALESCE($3, i.text),
            done = COALESCE($4, i.done),
            updated_at = now()
       FROM lists l
      WHERE i.id = $1 AND i.list_id = l.id AND l.user_id = $2
      RETURNING i.id, i.text, i.done`,
    [itemId, userId, changes.text ?? null, changes.done ?? null],
  );

  return item ?? null;
}

export async function deleteItem(
  db: Db,
  userId: string,
  itemId: string,
): Promise<boolean> {
  if (!isUuid(itemId)) return false;

  const deleted = await db.query<{ id: string }>(
    `DELETE FROM items AS i
          USING lists AS l
          WHERE i.id = $1 AND i.list_id = l.id AND l.user_id = $2
      RETURNING i.id`,
    [itemId, userId],
  );

  return deleted.length > 0;
}

export async function clearCompletedItems(
  db: Db,
  userId: string,
  listId: string,
): Promise<boolean> {
  const list = await getOwnedList(db, userId, listId);
  if (!list) return false;

  await db.query(
    `DELETE FROM items AS i
          USING lists AS l
          WHERE i.list_id = l.id
            AND l.id = $1
            AND l.user_id = $2
            AND i.done = true`,
    [listId, userId],
  );

  return true;
}
