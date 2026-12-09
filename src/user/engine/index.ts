import {
  LoginHandler,
  RegisterHandler,
  LogOutHandler,
  GetUserInfo,
} from "../index.ts";
import type { RequestWithBody } from "#middleware";
import type { ServerResponse } from "http";

export class UserEngine {
  static async getUserInfo(req: RequestWithBody, res: ServerResponse) {
    return GetUserInfo(req, res);
  }

  static async login(req: RequestWithBody, res: ServerResponse) {
    return LoginHandler(req, res);
  }

  static async register(req: RequestWithBody, res: ServerResponse) {
    return RegisterHandler(req, res);
  }

  static async logout(req: RequestWithBody, res: ServerResponse) {
    return LogOutHandler(req, res);
  }
}
