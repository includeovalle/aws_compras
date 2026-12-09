import { PassThrough } from "stream";
import { ServerResponse, IncomingMessage } from "node:http";
import type { RequestWithBody } from "#middleware";
import { DBWrite } from "#db";
import { users } from "#db/schema";
import { eq } from "drizzle-orm";
import { Socket } from "node:net";

function createFakeSocket(): Socket {
  const stream = new PassThrough();
  return Object.assign(stream, {
    destroySoon() {},
    connect() {
      return stream;
    },
    resetAndDestroy() {},
    setTimeout() {
      return stream;
    },
    // Add other optional socket methods as needed
  }) as unknown as Socket;
}

export const TEST_EMAIL = "route-user-test@example.com";
export const newUser = {
  nombre: "Carlos",
  password: "securePass123",
};

export const makeMockRequest = (
  bodyObj: object,
  url?: string,
  headers: Record<string, string> = {},
): RequestWithBody => {
  const body = JSON.stringify(bodyObj);
  const stream = new PassThrough();
  stream.end(body);

  const mock = Object.assign(stream, {
    method: "POST",
    url,
    headers: {
      "content-type": "application/json",
      "content-length": Buffer.byteLength(body).toString(),
      ...headers,
    },
    body: bodyObj,
  });

  return mock as unknown as RequestWithBody;
};

export type MockServerResponse = ServerResponse & {
  body?: string;
  headers?: any;
};

export const makeMockResponse = (label = ""): MockServerResponse => {
  const mockReq = new IncomingMessage(createFakeSocket());
  mockReq.method = "POST";

  const res = new ServerResponse(mockReq) as MockServerResponse; // 👈 Casteas aquí

  res.write = (chunk: any) => {
    process.stdout.write(`${label}${chunk}`);
    return true;
  };

  const originalWriteHead = res.writeHead.bind(res);
  res.writeHead = (status: number, headers?: any) => {
    res.headers = headers; // Ya no necesitas "as any"
    return originalWriteHead(status, headers);
  };

  const originalEnd = res.end.bind(res);
  res.end = (...args: any[]) => {
    if (typeof args[0] === "string") res.body = args[0];
    originalEnd(...args);
    return res;
  };

  return res;
};

export const cleanupUser = async (nombre: string) => {
  await DBWrite.delete(users).where(eq(users.nombre, nombre));
};
