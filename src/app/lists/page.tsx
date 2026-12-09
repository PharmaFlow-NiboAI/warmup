import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import { getDb } from "@/db";
import { requirePageUser } from "@/lib/current-user";
import { getListsForUser } from "@/lib/data/lists";

export const metadata = { title: "Your lists · To-do" };

export default async function ListsPage() {
  const user = await requirePageUser();
  const lists = await getListsForUser(await getDb(), user.id);

  return (
    <>
      <AppHeader email={user.email} />
      <main className="page">
        <h1>Your lists</h1>

        {/* TODO(lists): "New list" form here (POST /api/lists), then router.refresh(). */}

        {lists.length === 0 ? (
          <p className="muted">You don&apos;t have any lists yet.</p>
        ) : (
          <ul className="list-cards">
            {lists.map((list) => (
              <li key={list.id}>
                <Link href={`/lists/${list.id}`} className="card list-card">
                  <span className="list-name">{list.name}</span>
                  <span className="badge">{list.openCount} open</span>
                </Link>
                {/* TODO(lists): rename, and delete with a confirmation step. */}
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
