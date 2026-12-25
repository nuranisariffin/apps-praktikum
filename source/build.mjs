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
// Backdrops for Game PdP are a separate file, so that the app itself opens quickly on a phone. Publish it next to index.html.
const bg = await build({ entryPoints: ["src/game-bg.js"], bundle: true, format: "esm", write: false, loader: { ".webp": "dataurl" } });
const latar = JSON.stringify((await import("data:text/javascript;base64," + Buffer.from(bg.outputFiles[0].text).toString("base64"))).default);
writeFileSync("dist/game-latar.json", latar);
console.log("dist/game-latar.json", (latar.length / 1024).toFixed(0) + " KB");
console.log("dist/penjana-rph.html", (html.length / 1024).toFixed(0) + " KB");
