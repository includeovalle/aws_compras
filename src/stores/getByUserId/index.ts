import { StoresRepository } from "../utils.ts";
import type { RequestWithBody } from "#middleware";
import { ServerResponse } from "http";
import { LoggerSingleton } from "#singleton";
import { Validation, sendCachedJson } from "#utils";

export default async function getByUserId(
  req: RequestWithBody,
  res: ServerResponse,
) {
  LoggerSingleton.log({ message: "Starting GET STORE BY USER ID" });
  try {
    const { id } = req.session?.user;
    console.log("brow");
    console.log(id);
    await Validation.isUser(id);

    const stores = await StoresRepository.getByUserId(id);

    sendCachedJson(req, res, stores, { maxAge: 30 });

    LoggerSingleton.logInfo({
      message: "ALCANZARON el API de stores con éxito",
      variables: { stores },
    });
    LoggerSingleton.log({ message: "Ending GET STORE BY USER ID" });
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
