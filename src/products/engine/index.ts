import {
  // LoginHandler,
  RegisterHandler,
  BarcodeHandler,
  GetItemByBarcode,
  // LogOutHandler,
  // GetUserInfo,
} from "../index.ts";
import type { RequestWithBody } from "#middleware";
import type { ServerResponse } from "http";

export default class ProductsEngine {
  // static async getUserInfo(req: RequestWithBody, res: ServerResponse) {
  // return GetUserInfo(req, res);
  // }

  // static async login(req: RequestWithBody, res: ServerResponse) {
  // return LoginHandler(req, res);
  // }

  static async registerProduct(req: RequestWithBody, res: ServerResponse) {
    return RegisterHandler(req, res);
  }

  static async getItemByBarcode(req: RequestWithBody, res: ServerResponse) {
    return GetItemByBarcode(req, res);
  }
  static async barcode(req: RequestWithBody, res: ServerResponse) {
    return BarcodeHandler(req, res);
  }
}
