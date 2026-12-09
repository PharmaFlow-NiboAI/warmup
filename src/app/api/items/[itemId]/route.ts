import { ApiError, requireUser, route } from "@/lib/api";

type Ctx = { params: Promise<{ itemId: string }> };

/** TODO(items): edit text and/or mark done. Body { text?, done? }. 404 if not the user's. Return { item }. */
export const PATCH = route<Ctx>(async (req) => {
  await requireUser(req);
  throw new ApiError(501, "Editing items isn't built yet");
});

/** TODO(items): delete an item. 404 if not the user's. Return 204. */
export const DELETE = route<Ctx>(async (req) => {
  await requireUser(req);
  throw new ApiError(501, "Deleting items isn't built yet");
});
