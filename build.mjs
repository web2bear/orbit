import { build } from "esbuild";
import { copyFileSync } from "node:fs";
await build({
  entryPoints: ["src/main.ts", "src/preload.ts"],
  bundle: true,
  external: ["electron"],
  platform: "node",
  outdir: "dist",
  outExtension: { ".js": ".cjs" },
});
await build({
  entryPoints: ["src/renderer/editor.ts"],
  bundle: true,
  platform: "browser",
  outfile: "dist/editor.js",
  loader: { ".glsl": "text" },
});
for (const f of ["index.html", "style.css"])
  copyFileSync("src/renderer/" + f, "dist/" + f);
