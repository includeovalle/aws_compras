import { DATABASE_READ_URL } from "#config";
import { createPgDrizzle } from "./pool.drizzle.js";

const db = createPgDrizzle(DATABASE_READ_URL);
export default db;
