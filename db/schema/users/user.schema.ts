import {
  pgTable,
  uuid,
  varchar,
  boolean,
  integer,
  pgEnum,
  timestamp,
} from "drizzle-orm/pg-core";
import type { InferInsertModel } from "drizzle-orm";
import { USER_VALUES } from "../../user.constants.ts";
export const userRoleEnum = pgEnum("user_role", USER_VALUES);

export const users = pgTable("usuarios", {
  id: uuid("id").primaryKey().defaultRandom(),
  nombre: varchar("nombre", { length: 30 }).notNull(),
  password: varchar("password", { length: 200 }).notNull(),
  fechaRegistro: timestamp("fecha_registro").defaultNow().notNull(),
  role: userRoleEnum("role").default("user"),
});
