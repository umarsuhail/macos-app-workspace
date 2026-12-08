import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./db/schema.ts",
  out: "./drizzle",
  // For drizzle-kit studio and push against the local database.
  dbCredentials: { url: "file:data/workspace.db" },
});
