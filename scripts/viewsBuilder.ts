import { DBWrite } from "#db";
import { sql } from "drizzle-orm";
import { LoggerSingleton } from "#singleton";

const readUser = process.env.DB_READ_USER;

async function grantAccess(role: string) {
  const roleId = sql.identifier(role);

  await DBWrite.transaction(async (tx) => {
    await tx.execute(sql`GRANT USAGE ON SCHEMA public TO ${roleId}`);
    await tx.execute(
      sql`GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${roleId}`,
    );
    await tx.execute(
      sql`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO ${roleId}`,
    );
  });
}

try {
  if (!readUser) throw new Error("DB_READ_USER is not set in .env file");
  await grantAccess(readUser);
  LoggerSingleton.logSuccess({
    message: `🎉 ACCESS GRANTED 🎉 to ${readUser}`,
  });
  process.exit(0);
} catch (err) {
  console.error("❌ Failed to grant access:", err);
  process.exit(1);
}
