import {
  pgTable,
  uuid,
  numeric,
  timestamp,
  index,
  varchar,
} from "drizzle-orm/pg-core";

import { users } from "../users/user.schema.ts";
import { stores } from "../stores/stores.schema.ts";
import { products } from "./products.schema.ts";

export const productPrices = pgTable(
  "precio_productos",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    user_id: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),

    store_id: uuid("store_id")
      .notNull()
      .references(() => stores.id, { onDelete: "cascade" }),

    product_id: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),

    cantidad: numeric("cantidad", { precision: 12, scale: 2 }).notNull(),

    precio: numeric("precio", { precision: 12, scale: 2 }).notNull(),

    tipo_presentacion: varchar("tipo_presentacion", { length: 50 }).notNull(),

    fecha_compra: timestamp("fecha_compra").notNull(),
  },
  (table) => [
    index("product_prices_product_id_idx").on(table.product_id),
    index("product_prices_store_id_idx").on(table.store_id),
    index("product_prices_fecha_compra_idx").on(table.fecha_compra),
  ],
);
