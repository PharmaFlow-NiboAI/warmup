import { afterAll, beforeAll, beforeEach } from "vitest";
import { createPgliteDb, migrate, setDb, type Db } from "@/db";

// Every test file gets a fresh in-memory Postgres (PGlite) with the real migrations.
let db: Db;

beforeAll(async () => {
  db = await createPgliteDb();
  await migrate(db);
  setDb(db);
});

beforeEach(async () => {
  await db.exec("TRUNCATE users, sessions, lists, items CASCADE;");
});

afterAll(async () => {
  setDb(undefined);
  await db.close();
});
