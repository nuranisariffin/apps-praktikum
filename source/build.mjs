import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const out = await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: "es2020",
  write: false,
  loader: { ".docx": "binary", ".png": "dataurl", ".webp": "dataurl", ".html": "text" },
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = readFileSync("src/index.html", "utf8").replace("<script>/*APP*/</script>", () => `<script>${js}</script>`);
mkdirSync("dist", { recursive: true });
writeFileSync("dist/penjana-rph.html", html);
console.log("dist/penjana-rph.html", (html.length / 1024).toFixed(0) + " KB");
