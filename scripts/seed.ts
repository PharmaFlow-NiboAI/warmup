// Creates the judges' test account with one list of done and open items.
// Usage: SEED_EMAIL=... SEED_PASSWORD=... npm run db:seed
// Add DATABASE_URL=... to run it against the production database. Never commit these values.
import { getDb, migrate } from "@/db";
import { hashPassword } from "@/lib/password";
import { signupSchema } from "@/lib/validation";

async function main() {
  const { email, password } = signupSchema.parse({
    email: process.env.SEED_EMAIL,
    password: process.env.SEED_PASSWORD,
  });
  const db = await getDb();
  await migrate(db);

  // Start the test account from scratch each time, so the demo data is always the same.
  await db.query("DELETE FROM users WHERE email = $1", [email]);
  const [user] = await db.query<{ id: string }>(
    "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id",
    [email, await hashPassword(password)],
  );

  const lists: { name: string; items: [string, boolean][] }[] = [
    {
      name: "Weekend jobs",
      items: [
        ["Buy groceries", true],
        ["Pay the electricity bill", true],
        ["Fix the bike tyre", false],
        ["Call grandma", false],
      ],
    },
    { name: "Reading list", items: [["Things Fall Apart", true], ["Americanah", false]] },
  ];
  for (const list of lists) {
    const [row] = await db.query<{ id: string }>(
      "INSERT INTO lists (user_id, name) VALUES ($1, $2) RETURNING id",
      [user.id, list.name],
    );
    for (const [text, done] of list.items) {
      await db.query("INSERT INTO items (list_id, text, done) VALUES ($1, $2, $3)", [row.id, text, done]);
    }
  }
  console.log(`Test account ready: ${email}`);
  await db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
