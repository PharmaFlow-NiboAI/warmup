import AppHeader from "@/components/AppHeader";
import ListManager from "@/components/ListManager";
import { getDb } from "@/db";
import { requirePageUser } from "@/lib/current-user";
import { getListsForUser } from "@/lib/data/lists";

export const metadata = { title: "Your lists · To-do" };

export default async function ListsPage() {
  const user = await requirePageUser();
  const lists = await getListsForUser(await getDb(), user.id);

  return (
    <>
      <AppHeader email={user.email} currentPage />
      <main className="page">
        <p className="eyebrow">Your workspace</p>
        <h1>Lists</h1>
        <p className="page-intro">Make space in your head. Sort everything else here.</p>
        <ListManager key={lists.map((list) => `${list.id}:${list.name}:${list.openCount}:${list.totalCount}`).join("|")} initialLists={lists} />
      </main>
    </>
  );
}
