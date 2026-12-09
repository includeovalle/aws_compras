import { defineConfig } from "drizzle-kit";
import { DATABASE_READ_URL } from "#config";

export default defineConfig({
  schema: "./db/schema/index.ts",
  out: "./db/drizzle/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: DATABASE_READ_URL,
  },
});
