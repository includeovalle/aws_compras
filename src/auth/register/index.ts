// import { ServerResponse } from "http";
// import { AuthRepository } from "../utils.ts";
// import { TokenService } from "../login/token/index.ts";
// import { LoggerSingleton } from "#singleton";
// import type { MaestroRegisterInput } from "../types.ts";
// import type { RequestWithBody } from "#middleware";
//
// export async function registerHandler(
//   req: RequestWithBody<MaestroRegisterInput>,
//   res: ServerResponse,
// ) {
//   try {
//     const { body } = req;
//     const userCreate = {
//       nombre: body.username1,
//       password: body.password1,
//     };
//     const user = await AuthRepository.create(userCreate);
//     const accessToken = TokenService.sign({
//       id: user.id,
//       role: user.role,
//     });
//
//     const refreshToken = TokenService.signRefresh({
//       id: user.id,
//       role: user.role,
//     });
//
//     const cookies = TokenService.getAuthCookies(accessToken, refreshToken);
//
//     LoggerSingleton.logSuccess({
//       message: "Usuario registrado e ingresado:",
//       variables: user,
//     });
//
//     res.writeHead(201, {
//       "Set-Cookie": cookies,
//       "Content-Type": "application/json",
//     });
//
//     res.end(JSON.stringify({ user, accessToken }));
//   } catch (err: any) {
//     const status = err.statusCode || 400;
//     const message = err.message || "Algo salió mal";
//
//     LoggerSingleton.log({ message: "Error en el registro", error: err });
//
//     res.writeHead(status, { "Content-Type": "application/json" });
//     res.end(JSON.stringify({ error: message, code: err.code || "UNKNOWN" }));
//   }
// }
