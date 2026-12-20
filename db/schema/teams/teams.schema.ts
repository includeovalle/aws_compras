import { pgTable, uuid, varchar, uniqueIndex } from "drizzle-orm/pg-core";
import { users } from "../index.ts";

export const teams = pgTable(
  "teams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    propietario: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    nombre: varchar("name", { length: 30 }).notNull(),
  },
  (table) => [
    // Un usuario solo puede ser propietario de 1 equipo
    uniqueIndex("teams_owner_unique").on(table.propietario),
  ],
);
