// Applies database migrations. On Vercel this runs before every build (see README).
import { getDb, migrate } from "@/db";

async function main() {
  const db = await getDb();
  const applied = await migrate(db);
  console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Database already up to date");
  await db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
