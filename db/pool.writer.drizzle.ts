import { DATABASE_WRITE_URL } from "#config";
import { createPgDrizzle } from "./pool.drizzle.js";

const db = createPgDrizzle(DATABASE_WRITE_URL);
export default db;
