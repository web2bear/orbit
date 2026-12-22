import {
  cpSync,
  existsSync,
  renameSync,
  writeFileSync,
  mkdirSync,
  readFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const out = "release/Orbit";
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
if (
  !existsSync(out + "/Orbit.exe") ||
  !existsSync(out + "/runtime-version") ||
  readFileSync(out + "/runtime-version", "utf8") !==
    pkg.devDependencies.electron
) {
  mkdirSync(out, { recursive: true });
  cpSync(dirname(require("electron")), out, {
    recursive: true,
    filter: (f) => !f.endsWith("default_app.asar"),
  });
  renameSync(join(out, "electron.exe"), join(out, "Orbit.exe"));
  writeFileSync(out + "/runtime-version", pkg.devDependencies.electron);
}
cpSync("dist", out + "/resources/app/dist", { recursive: true });
writeFileSync(out + "/resources/app/package.json", JSON.stringify(pkg));
