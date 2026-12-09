import { ApiError, requireUser, route } from "@/lib/api";

type Ctx = { params: Promise<{ listId: string }> };

/** TODO(items): the list's items, open first then done. 404 if the list isn't the user's. */
export const GET = route<Ctx>(async (req) => {
  await requireUser(req);
  throw new ApiError(501, "Items aren't built yet");
});

/** TODO(items): add an item. Body { text }. Validate with itemTextSchema. Return 201 { item }. */
export const POST = route<Ctx>(async (req) => {
  await requireUser(req);
  throw new ApiError(501, "Adding items isn't built yet");
});
