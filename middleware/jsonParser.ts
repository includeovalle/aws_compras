import { ServerResponse, IncomingMessage } from "node:http";

export interface RequestWithBody<
  T = Record<string, any>,
> extends IncomingMessage {
  body?: T;
  cookies?: Record<string, string>;
  session?: {
    user: {
      id: string;
      [key: string]: any;
    } | null;
  };
}

export async function jsonParser(
  req: RequestWithBody,
  res: ServerResponse,
  next: () => Promise<void>,
): Promise<void> {
  const contentType = req.headers["content-type"] || "";

  if (contentType.includes("application/json")) {
    let body = "";

    try {
      for await (const chunk of req) {
        body += chunk;
      }
      req.body = JSON.parse(body || "{}");
    } catch {
      res.statusCode = 400;
      res.setHeader("Content-Type", "application/json");
      return void res.end(JSON.stringify({ error: "Invalid JSON" }));
    }
  }

  await next();
}
