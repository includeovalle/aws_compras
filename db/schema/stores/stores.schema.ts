import { pgTable, uuid, varchar, uniqueIndex } from "drizzle-orm/pg-core";
import { users } from "../index.ts";

export const stores = pgTable(
  "tiendas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuario_id: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    nombre: varchar("nombre", { length: 30 }).notNull(),
  },
  (table) => [
    uniqueIndex("tiendas_user_nombre_unique").on(
      table.usuario_id,
      table.nombre,
    ),
  ],
);
