import { drizzle } from "drizzle-orm/node-postgres";
import pkg from "pg";
import { DATABASE_READ_URL } from "#config";

const { Pool } = pkg;
const pool = new Pool({ connectionString: DATABASE_READ_URL });
const db = drizzle(pool);

export default db;
