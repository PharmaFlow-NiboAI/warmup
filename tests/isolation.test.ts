import { describe, expect, it } from "vitest";
import { GET as getLists, POST as createList } from "@/app/api/lists/route";
import { PATCH as renameList, DELETE as deleteList } from "@/app/api/lists/[listId]/route";
import { GET as getListItems } from "@/app/api/lists/[listId]/items/route";
import { POST as createItem } from "@/app/api/lists/[listId]/items/route";
import { PATCH as updateItem, DELETE as deleteItem } from "@/app/api/items/[itemId]/route";
import { ctx, makeList, request, signUp } from "./helpers";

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
  // TODO(items): turn these into real tests as the routes are built.
  it.todo("GET /api/lists/:id/items on another user's list returns 404");
  it.todo("POST /api/lists/:id/items on another user's list returns 404 and adds nothing");
  it.todo("PATCH /api/items/:id on another user's item returns 404 and changes nothing");
  it.todo("DELETE /api/items/:id on another user's item returns 404 and deletes nothing");
});
