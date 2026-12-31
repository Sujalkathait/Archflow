// Builds ArchFlow into ONE self-contained index.html (JS + CSS + font all
// inlined), so the app runs by double-clicking the file — no server needed.
//
//   npm install   (once)
//   npm run build (regenerates index.html from src/)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";

const tmp = mkdtempSync(join(tmpdir(), "archflow-build-"));

// 1. Compile Tailwind CSS (src/theme.css -> plain CSS).
const cssOut = join(tmp, "app.css");
execFileSync(
  join("node_modules", ".bin", process.platform === "win32" ? "tailwindcss.cmd" : "tailwindcss"),
  ["-i", "src/theme.css", "-o", cssOut, "--minify"],
  { stdio: "inherit" },
);
const css = readFileSync(cssOut, "utf8");

// 2. Bundle the React app. The handwritten font is inlined as a data URL.
const result = await build({
  entryPoints: ["src/main.tsx"],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  target: ["es2022"],
  loader: { ".woff2": "dataurl", ".svg": "dataurl", ".png": "dataurl", ".css": "empty" },
  define: { "process.env.NODE_ENV": '"production"' },
});
const js = result.outputFiles[0].text.replaceAll("</script", "<\\/script");

// 3. Brand icons inlined as data URIs, so the favicon works offline /
//    file:// before any JS runs (brand.tsx re-points them at runtime too).
const dataUri = (file, mime) => {
  // PNG assets are stored as base64 data-URI text modules (*-png.ts) so the
  // repo snapshot stays UTF-8; extract the data URI from the module source.
  if (file.endsWith(".png")) {
    const src = readFileSync(join("src", "assets", file.replace(/\.png$/, "-png.ts")), "utf8");
    const parts = [...src.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
    return parts.join("");
  }
  return `data:${mime};base64,${readFileSync(join("src", "assets", file)).toString("base64")}`;
};
const faviconSvg = dataUri("favicon.svg", "image/svg+xml");
const favicon32 = dataUri("favicon-32.png", "image/png");
const favicon16 = dataUri("favicon-16.png", "image/png");
const appleTouch = dataUri("apple-touch-icon.png", "image/png");

// 4. Assemble the single file.
const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="light dark" />
    <meta name="description" content="ArchFlow is a diagram studio for HLD/architecture, ER, class, sequence and flowchart diagrams — with a 3D icon library, motion arrows, Play Flow and HD video export. Design systems. Draw the flow." />
    <meta name="application-name" content="ArchFlow" />
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0e1116" />
    <meta name="theme-color" content="#0f766e" />
    <link rel="icon" type="image/svg+xml" href="${faviconSvg}" data-archflow-brand="svg" />
    <link rel="icon" type="image/png" sizes="32x32" href="${favicon32}" data-archflow-brand="png32" />
    <link rel="icon" type="image/png" sizes="16x16" href="${favicon16}" data-archflow-brand="png16" />
    <link rel="apple-touch-icon" sizes="180x180" href="${appleTouch}" data-archflow-brand="apple" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="ArchFlow" />
    <meta property="og:title" content="ArchFlow — Design systems. Draw the flow." />
    <meta property="og:description" content="Draw HLD/architecture, ER, class, sequence and flowchart diagrams with motion arrows, Play Flow and HD video export." />
    <meta property="og:image" content="${appleTouch}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="ArchFlow — Design systems. Draw the flow." />
    <meta name="twitter:description" content="Draw HLD/architecture, ER, class, sequence and flowchart diagrams with motion arrows, Play Flow and HD video export." />
    <meta name="twitter:image" content="${appleTouch}" />
    <title>ArchFlow — Design systems. Draw the flow.</title>
    <style>${css}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>${js}</script>
  </body>
</html>
`;
writeFileSync("index.html", html);
console.log(`Built index.html (${(html.length / 1024).toFixed(0)} KB, single file)`);
