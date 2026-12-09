import { pgTable, uuid, varchar } from "drizzle-orm/pg-core";

export const products = pgTable("productos", {
  id: uuid("id").primaryKey().defaultRandom(),
  nombre: varchar("nombre", { length: 100 }).notNull(),
  barcode: varchar("barcode", { length: 50 }).unique().notNull(),
  tipo_presentacion: varchar("tipo_presentacion", { length: 50 }).notNull(),
});
