import { describe, expect, it } from "vitest";
import { GET as getLists, POST as createList } from "@/app/api/lists/route";
import { PATCH as renameList, DELETE as deleteList } from "@/app/api/lists/[listId]/route";
import { ctx, makeList, request, signUp } from "./helpers";
import { GET as getItems, POST as postItem } from "@/app/api/lists/[listId]/items/route";
import { DELETE as deleteItem, PATCH as patchItem } from "@/app/api/items/[itemId]/route";
import { DELETE as clearCompleted } from "@/app/api/lists/[listId]/items/completed/route";

const none = ctx({});

// The most important tests in the repo: one user must never see or change another user's data.

describe("lists API", () => {
  it("needs a login", async () => {
    expect((await getLists(request("/api/lists"), none)).status).toBe(401);
  });

  it("returns only the caller's lists, with open counts", async () => {
    const ama = await signUp("ama@example.com");
    const kofi = await signUp("kofi@example.com");
    await makeList(ama.id, "Groceries", [{ text: "Rice" }, { text: "Eggs", done: true }, { text: "Milk" }]);
    await makeList(kofi.id, "Kofi's secret list");

    const res = await getLists(request("/api/lists", { cookie: ama.cookie }), none);
    const { lists } = await res.json();
    expect(lists).toHaveLength(1);
    expect(lists[0]).toMatchObject({ name: "Groceries", openCount: 2, totalCount: 3 });
  });

  it("POST /api/lists creates a list owned by the caller", async () => {
    const ama = await signUp("ama@example.com");
    const res = await createList(request("/api/lists", { method: "POST", body: { name: "New List" }, cookie: ama.cookie }), none);
    expect(res.status).toBe(201);
    const { list } = await res.json();
    expect(list).toMatchObject({ name: "New List", openCount: 0, totalCount: 0 });
    expect(list.id).toBeDefined();
  });

  it("POST /api/lists rejects empty list name with 400", async () => {
    const ama = await signUp("ama@example.com");
    const res = await createList(request("/api/lists", { method: "POST", body: { name: "" }, cookie: ama.cookie }), none);
    expect(res.status).toBe(400);
    const { error } = await res.json();
    expect(error.fields.name).toBe("Enter a list name");
  });

  it("PATCH /api/lists/:id returns the list's real open and total counts", async () => {
    const ama = await signUp("ama@example.com");
    const listId = await makeList(ama.id, "Groceries", [{ text: "Rice" }, { text: "Eggs", done: true }, { text: "Milk" }]);

    const res = await renameList(
      request(`/api/lists/${listId}`, { method: "PATCH", body: { name: "Shopping" }, cookie: ama.cookie }),
      ctx({ listId }),
    );
    expect(res.status).toBe(200);
    const { list } = await res.json();
    expect(list).toMatchObject({ id: listId, name: "Shopping", openCount: 2, totalCount: 3 });
  });

  it("PATCH /api/lists/:id on another user's list returns 404 and changes nothing", async () => {
    const ama = await signUp("ama@example.com");
    const kofi = await signUp("kofi@example.com");
    const listId = await makeList(kofi.id, "Kofi's list");

    const res = await renameList(
      request(`/api/lists/${listId}`, { method: "PATCH", body: { name: "Hacked" }, cookie: ama.cookie }),
      ctx({ listId }),
    );
    expect(res.status).toBe(404);

    // Verify the list name didn't change
    const db = await (await import("@/db")).getDb();
    const [row] = await db.query<{ name: string }>("SELECT name FROM lists WHERE id = $1", [listId]);
    expect(row.name).toBe("Kofi's list");
  });

  it("DELETE /api/lists/:id on another user's list returns 404 and deletes nothing", async () => {
    const ama = await signUp("ama@example.com");
    const kofi = await signUp("kofi@example.com");
    const listId = await makeList(kofi.id, "Kofi's list");

    const res = await deleteList(
      request(`/api/lists/${listId}`, { method: "DELETE", cookie: ama.cookie }),
      ctx({ listId }),
    );
    expect(res.status).toBe(404);

    // Verify the list still exists
    const db = await (await import("@/db")).getDb();
    const [row] = await db.query<{ name: string }>("SELECT name FROM lists WHERE id = $1", [listId]);
    expect(row.name).toBe("Kofi's list");
  });
});

