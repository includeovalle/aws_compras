// test-db-read.ts
import { sql } from "drizzle-orm";
import { DBRead } from "#db";

(async () => {
  try {
    const result = await DBRead.execute(sql`SELECT NOW()`);
    console.log("✅ DBRead connection OK:", result);
  } catch (err) {
    console.error("❌ DBRead connection failed:", err);
  } finally {
    process.exit();
  }
})();
