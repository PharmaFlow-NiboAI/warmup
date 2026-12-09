import Link from "next/link";
import { notFound } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import { getDb } from "@/db";
import { requirePageUser } from "@/lib/current-user";
import { getOwnedList } from "@/lib/data/lists";

export default async function ListPage({ params }: { params: Promise<{ listId: string }> }) {
  const user = await requirePageUser();
  const { listId } = await params;
  // Someone else's list (or a made-up id) shows the same "Not found" page.
  const list = await getOwnedList(await getDb(), user.id, listId);
  if (!list) notFound();

  return (
    <>
      <AppHeader email={user.email} />
      <main className="page">
        <p>
          <Link href="/lists">← All lists</Link>
        </p>
        <h1>{list.name}</h1>
        {/* TODO(items): open count, add item form, items (done ones struck through and at the bottom),
            edit text, tick and untick, delete. */}
        <p className="muted">Items will show here.</p>
      </main>
    </>
  );
}
