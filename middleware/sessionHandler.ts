import { IncomingMessage, ServerResponse } from "node:http";
import { TokenService } from "#src";

export interface SessionHeaders extends IncomingMessage {
  cookies?: Record<string, string>;
  session?: {
    user: Record<string, any> | null;
  };
}

export const sessionHandler = (
  req: SessionHeaders,
  res: ServerResponse,
  next: () => void,
): void => {
  const accessToken = req.cookies?.access_token;
  const refreshToken = req.cookies?.refresh_token;
  req.session = { user: null };

  const clearCookies = [
    "access_token=; HttpOnly; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax",
    "refresh_token=; HttpOnly; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax",
  ];

  let cookiesToSet: string[] = [];

  if (accessToken) {
    try {
      req.session.user = TokenService.verify(accessToken);
      return next(); // ✅ Valid access token
    } catch (err) {
      console.log("[sessionHandler] Access token invalid:", err.message);
      cookiesToSet.push(...clearCookies);
    }
  }

  if (refreshToken) {
    try {
      const decoded = TokenService.verifyRefresh(refreshToken);
      const { iat, exp, ...user } = decoded;

      const newAccess = TokenService.sign(user);
      const newRefresh = TokenService.signRefresh(user);

      const refreshedCookies = TokenService.getAuthCookies(
        newAccess,
        newRefresh,
      );
      cookiesToSet.push(...refreshedCookies);

      req.session.user = user;

      res.setHeader("Set-Cookie", cookiesToSet);
      return next(); // ✅ Valid refresh token
    } catch (err) {
      console.log("[sessionHandler] Refresh token invalid:", err.message);
      cookiesToSet.push(...clearCookies);
    }
  } else {
    console.log("[sessionHandler] No refresh token provided.");
    cookiesToSet.push(...clearCookies);
  }

  res.setHeader("Set-Cookie", cookiesToSet);
  next(); // ❌ Neither access nor refresh token worked — user remains logged out
};
