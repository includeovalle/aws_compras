import { ServerResponse } from "http";
import { UserRepository } from "../utils.ts";
import { TokenService } from "#src";
import { LoggerSingleton } from "#singleton";
import type { RequestWithBody } from "#middleware";
import { structureBodyUrl } from "#utils";

export default async function registerHandler(
  req: RequestWithBody,
  res: ServerResponse,
) {
  LoggerSingleton.log({ message: "Starting REGISTER USER" });
  try {
    const { body } = req;
    const sanitizedBody = await structureBodyUrl(body);
    const userCreate = {
      nombre: sanitizedBody.username1,
      password: sanitizedBody.password1,
    };

    const user = await UserRepository.create(userCreate);
    const accessToken = TokenService.sign({
      id: user.id,
      role: user.role,
    });

    const refreshToken = TokenService.signRefresh({
      id: user.id,
      role: user.role,
    });

    const cookies = TokenService.getAuthCookies(accessToken, refreshToken);

    LoggerSingleton.logSuccess({
      message: "Usuario registrado e ingresado:",
      variables: user,
    });

    res.writeHead(201, {
      "Set-Cookie": cookies,
      "Content-Type": "application/json",
    });

    res.end(JSON.stringify({ user, accessToken }));
    LoggerSingleton.log({ message: "Ending REGISTER USER" });
  } catch (err: any) {
    const status = err.statusCode || 400;
    const message = err.message || "Algo salió mal";

    LoggerSingleton.log({ message: "Error en el registro", error: err });

    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: message, code: err.code || "UNKNOWN" }));
  }
}
