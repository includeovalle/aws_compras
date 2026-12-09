import { drizzle } from "drizzle-orm/node-postgres";
import pkg from "pg";
import { DATABASE_WRITE_URL } from "#config";

const { Pool } = pkg;
const pool = new Pool({ connectionString: DATABASE_WRITE_URL });
const db = drizzle(pool);

export default db;
