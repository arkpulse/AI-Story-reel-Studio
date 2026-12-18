/**
 * Tiny local proxy — the ONLY reason this exists is that browsers
 * block direct cross-origin calls to api.json2video.com (CORS).
 * This forwards requests server-side, where CORS doesn't apply,
 * so the key still never leaves your machine.
 *
 * Run:  node proxy.js
 * Then open index.html normally (double-click, or a local static
 * server) — it already points at http://localhost:8787.
 *
 * No npm install needed — uses only Node's built-in https module.
 */
const http = require("http");
const https = require("https");

const PORT = 8787;
const TARGET_HOST = "api.json2video.com";

const server = http.createServer((req, res) => {
  // CORS headers so the page (served from any local origin) can call this proxy.
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-api-key");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (!req.url.startsWith("/api/json2video/")) {
    res.writeHead(404);
    res.end("Not found. Expected path starting with /api/json2video/");
    return;
  }

  const targetPath = req.url.replace("/api/json2video", "");

  let body = [];
  req.on("data", chunk => body.push(chunk));
  req.on("end", () => {
    body = Buffer.concat(body);

    const proxyReq = https.request(
      {
        hostname: TARGET_HOST,
        path: targetPath,
        method: req.method,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": req.headers["x-api-key"] || "",
          "Content-Length": body.length,
        },
      },
      proxyRes => {
        res.writeHead(proxyRes.statusCode, { "Content-Type": proxyRes.headers["content-type"] || "application/json" });
        proxyRes.pipe(res);
      }
    );

    proxyReq.on("error", err => {
      res.writeHead(502);
      res.end(JSON.stringify({ error: "Proxy request failed: " + err.message }));
    });

    if (body.length) proxyReq.write(body);
    proxyReq.end();
  });
});

server.listen(PORT, () => {
  console.log(`Proxy running at http://localhost:${PORT} -> forwards to https://${TARGET_HOST}`);
});
