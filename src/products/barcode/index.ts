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

export default async function barcodeHandler(
  req: RequestWithBody,
  res: ServerResponse,
) {
  LoggerSingleton.log({ message: "Starting REGISTER BARCODE" });
  try {
    const id = getUserId(req);
    const { body } = req;

    const sanitized = await structureBodyUrl(body);

    await Validation.isUser(id);

    const structured = {
      nombre: String(sanitized.item_name ?? "").toLowerCase(),
      barcode: String(sanitized.barcode ?? ""),
      tipo_presentacion: String(sanitized.presentacion ?? ""),
    };

    const barcode = await ProductsRepository.barcode(structured);

    sendCachedJson(req, res, barcode, { maxAge: 30 });
    LoggerSingleton.log({ message: "registrado", variables: barcode });
    LoggerSingleton.log({ message: "Ending REGISTER BARCODE" });
  } catch (err: any) {
    const status = err.statusCode || 400;
    const message = err.message || "Algo salió mal";

    LoggerSingleton.log({ message: "Error en el registro", error: err });

    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: message, code: err.code || "UNKNOWN" }));
  }
}
