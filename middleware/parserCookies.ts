import { IncomingMessage, ServerResponse } from "node:http";

interface CustomRequest extends IncomingMessage {
  cookies?: Record<string, string>;
}

export const parseCookies = (
  req: CustomRequest,
  res: ServerResponse,
  next: () => void,
): void => {
  const rawCookies = req.headers.cookie?.split("; ") || [];

  req.cookies = rawCookies.reduce<Record<string, string>>((cookies, cookie) => {
    const [name, ...rest] = cookie.split("=");
    cookies[name] = decodeURIComponent(rest.join("="));
    return cookies;
  }, {});

  next();
};
