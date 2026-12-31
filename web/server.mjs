import { createServer, request } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";

const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".html": "text/html",
};
createServer(async (req, res) => {
  if (req.url.startsWith("/api/")) {
    const proxy = request(
      {
        hostname: "api",
        port: 8000,
        path: req.url,
        method: req.method,
        headers: {
          "content-type": req.headers["content-type"] || "application/json",
        },
      },
      (upstream) => {
        res.writeHead(upstream.statusCode, upstream.headers);
        upstream.pipe(res);
      },
    );
    proxy.on("error", () => res.writeHead(502).end());
    req.pipe(proxy);
    return;
  }
  const path = req.url === "/" ? "/index.html" : req.url;
  if (!/^\/(assets\/)?[\w-]+\.(html|js|css|woff2)$/.test(path))
    return res.writeHead(404).end();
  try {
    const content = await readFile("dist" + path);
    res.writeHead(200, { "content-type": types[extname(path)] }).end(content);
  } catch {
    res.writeHead(404).end();
  }
}).listen(3000, "0.0.0.0");
