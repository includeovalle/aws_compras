// import { loginHandler, registerHandler, logOutHandler } from "../index.ts";
// import type { MaestroRegisterInput } from "../types.ts";
// import type { RequestWithBody } from "#middleware";
// import { TokenService } from "#src";
// import type { ServerResponse } from "http";
//
// export class AuthEngine {
//   static async login(req: RequestWithBody, res: ServerResponse) {
//     return loginHandler(req, res);
//   }
//
//   static async register(req: RequestWithBody<any>, res: ServerResponse) {
//     return registerHandler(req as RequestWithBody<MaestroRegisterInput>, res);
//   }
//
//   static async logout(req: RequestWithBody, res: ServerResponse) {
//     return logOutHandler(req, res);
//   }
//
//   static async sign(req: RequestWithBody, res: ServerResponse): Promise<void> {
//     const { id, email, role } = req.body;
//     const token = TokenService.sign({ id, email, role });
//     const refreshToken = TokenService.signRefresh({ id, email, role });
//     res.end(JSON.stringify({ token: token, refresh: refreshToken }));
//   }
// }
