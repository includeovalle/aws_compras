import {
  pgTable,
  uuid,
  varchar,
  boolean,
  integer,
  pgEnum,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { InferInsertModel } from "drizzle-orm";
import { USER_VALUES } from "../../user.constants.ts";
import { users } from "../index.ts";

export const stores = pgTable(
  "tiendas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    user_id: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    nombre: varchar("nombre", { length: 30 }).notNull(),
    comentarios: varchar("comentarios", { length: 200 }).notNull(),
  },
  (table) => [
    uniqueIndex("tiendas_user_nombre_unique").on(table.user_id, table.nombre),
  ],
);
