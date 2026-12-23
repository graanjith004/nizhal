// Builds web/try/public/index.html: one self-contained file, the page plus the
// bundled agent core. Run from the repo root:  node web/try/build.mjs
// Needs network once to fetch esbuild through npx (pinned version).
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "public");
mkdirSync(out, { recursive: true });
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const js = execFileSync(npx, ["--yes", "esbuild@0.24.2", join(here, "src", "main.ts"), "--bundle", "--format=iife", "--platform=browser", "--target=es2020", "--minify", "--legal-comments=none", "--tsconfig-raw={}"], { encoding: "utf8", shell: process.platform === "win32" });
if (js.includes("</script")) throw new Error("bundle contains </script>");
const html = readFileSync(join(here, "index.template.html"), "utf8").replace("/*BUNDLE*/", () => js);
writeFileSync(join(out, "index.html"), html);
console.log(`wrote ${join(out, "index.html")} (${Buffer.byteLength(html)} bytes)`);
