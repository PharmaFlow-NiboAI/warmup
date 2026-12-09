import { Pool } from "pg";
import { migrations } from "./migrations";

/**
 * A tiny wrapper so the same code runs on:
 * - Neon (or any Postgres) when DATABASE_URL is set, through `pg`
 * - PGlite, an in-process Postgres, when it isn't (local dev and tests)
 *
 * Always pass user input as parameters ($1, $2, ...). Never build SQL by joining strings.
 */
export type Row = Record<string, unknown>;

export interface Db {
  /** Run one statement with parameters and return the rows. */
  query<T extends Row = Row>(text: string, params?: unknown[]): Promise<T[]>;
  /** Run a script of several statements, no parameters. Used for migrations. */
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

const globalForDb = globalThis as unknown as { __todoDb?: Promise<Db> };

/** Returns the shared database connection, creating it on first use. */
export function getDb(): Promise<Db> {
  globalForDb.__todoDb ??= createDb();
  return globalForDb.__todoDb;
}

/** Tests use this to swap in a fresh in-memory database. */
export function setDb(db: Db | undefined) {
  globalForDb.__todoDb = db ? Promise.resolve(db) : undefined;
}

async function createDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) return createPgDb(url);

  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Add it in the Vercel project's environment variables.");
  }
  // Local development: data is kept in the .pglite folder (git-ignored).
  const db = await createPgliteDb(process.env.PGLITE_DIR ?? ".pglite");
  await migrate(db);
  return db;
}

function createPgDb(connectionString: string): Db {
  const pool = new Pool({ connectionString, max: 3, idleTimeoutMillis: 10_000 });
  return {
    async query<T extends Row>(text: string, params: unknown[] = []) {
      const result = await pool.query(text, params);
      return result.rows as T[];
    },
    async exec(sql: string) {
      await pool.query(sql);
    },
    close: () => pool.end(),
  };
}

/** `dataDir` undefined means in-memory (used by tests). */
export async function createPgliteDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = dataDir ? new PGlite(dataDir) : new PGlite();
  await pg.waitReady;
  return {
    async query<T extends Row>(text: string, params: unknown[] = []) {
      const result = await pg.query<T>(text, params);
      return result.rows;
    },
    async exec(sql: string) {
      await pg.exec(sql);
    },
    close: () => pg.close(),
  };
}

/** Applies any migrations in ./migrations.ts that haven't run yet. Safe to run repeatedly. */
export async function migrate(db: Db): Promise<string[]> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);
  const done = new Set(
    (await db.query<{ id: string }>("SELECT id FROM schema_migrations")).map((r) => r.id),
  );
  const applied: string[] = [];
  for (const m of migrations) {
    if (done.has(m.id)) continue;
    if (!/^[a-z0-9_]+$/.test(m.id)) throw new Error(`Bad migration id: ${m.id}`);
    // One script per migration so the change and its record commit together.
    await db.exec(`BEGIN;\n${m.sql}\nINSERT INTO schema_migrations (id) VALUES ('${m.id}');\nCOMMIT;`);
    applied.push(m.id);
  }
  return applied;
}
