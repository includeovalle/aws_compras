// import { ServerResponse } from "http";
// import type { RequestWithBody } from "#middleware";
// import { AuthRepository } from "../utils.ts";
// import { TokenService } from "./token/index.ts";
// import { LoggerSingleton, LoginAttemptLimiter } from "#singleton";
//
// export { TokenService };
//
// export async function loginHandler(req: RequestWithBody, res: ServerResponse) {
//   LoggerSingleton.log({ message: "starting :: Login USER ::" });
//
//   const { method, url } = req;
//
//   if (url === "/" && method === "POST") {
//     const { nombre, password } = req.body;
//
//     if (LoginAttemptLimiter.isBlocked(nombre)) {
//       res.writeHead(429, { "Content-Type": "application/json" });
//       return res.end(
//         JSON.stringify({
//           message:
//             "Demasiados intentos fallidos. Intenta de nuevo en 5 minutos.",
//         }),
//       );
//     }
//
//     try {
//       const user = await AuthRepository.login({ nombre, password });
//
//       const accessToken = TokenService.sign({
//         id: user.id,
//         nombre: user.nombre,
//         role: user.role,
//       });
//       const refreshToken = TokenService.signRefresh({
//         id: user.id,
//         nombre: user.nombre,
//         role: user.role,
//       });
//
//       const cookies = TokenService.getAuthCookies(accessToken, refreshToken);
//
//       LoggerSingleton.loginSuccess({
//         message: `El usuario ${user.nombre} ha ingresado`,
//       });
//       LoginAttemptLimiter.reset(nombre);
//
//       res.writeHead(200, {
//         "Set-Cookie": cookies,
//         "Content-Type": "application/json",
//       });
//
//       return res.end(
//         JSON.stringify({ user, redirect: "/registrar-productos/index.html" }),
//       );
//       LoggerSingleton.log({ message: "ending :: Login USER ::" });
//     } catch (error) {
//       LoginAttemptLimiter.recordFail(nombre);
//
//       LoggerSingleton.log({ message: "Hubo un error", error });
//
//       res.statusCode = 401;
//       res.setHeader("Content-Type", "application/json");
//       return res.end(JSON.stringify({ message: "Algo salió mal" }));
//     }
//   }
//
//   if (url === "/" && method !== "GET") {
//     res.writeHead(405);
//     return res.end("Method Not Allowed");
//   }
//
//   res.writeHead(404);
//   res.end("Not Found");
// }
