import { UserRepository } from "../utils.ts";
import type { RequestWithBody } from "#middleware";
import { ServerResponse } from "http";
import { LoggerSingleton } from "#singleton";
import { Validation, sendCachedJson } from "#utils";

export default async function getUserInfo(
  req: RequestWithBody,
  res: ServerResponse,
) {
  LoggerSingleton.log({ message: "Starting GET USER BY ID" });
  try {
    const { id } = req.session?.user;
    await Validation.isUser(id);

    const publicInfo = await UserRepository.getUserById(id);

    console.log("mente");
    console.log(publicInfo);
    sendCachedJson(req, res, publicInfo, { maxAge: 30 });

    LoggerSingleton.logInfo({
      message: "ALCANZARON el API de info pública con éxito",
      variables: { publicInfo },
    });
    LoggerSingleton.log({ message: "Ending GET USER BY ID" });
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
