import { describe, expect, it } from "vitest";
import { GET as getLists } from "@/app/api/lists/route";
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

  // TODO(lists): turn these into real tests as the routes are built.
  it.todo("POST /api/lists creates a list owned by the caller");
  it.todo("PATCH /api/lists/:id on another user's list returns 404 and changes nothing");
  it.todo("DELETE /api/lists/:id on another user's list returns 404 and deletes nothing");
});

describe("items API", () => {
  // TODO(items): turn these into real tests as the routes are built.
  it.todo("GET /api/lists/:id/items on another user's list returns 404");
  it.todo("POST /api/lists/:id/items on another user's list returns 404 and adds nothing");
  it.todo("PATCH /api/items/:id on another user's item returns 404 and changes nothing");
  it.todo("DELETE /api/items/:id on another user's item returns 404 and deletes nothing");
});
