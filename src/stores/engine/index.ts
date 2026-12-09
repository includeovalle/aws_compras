import {
  RegisterStoreHandler,
  GetByUserId,
  DeleteStoreHandler,
} from "../index.ts";
import type { RequestWithBody } from "#middleware";
import type { ServerResponse } from "http";

export default class StoresEngine {
  static async register(req: RequestWithBody, res: ServerResponse) {
    return RegisterStoreHandler(req, res);
  }

  static async delete(req: RequestWithBody, res: ServerResponse) {
    return DeleteStoreHandler(req, res);
  }

  static async getByUserId(req: RequestWithBody, res: ServerResponse) {
    return GetByUserId(req, res);
  }
}
