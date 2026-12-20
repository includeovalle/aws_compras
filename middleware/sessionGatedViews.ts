import path from "node:path";
import { LoggerSingleton } from "#singleton";
import { USERS } from "../db/user.constants.ts";
import type { SessionHeaders } from "#middleware";

const roleBasedAccess: Record<string, string[]> = {
  "/registrar-productos": [USERS.user],
  "/equipos": [USERS.user],
  "/analizar": [USERS.user],
};

function getMatchingRoleRule(pathname: string): string[] | undefined {
  // Match most specific (longest) route prefix first
  const matchingRoute = Object.keys(roleBasedAccess)
    .sort((a, b) => b.length - a.length)
    .find((route) => pathname === route || pathname.startsWith(`${route}/`));

  return matchingRoute ? roleBasedAccess[matchingRoute] : undefined;
}

function redirect(
  res: { writeHead: Function; end: Function },
  location: string,
) {
  res.writeHead(302, { Location: location });
  return res.end();
}

export async function sessionGatedView(req: SessionHeaders, res, next) {
  const { method, session } = req;
  const host = req.headers.host || "localhost";
  const urlObj = new URL(req.url || "/", `http://${host}`);
  const originalPath = urlObj.pathname;
  const normalizedPath = originalPath.replace(/\/+$/, "") || "/";
  const pathname = normalizedPath.replace(/\/index\.html$/, "") || "/";
  const currentParams = urlObj.search;

  if (pathname.startsWith("/api/")) return next();

  LoggerSingleton.logInfo({
    message: `View access attempt: ${method} ${originalPath}`,
  });

  if (method !== "GET" && method !== "HEAD") {
    LoggerSingleton.logInfo({
      message: `Blocked non-GET method: ${method}`,
    });
    res.statusCode = 405;
    return res.end("Method Not Allowed");
  }

  // Root redirect for authenticated users
  if (pathname === "/" && session?.user) {
    LoggerSingleton.logInfo({
      message: `Redirecting authenticated user ${session.user.id ?? ""} from / to /registrar-productos`,
    });
    return redirect(res, `/registrar-productos/index.html${currentParams}`);
  }

  // Auth & RBAC checks BEFORE folder/index.html redirects
  const allowedRoles = getMatchingRoleRule(pathname);
  if (allowedRoles) {
    if (!session?.user) {
      LoggerSingleton.logInfo({
        message: `Blocked unauthenticated access to: ${pathname}`,
      });
      return redirect(res, `/index.html${currentParams}`);
    }

    const userRole = session.user.role;
    if (!allowedRoles.includes(userRole)) {
      LoggerSingleton.logInfo({
        message: `Role "${userRole}" denied for route: ${pathname}`,
      });
      return redirect(res, `/index.html${currentParams}`);
    }
  }

  // Redirect folder routes to their index.html
  if (
    pathname !== "/" &&
    !originalPath.endsWith("/index.html") &&
    !path.extname(originalPath)
  ) {
    const target = `${pathname}/index.html${currentParams}`;
    LoggerSingleton.logInfo({
      message: `Redirecting folder route: ${originalPath} to ${target}`,
    });
    return redirect(res, target);
  }

  return next();
}
