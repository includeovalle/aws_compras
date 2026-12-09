import jwt from "jsonwebtoken";
import { JWT_KEY, JWT_REFRESH_KEY } from "#config";
import { LoggerSingleton } from "#singleton";

export default class TokenService {
  private static key = JWT_KEY;
  private static refreshKey = JWT_REFRESH_KEY;
  private static expiresIn = 300; //5 mins
  private static refreshExpiresIn = 604800; //7 dias

  static sign(payload: object): string {
    LoggerSingleton.logInfo({
      message: "El token ha firmado",
      variables: payload,
    });
    return jwt.sign(payload, this.key, { expiresIn: this.expiresIn }); // works fine with number
  }

  static verify<T extends object = jwt.JwtPayload>(token: string): T {
    LoggerSingleton.loginSuccess({ message: "Verifying access token..." });
    return jwt.verify(token, this.key) as T;
  }

  static signRefresh(payload: object): string {
    LoggerSingleton.loginSuccess({
      message: "[TokenService] Signing refresh token...",
    });
    return jwt.sign(payload, this.refreshKey, {
      expiresIn: this.refreshExpiresIn,
    });
  }

  static verifyRefresh<T extends object = jwt.JwtPayload>(token: string): T {
    LoggerSingleton.loginSuccess({ message: "Verifying refresh token..." });
    return jwt.verify(token, this.refreshKey) as T;
  }

  static refresh(token: string): string | null {
    try {
      const { iat, exp, ...rest } = this.verifyRefresh(token);
      return this.sign(rest);
    } catch (err) {
      LoggerSingleton.log({
        message: "[TokenService] Failed to refresh token:",
        variables: { err },
      });
      return null;
    }
  }

  static getAuthCookies(accessToken: string, refreshToken: string): string[] {
    const baseOpts = `HttpOnly; Path=/; SameSite=Strict`;
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";

    return [
      `access_token=${accessToken}; ${baseOpts}; Max-Age=${this.expiresIn}${secure}`,
      `refresh_token=${refreshToken}; ${baseOpts}; Max-Age=${this.refreshExpiresIn}${secure}`,
    ];
  }
}
