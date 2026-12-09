import { DBRead, DBWrite } from "#db";
import type { storeCreateInput, storeDeleteInput } from "./types.ts";
import { stores } from "#db/schema";
import { ConflictError } from "#error";
import { eq, and } from "drizzle-orm";
import { normalize } from "#utils";

export class StoresRepository {
  static async create(input: storeCreateInput): Promise<{ id: string }> {
    const normalizedStoreName = normalize(input.storename);

    // Check against DBWrite (not DBRead) to avoid read-replica lag
    const existing = await DBWrite.select({ id: stores.id })
      .from(stores)
      .where(eq(stores.nombre, normalizedStoreName))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictError(`Store "${normalizedStoreName}" already exists.`);
    }

    const inserted = await DBWrite.insert(stores)
      .values({
        user_id: input.id,
        nombre: normalizedStoreName,
        comentarios: input.comments,
      })
      .returning({ id: stores.id })
      .then((rows) => rows[0]);
    return { id: inserted?.id };
  }

  static async delete(input: storeDeleteInput) {
    const normalizedStoreName = normalize(input.nombre);
    await DBWrite.delete(stores).where(
      and(eq(stores.nombre, normalizedStoreName), eq(stores.user_id, input.id)),
    );
  }

  static async getByUserId(id: string) {
    // Check against DBWrite (not DBRead) to avoid read-replica lag
    const existing = await DBRead.select({
      nombre: stores.nombre,
      id: stores.id,
    })
      .from(stores)
      .where(eq(stores.user_id, id));
    return existing;
  }
}
