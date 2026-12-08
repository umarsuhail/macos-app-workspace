// Runs once when the Next.js server starts, before it handles any request.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { migrateDb } = await import("./db");
    await migrateDb();
  }
}
