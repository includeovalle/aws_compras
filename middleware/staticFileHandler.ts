import { createReadStream, existsSync } from "node:fs";
import path from "node:path";
import { parse as parseUrl } from "node:url";
import { getContentType } from "#utils";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isRunningTsDirectly = import.meta.url.endsWith(".ts");

const projectRoot = process.env.PROJECT_ROOT
  ? path.resolve(process.env.PROJECT_ROOT)
  : isRunningTsDirectly
    ? path.resolve(__dirname, "..")
    : path.resolve(__dirname, "../..");

export async function staticFileHandler(req, res, next) {
  const { pathname } = parseUrl(req.url);
  const filePath = path.join(
    projectRoot,
    "frontend",
    "dist",
    !pathname || pathname === "/" ? "index.html" : pathname,
  );
  const ext = path.extname(filePath);

  if (existsSync(filePath)) {
    const contentType = getContentType(filePath);
    res.setHeader("Content-Type", contentType);

    // ✅ Add Cache-Control headers for static assets
    if ([".css", ".js", ".woff2", ".png", ".jpg", ".svg"].includes(ext)) {
      res.setHeader("Cache-Control", "public, max-age=604800"); // 7 day
    }

    const fileStream = createReadStream(filePath);
    fileStream.pipe(res);
    fileStream.on("error", (err) => {
      console.error(err);
      res.statusCode = 500;
      res.end("Error reading file");
    });
  } else {
    next();
  }
}
