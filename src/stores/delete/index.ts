import { ServerResponse } from "http";
import { StoresRepository } from "../utils.ts";
import { LoggerSingleton } from "#singleton";
import type { RequestWithBody } from "#middleware";
import {
  Validation,
  structureBodyUrl,
  sendCachedJson,
  getUserId,
} from "#utils";

export default async function deleteHandler(
  req: RequestWithBody,
  res: ServerResponse,
) {
  LoggerSingleton.log({ message: "Starting REGISTER STORE" });
  try {
    const id = getUserId(req);
    const { body } = req;
    await Validation.isUser(id);

    const sanitizedBody = await structureBodyUrl(body);

    const structuredData = {
      id,
      nombre: sanitizedBody.nombre,
    };

    Validation.nombre(structuredData.nombre);

    const deleteStore = await StoresRepository.delete(structuredData);

    sendCachedJson(req, res, deleteStore, { maxAge: 30 });
    LoggerSingleton.log({ message: "Ending REGISTER STORE" });
  } catch (err: any) {
    const status = err.statusCode || 400;
    const message = err.message || "Algo salió mal";

    LoggerSingleton.log({ message: "Error en el registro", error: err });

    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: message, code: err.code || "UNKNOWN" }));
    LoggerSingleton.log({ message: "Ending REGISTER STORE" });
  }
}
