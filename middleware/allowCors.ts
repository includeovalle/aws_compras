const allowedOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

export async function allowCors(req, res, next) {
  const origin = req.headers.origin;
  const isAllowed = origin ? allowedOrigins.includes(origin) : false;

  if (isAllowed) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  } else if (!process.env.CORS_ORIGIN && origin) {
    // Fallback cómodo solo si no configuraste CORS_ORIGIN (p. ej. desarrollo local)
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }

  res.setHeader("Access-Control-Allow-Methods", "GET, POST, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  return next();
}
