export async function allowCors(req, res, next) {
  res.setHeader("Access-Control-Allow-Origin", "https://carlosraul.am/");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  // Handle preflight requests
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  next();
}
