import { drizzle } from "drizzle-orm/node-postgres";
import pkg from "pg";

const { Pool } = pkg;

function buildPoolConfig(rawUrl: string | undefined) {
  if (!rawUrl) {
    return { connectionString: rawUrl };
  }

  const url = new URL(rawUrl);
  const sslMode = url.searchParams.get("sslmode");
  const isRds = url.hostname.endsWith(".rds.amazonaws.com");

  url.searchParams.delete("sslmode");
  url.searchParams.delete("uselibpqcompat");

  const useSsl = isRds || Boolean(sslMode);

  return {
    connectionString: url.toString(),
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

export function createPgDrizzle(connectionString: string | undefined) {
  const pool = new Pool(buildPoolConfig(connectionString));
  return drizzle(pool);
}
