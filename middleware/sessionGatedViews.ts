import path from "node:path";
import { LoggerSingleton } from "#singleton";
import { USERS } from "../db/user.constants.ts";
import type { SessionHeaders } from "#middleware";

// Routes that require login
const gatedRoutes = ["/registrar-productos", "/analizar"];

const roleBasedAccess: Record<string, string[]> = {
  "/registrar-productos": [USERS.user],
  "/analizar": [USERS.user],
  // '/ejercicios': [USERS.teacher, USERS.principal, USERS.admin],
  // '/equipos': [USERS.teacher, USERS.principal, USERS.admin],
  // '/foro': [USERS.student, USERS.teacher],
  // '/admin': [USERS.principal],
};

function isGatedRoute(pathname: string): boolean {
  return gatedRoutes.some((route) => {
    return pathname === route || pathname.startsWith(`${route}/`);
  });
}

function isRoleAllowed(pathname: string, role: string): boolean {
  for (const route in roleBasedAccess) {
    if (pathname === route || pathname.startsWith(`${route}/`)) {
      return roleBasedAccess[route].includes(role);
    }
  }
  return false;
}

export async function sessionGatedView(req: SessionHeaders, res, next) {
  const { method, session } = req;
  const urlObj = new URL(req.url!, `http://${req.headers.host}`);
  const originalPath = urlObj.pathname;
  const pathname = originalPath.replace(/\/index\.html$/, "") || "/";

  // Preserve original query parameters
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

  // Redirect authenticated users from root to registrar-productos
  if ((pathname === "/" || pathname === "/index.html") && session?.user) {
    LoggerSingleton.log({
      message: `Redirecting authenticated user from / to /registrar-productos`,
      variables: session,
    });

    res.writeHead(302, {
      Location: `/registrar-productos/index.html${currentParams}`,
    });

    return res.end();
  }

  // Redirect folder routes to their index.html
  if (
    pathname !== "/" &&
    !originalPath.endsWith("/index.html") &&
    !path.extname(originalPath)
  ) {
    LoggerSingleton.logInfo({
      message: `Redirecting folder route: ${originalPath} to ${pathname}/index.html`,
    });

    res.writeHead(302, {
      Location: `${pathname}/index.html${currentParams}`,
    });

    return res.end();
  }

  if (isGatedRoute(pathname)) {
    if (!session?.user) {
      LoggerSingleton.log({
        message: `Blocked unauthenticated access to: ${pathname}`,
      });

      res.writeHead(302, {
        Location: `/index.html${currentParams}`,
      });

      return res.end("Forbidden");
    }

    const userRole = session.user.role;

    if (!isRoleAllowed(pathname, userRole)) {
      LoggerSingleton.log({
        message: `Role "${userRole}" denied for route: ${pathname}`,
      });

      res.writeHead(403, {
        Location: `/index.html${currentParams}`,
      });

      return res.end("Access denied");
    }
  }

  // Let staticFileHandler handle the file
  return next();
}
