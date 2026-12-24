import { ServerResponse } from "http";
import { UserRepository } from "../utils.ts";
import { TokenService } from "#src";
import type { RequestWithBody } from "#middleware";
import { LoggerSingleton } from "#singleton";

export default async function loginHandler(
  req: RequestWithBody,
  res: ServerResponse,
) {
  LoggerSingleton.log({ message: "Starting LOGIN USER" });
  try {
    const { username, password } = req.body!;
    const userData = { nombre: username, password };
    const user = await UserRepository.login(userData);

    const accessToken = TokenService.sign({
      id: user.id,
      nombre: user.nombre,
      role: user.role,
    });
    const refreshToken = TokenService.signRefresh({
      id: user.id,
      nombre: user.nombre,
      role: user.role,
    });

    const cookies = TokenService.getAuthCookies(accessToken, refreshToken);

    LoggerSingleton.logSuccess({
      message: `El usuario ${user.nombre} ha entrado al sistema`,
    });
    res.writeHead(301, {
      "Set-Cookie": cookies,
      "Content-Type": "application/json",
      Location: "/registrar-productos/index.html",
    });
    return res.end(JSON.stringify({ user, accessToken }));
    LoggerSingleton.log({ message: "Ending LOGIN USER" });
  } catch (error) {
    LoggerSingleton.log({ message: "Hubo un error", error: error });
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "Algo salió mal" }));
  }
  return;

  res.writeHead(404);
  res.end("Not Found");
}
