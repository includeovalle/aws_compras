import { ServerResponse } from "node:http";
import type { RequestWithBody } from "#middleware";
import { UserEngine, ProductsEngine, StoresEngine, TeamsEngine } from "#src";

export async function apiHandler(
  req: RequestWithBody,
  res: ServerResponse,
  next: () => Promise<void>,
) {
  const originalUrl = req.url || "/";
  const pathname = originalUrl.split("?")[0].trim().toLowerCase();
  const queryString = originalUrl.includes("?")
    ? originalUrl.slice(originalUrl.indexOf("?"))
    : "";

  req.url = "/" + queryString;

  switch (pathname) {
    case "/api/teams/register":
      return TeamsEngine.registerTeam(req, res);
    case "/api/get-item-by-barcode":
      return ProductsEngine.getItemByBarcode(req, res);

    case "/api/registro-articulos":
      return ProductsEngine.registerProduct(req, res);

    case "/api/registro-barcode":
      return ProductsEngine.barcode(req, res);

    case "/api/registro-tienda":
      return StoresEngine.register(req, res);

    case "/api/delete-tienda":
      return StoresEngine.delete(req, res);

    case "/api/get-tiendas":
      return StoresEngine.getByUserId(req, res);

    case "/api/user/public":
      return UserEngine.getUserInfo(req, res);

    case "/api/user/login":
      return UserEngine.login(req, res);
    //
    case "/api/register":
      return UserEngine.register(req, res);
    //
    case "/api/user/logout":
      return UserEngine.logout(req, res);

    default:
      return next();
  }
}
