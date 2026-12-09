import { DBRead, DBWrite } from "#db";
import type { UpsertProductInput, RegisterProduct } from "./types.ts";
import { products, productPrices } from "#db/schema";
import { eq } from "drizzle-orm";
import { StoresRepository } from "#src";

export class ProductsRepository {
  static async barcode(input: UpsertProductInput): Promise<{
    id: string;
    nombre: string;
    barcode: string | null;
    tipo_presentacion: string;
  }> {
    const [product] = await DBWrite.insert(products)
      .values({
        nombre: input.nombre,
        barcode: input.barcode,
        tipo_presentacion: input.tipo_presentacion,
      })
      .onConflictDoUpdate({
        target: products.barcode,
        set: {
          nombre: input.nombre,
          tipo_presentacion: input.tipo_presentacion,
        },
      })
      .returning({
        id: products.id,
        nombre: products.nombre,
        barcode: products.barcode,
        tipo_presentacion: products.tipo_presentacion,
      });

    return product;
  }

  static async getItemByBarcode(barcode: string) {
    const cleanBarcode = barcode.trim();
    if (!cleanBarcode) return null;

    const [item] = await DBRead.select({
      id: products.id,
      nombre: products.nombre,
      barcode: products.barcode,
      tipo_presentacion: products.tipo_presentacion,
    })
      .from(products)
      .where(eq(products.barcode, cleanBarcode))
      .limit(1);

    return item ?? null;
  }

  static async registerProduct(
    input: RegisterProduct,
  ): Promise<{ id: string }> {
    //get id from barcode
    const temp = await this.getItemByBarcode(input.barcode);
    if (!temp) throw new Error("Producto no encontrado");
    const temp2 = await StoresRepository.getByUserId(input.id);

    const { id: product_id } = temp;

    const encontrado = temp2.find((item) => item.nombre === input.lugar);
    const store_id = encontrado?.id;

    if (!store_id) {
      throw new Error("Tienda no encontrada");
    }

    const fecha_compra = new Date(input.fecha);

    const [product] = await DBWrite.insert(productPrices)
      .values({
        user_id: input.id,
        store_id: store_id,
        product_id: product_id,
        precio: input.precio,
        tipo_presentacion: input.presentacion,
        cantidad: input.cantidad,
        fecha_compra: fecha_compra,
      })
      .returning({
        id: productPrices.id,
      });

    return product ?? null;
  }
}
