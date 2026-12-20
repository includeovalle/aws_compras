import { ServerResponse } from "http";
import { TeamsRepository } from "../utils.ts";
import { LoggerSingleton } from "#singleton";
import type { RequestWithBody } from "#middleware";
import { Validation, sendCachedJson, structureBodyUrl } from "#utils";

export default async function registerHandler(
  req: RequestWithBody,
  res: ServerResponse,
) {
  LoggerSingleton.log({ message: "Starting REGISTER STORE" });
  try {
    const id = req.session?.user?.id;
    const { body } = req;

    console.log("academia");
    await Validation.isUser(id);
    const sanitizedBody = await structureBodyUrl(body);

    Validation.isUser(id);

    const structuredData = {
      ownerId: id,
      name: sanitizedBody.name.toLowerCase(),
    };

    console.log(structuredData);
    Validation.nombre(structuredData.name);

    const createdStore = await TeamsRepository.registerTeam(structuredData);

    sendCachedJson(req, res, createdStore, { maxAge: 30 });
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
