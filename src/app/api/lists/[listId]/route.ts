import { ApiError, requireUser, route } from "@/lib/api";

type Ctx = { params: Promise<{ listId: string }> };

/** TODO(lists): rename a list. Body { name }. 404 if it isn't the user's. Return { list }. */
export const PATCH = route<Ctx>(async (req) => {
  await requireUser(req);
  throw new ApiError(501, "Renaming lists isn't built yet");
});

/** TODO(lists): delete a list and its items (the database cascades). 404 if not the user's. Return 204. */
export const DELETE = route<Ctx>(async (req) => {
  await requireUser(req);
  throw new ApiError(501, "Deleting lists isn't built yet");
});
