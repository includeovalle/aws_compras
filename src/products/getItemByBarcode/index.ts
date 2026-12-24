import { ProductsRepository } from "../utils.ts";
import type { RequestWithBody } from "#middleware";
import { ServerResponse } from "http";
import { LoggerSingleton } from "#singleton";
import {
  Validation,
  structureBodyUrl,
  sendCachedJson,
  getUserId,
} from "#utils";

export default async function getItemByBarcode(
  req: RequestWithBody,
  res: ServerResponse,
) {
  LoggerSingleton.log({ message: "Starting GET ITEM BY BARCODE" });
  try {
    const id = getUserId(req);
    await Validation.isUser(id);

    const sanitized = await structureBodyUrl(req.body);

    const barcode = String(sanitized.barcode ?? "");

    const itemInfo = await ProductsRepository.getItemByBarcode(barcode);

    sendCachedJson(req, res, itemInfo, { maxAge: 30 });

    LoggerSingleton.logInfo({
      message: "ALCANZARON el API de info pública con éxito",
      variables: { itemInfo },
    });
    LoggerSingleton.log({ message: "Ending GET ITEM BY BARCODE" });
  } catch (error) {
    res.writeHead(401, { "Content-Type": "application/json" });
    LoggerSingleton.log({ message: "Hubo un error", error: error });
    res.end(
      JSON.stringify({
        message: "Algo salió mal",
        code: error.code,
        redirect: "/index.html",
      }),
    );
  }
}
