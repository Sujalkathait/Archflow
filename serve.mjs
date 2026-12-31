// Tiny static server for local development:  npm run dev
// Then open http://localhost:5173
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const port = Number(process.env.PORT || 5173);
createServer((_req, res) => {
  try {
    const html = readFileSync("index.html");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  } catch {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("index.html not found — run: npm run build");
  }
}).listen(port, () => {
  console.log(`ArchFlow running at http://localhost:${port}`);
});
