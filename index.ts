import http from "node:http";
import { PORT } from "#config";
import {
  allowCors,
  apiHandler,
  jsonParser,
  parseCookies,
  sessionGatedView,
  sessionHandler,
  setSecurityHeaders,
  staticFileHandler,
} from "#middleware";

// Setup middleware chain
const middlewares = [
  allowCors,
  setSecurityHeaders,
  parseCookies,
  sessionHandler,
  sessionGatedView,
  staticFileHandler,
  jsonParser,
  apiHandler,
];

// Server logic
const server = http.createServer(async (req, res) => {
  let i = 0;

  const next = async () => {
    const mw = middlewares[i++];
    if (mw) {
      await mw(req, res, next);
    } else {
      res.statusCode = 404;
      res.end("Not Found");
    }
  };

  try {
    await next();
  } catch (err) {
    console.error(err);
    res.statusCode = 500;
    res.end("Internal Server Error");
  }
});

server.listen(PORT, () => {
  console.log(`server running on port ${PORT}`);
});
