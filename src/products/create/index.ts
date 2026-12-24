import { ServerResponse } from "http";
import { ProductsRepository } from "../utils.ts";
import { LoggerSingleton } from "#singleton";
import type { RequestWithBody } from "#middleware";
import {
  Validation,
  structureBodyUrl,
  sendCachedJson,
  getUserId,
} from "#utils";

export default async function registerHandler(
  req: RequestWithBody,
  res: ServerResponse,
) {
  LoggerSingleton.log({ message: "Starting REGISTER PRODUCTS" });
  try {
    const id = getUserId(req);
    await Validation.isUser(id);
    const { body } = req;

    const sanitized = await structureBodyUrl(body);

    const structured = {
      barcode: sanitized.barcode,
      cantidad: sanitized.amount,
      fecha: sanitized.date,
      id: id,
      lugar: sanitized.place,
      nombre: sanitized.item_name,
      precio: sanitized.price,
      presentacion: sanitized.presentacion,
    };

    const registered = await ProductsRepository.registerProduct(structured);

    sendCachedJson(req, res, registered, { maxAge: 30 });

    LoggerSingleton.log({
      message: "Producto Registrado",
      variables: registered,
    });
    LoggerSingleton.log({ message: "Ending REGISTER PRODUCTS" });
  } catch (err) {
    throw err;
  }
}
