import Link from "next/link";
import { notFound } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import ItemManager from "@/components/ItemManager";
import { getDb } from "@/db";
import { requirePageUser } from "@/lib/current-user";
import { getOwnedList } from "@/lib/data/lists";
import { frontendMocksEnabled } from "@/lib/frontend-mocks";

export default async function ListPage({ params, searchParams }: { params: Promise<{ listId: string }>; searchParams: Promise<{ preview?: string; name?: string }> }) {
  const user = await requirePageUser();
  const { listId } = await params;
  const { preview, name } = await searchParams;
  // Someone else's list (or a made-up id) shows the same "Not found" page.
  const ownedList = await getOwnedList(await getDb(), user.id, listId);
  const list = ownedList ?? (frontendMocksEnabled && preview === "1" && name ? { id: listId, name } : null);
  if (!list) notFound();

  return (
    <>
      <AppHeader email={user.email} />
      <main className="page">
        <p className="back-link"><Link href="/lists">← Back to all lists</Link></p>
        <p className="eyebrow">Item list</p>
        <h1>{list.name}</h1>
        <ItemManager listId={list.id} />
      </main>
    </>
  );
}
