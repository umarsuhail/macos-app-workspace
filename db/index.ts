import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { dataPath } from "@/lib/server/data-dir";
import * as schema from "./schema";

// One SQLite file, data/workspace.db. Server code only: route handlers, server
// components and server actions.
type Db = LibSQLDatabase<typeof schema> & { $client: Client };

// Kept on globalThis so hot reloads in development reuse the open connection.
const globalForDb = globalThis as unknown as { workspaceDb?: Db; workspaceDbReady?: Promise<void> };

export function getDb(): Db {
  if (!globalForDb.workspaceDb) {
    const client = createClient({ url: pathToFileURL(dataPath("workspace.db")).href });
    globalForDb.workspaceDb = drizzle(client, { schema });
  }
  return globalForDb.workspaceDb;
}

// Creates or updates the tables from the SQL files in drizzle/. Runs once at server
// start (see instrumentation.ts); safe to repeat.
export function migrateDb() {
  globalForDb.workspaceDbReady ??= (async () => {
    const db = getDb();
    await db.$client.execute("PRAGMA journal_mode = WAL");
    await db.$client.execute("PRAGMA foreign_keys = ON");
    await migrate(db, { migrationsFolder: path.join(/* turbopackIgnore: true */ process.cwd(), "drizzle") });
  })();
  return globalForDb.workspaceDbReady;
}