describe("items API", () => {
  it("lets the owner edit, tick, and untick an item", async () => {
    const owner = await signUp("item-edit@example.com");
    const listId = await makeList(owner.id, "Groceries", [{ text: "Buy milk" }]);
    const listPath = `/api/lists/${listId}/items`;

    const listed = await getItems(request(listPath, { cookie: owner.cookie }), ctx({ listId }));
    const { items: [original] } = await listed.json();
    const itemId = original.id;
    const path = `/api/items/${itemId}`;

    const ticked = await patchItem(
      request(path, {
        method: "PATCH",
        cookie: owner.cookie,
        body: { text: "Buy oat milk", done: true },
      }),
      ctx({ itemId }),
    );

    expect(ticked.status).toBe(200);
    expect(await ticked.json()).toEqual({
      item: { id: itemId, text: "Buy oat milk", done: true },
    });

    const unticked = await patchItem(
      request(path, {
        method: "PATCH",
        cookie: owner.cookie,
        body: { done: false },
      }),
      ctx({ itemId }),
    );

    expect(unticked.status).toBe(200);
    expect(await unticked.json()).toEqual({
      item: { id: itemId, text: "Buy oat milk", done: false },
    });
  });

  it("returns 404 and leaves another user's item unchanged", async () => {
    const owner = await signUp("item-patch-owner@example.com");
    const otherUser = await signUp("item-patch-other@example.com");
    const listId = await makeList(owner.id, "Private list", [{ text: "Buy milk" }]);
    const listPath = `/api/lists/${listId}/items`;

    const before = await getItems(request(listPath, { cookie: owner.cookie }), ctx({ listId }));
    const { items: [original] } = await before.json();
    const itemId = original.id;

    const attempted = await patchItem(
      request(`/api/items/${itemId}`, {
        method: "PATCH",
        cookie: otherUser.cookie,
        body: { text: "Changed", done: true },
      }),
      ctx({ itemId }),
    );

    expect(attempted.status).toBe(404);

    const after = await getItems(request(listPath, { cookie: owner.cookie }), ctx({ listId }));
    expect(await after.json()).toEqual({ items: [original] });
  });

  it("returns 404 when reading another user's list items", async () => {
    const owner = await signUp("item-owner@example.com");
    const otherUser = await signUp("other-item-user@example.com");
    const listId = await makeList(owner.id, "Private list", [
      { text: "Buy milk" },
    ]);

    const response = await getItems(
      request(`/api/lists/${listId}/items`, { cookie: otherUser.cookie }),
      ctx({ listId }),
    );

    expect(response.status).toBe(404);
  });

  it("creates an item and returns it when the list is read", async () => {
    const owner = await signUp("item-create@example.com");
    const listId = await makeList(owner.id, "Groceries");
    const path = `/api/lists/${listId}/items`;

    const created = await postItem(
      request(path, {
        method: "POST",
        cookie: owner.cookie,
        body: { text: "  Buy milk  " },
      }),
      ctx({ listId }),
    );

    expect(created.status).toBe(201);
    const { item } = await created.json();
    expect(item).toMatchObject({ text: "Buy milk", done: false });

    const listed = await getItems(request(path, { cookie: owner.cookie }), ctx({ listId }));
    expect(listed.status).toBe(200);
    expect(await listed.json()).toEqual({ items: [item] });
  });

  it("returns 404 and adds nothing to another user's list", async () => {
    const owner = await signUp("item-post-owner@example.com");
    const otherUser = await signUp("item-post-other@example.com");
    const listId = await makeList(owner.id, "Private list");
    const path = `/api/lists/${listId}/items`;

    const attempted = await postItem(
      request(path, {
        method: "POST",
        cookie: otherUser.cookie,
        body: { text: "Buy milk" },
      }),
      ctx({ listId }),
    );

    expect(attempted.status).toBe(404);

    const listed = await getItems(request(path, { cookie: owner.cookie }), ctx({ listId }));
    expect(listed.status).toBe(200);
    expect(await listed.json()).toEqual({ items: [] });
  });

  it("returns 400 when item text contains only spaces", async () => {
    const owner = await signUp("item-blank@example.com");
    const listId = await makeList(owner.id, "Groceries");

    const response = await postItem(
      request(`/api/lists/${listId}/items`, {
        method: "POST",
        cookie: owner.cookie,
        body: { text: "   " },
      }),
      ctx({ listId }),
    );

    expect(response.status).toBe(400);
  });

  it("only lets the item's owner delete it", async () => {
    const owner = await signUp("item-delete-owner@example.com");
    const otherUser = await signUp("item-delete-other@example.com");
    const listId = await makeList(owner.id, "Groceries", [{ text: "Buy milk" }]);
    const listPath = `/api/lists/${listId}/items`;

    const before = await getItems(request(listPath, { cookie: owner.cookie }), ctx({ listId }));
    const { items: [original] } = await before.json();
    const itemId = original.id;
    const itemPath = `/api/items/${itemId}`;

    const rejected = await deleteItem(
      request(itemPath, { method: "DELETE", cookie: otherUser.cookie }),
      ctx({ itemId }),
    );
    expect(rejected.status).toBe(404);

    const unchanged = await getItems(request(listPath, { cookie: owner.cookie }), ctx({ listId }));
    expect(await unchanged.json()).toEqual({ items: [original] });

    const deleted = await deleteItem(
      request(itemPath, { method: "DELETE", cookie: owner.cookie }),
      ctx({ itemId }),
    );
    expect(deleted.status).toBe(204);
    expect(await deleted.text()).toBe("");

    const after = await getItems(request(listPath, { cookie: owner.cookie }), ctx({ listId }));
    expect(await after.json()).toEqual({ items: [] });
  });

  it("only clears completed items in the owner's selected list", async () => {
    const owner = await signUp("clear-owner@example.com");
    const otherUser = await signUp("clear-other@example.com");
    const listId = await makeList(owner.id, "Groceries", [
      { text: "Bought eggs", done: true },
      { text: "Buy milk" },
    ]);
    const otherListId = await makeList(owner.id, "Other list", [
      { text: "Finished task", done: true },
    ]);
    const listPath = `/api/lists/${listId}/items`;
    const clearPath = `${listPath}/completed`;

    const rejected = await clearCompleted(
      request(clearPath, { method: "DELETE", cookie: otherUser.cookie }),
      ctx({ listId }),
    );
    expect(rejected.status).toBe(404);

    const before = await getItems(request(listPath, { cookie: owner.cookie }), ctx({ listId }));
    expect(await before.json()).toMatchObject({
      items: [
        { text: "Buy milk", done: false },
        { text: "Bought eggs", done: true },
      ],
    });

    const cleared = await clearCompleted(
      request(clearPath, { method: "DELETE", cookie: owner.cookie }),
      ctx({ listId }),
    );
    expect(cleared.status).toBe(204);

    const after = await getItems(request(listPath, { cookie: owner.cookie }), ctx({ listId }));
    expect(await after.json()).toMatchObject({
      items: [{ text: "Buy milk", done: false }],
    });

    const otherList = await getItems(
      request(`/api/lists/${otherListId}/items`, { cookie: owner.cookie }),
      ctx({ listId: otherListId }),
    );
    expect(await otherList.json()).toMatchObject({
      items: [{ text: "Finished task", done: true }],
    });
  });

  it("returns open items before completed items", async () => {
    const user = await signUp("item-order@example.com");
    const listId = await makeList(user.id, "Groceries", [
      { text: "Already bought", done: true },
      { text: "Still needed", done: false },
    ]);

    const response = await getItems(
      request(`/api/lists/${listId}/items`, { cookie: user.cookie }),
      ctx({ listId }),
    );

    expect(response.status).toBe(200);
    const { items } = await response.json();
    expect(items.map((item: { done: boolean }) => item.done)).toEqual([false, true]);
  });

  it("returns 400 when an item edit has no fields", async () => {
    const user = await signUp("empty-edit@example.com");
    const listId = await makeList(user.id, "Groceries", [{ text: "Rice" }]);

    const listResponse = await getItems(
      request(`/api/lists/${listId}/items`, { cookie: user.cookie }),
      ctx({ listId }),
    );
    expect(listResponse.status).toBe(200);
    const { items } = await listResponse.json();
    const itemId = items[0].id;

    const response = await patchItem(
      request(`/api/items/${itemId}`, {
        method: "PATCH",
        cookie: user.cookie,
        body: {},
      }),
      ctx({ itemId }),
    );

    expect(response.status).toBe(400);
  });

});
