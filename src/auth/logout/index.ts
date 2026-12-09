// import { LoggerSingleton } from "#singleton";
// import { ServerResponse, IncomingMessage } from "http";
//
// export async function logOutHandler(req: IncomingMessage, res: ServerResponse) {
//   if (req.method !== "POST") {
//     res.writeHead(405);
//     return res.end("Method Not Allowed");
//   }
//
//   const isLocalhost = req.headers.host?.startsWith("localhost");
//   const commonCookieFlags = `HttpOnly; Path=/; Max-Age=0; SameSite=Strict${isLocalhost ? "" : "; Secure"}`;
//
//   res.writeHead(200, {
//     "Content-Type": "application/json",
//     "Set-Cookie": [
//       `access_token=; ${commonCookieFlags}`,
//       `refresh_token=; ${commonCookieFlags}`,
//     ],
//     //NOTA: si en algun momento necesitamos agregar cookies de terceros;
//     //ya sea para metricas o para lo que sea remover de la lista de abajo la palabra cookies
//     "Clear-Site-Data": '"cache", "cookies", "storage"',
//     // 🚫 Evita que el navegador cachee la propia respuesta de logout
//     "Cache-Control": "no-store, no-cache, must-revalidate, private",
//     Pragma: "no-cache",
//     Expires: "0",
//   });
//
//   LoggerSingleton.log({ message: "Se deslogueó un usuario 💺" });
//   res.end(JSON.stringify({ message: "Properly logged out" }));
// }
