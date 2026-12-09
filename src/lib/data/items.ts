/**
 * TODO(items): getItems, addItem, updateItem (text and/or done), deleteItem.
 *
 * Items have no user_id column, so ownership is checked through their list. For example:
 *
 *   UPDATE items i
 *      SET done = $3, updated_at = now()
 *     FROM lists l
 *    WHERE i.id = $1 AND i.list_id = l.id AND l.user_id = $2
 *   RETURNING i.id, i.text, i.done
 *
 * For adding or listing items, call getOwnedList() from ./lists first and 404 if it's null.
 * Return open items first, then done items, so done ones sit at the bottom.
 */
export {};
