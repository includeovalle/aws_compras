import { ServerResponse, IncomingMessage } from "node:http";

export function setSecurityHeaders(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
) {
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' https://carlosraul.am/",
      "style-src 'self' https://carlosraul.am/ 'unsafe-inline'",
      "connect-src 'self'",
      "img-src 'self' data:",
      "font-src 'self' https://carlosraul.am/",
      "object-src 'none'",
      "frame-ancestors 'none'",
    ].join("; "),
  );

  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  next();
}
