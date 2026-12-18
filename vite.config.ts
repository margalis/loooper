import { defineConfig, type Plugin } from "vite";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

// BASE_PATH is set by CI for GitHub Pages sub-path deploys (e.g. "/gesture-looper/").
const base = process.env.BASE_PATH ?? "/";

// Files that must be cached for the install to succeed. Everything else in dist/ listed under
// OPTIONAL_PREFIXES is cached in a separate, non-fatal step (the model may be missing in some builds).
const OPTIONAL_PREFIXES = ["models/", "mediapipe/"];

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

// Tiny plugin: after the build, list every file in dist/ and write dist/sw.js
// from sw-template.js, filling in the file list and a hash of all file contents.
function serviceWorkerPlugin(): Plugin {
  let outDir = "dist";
  let root = process.cwd();
  return {
    name: "gesture-looper-sw",
    apply: "build",
    configResolved(cfg) {
      root = cfg.root;
      outDir = resolve(cfg.root, cfg.build.outDir);
    },
    closeBundle: {
      order: "post",
      handler() {
        const files = walk(outDir)
          .map((f) => relative(outDir, f).split("\\").join("/"))
          .filter((f) => f !== "sw.js" && !f.endsWith(".map"))
          .sort();
        const hash = createHash("sha256");
        for (const f of files) {
          hash.update(f);
          hash.update(readFileSync(join(outDir, f)));
        }
        const version = hash.digest("hex").slice(0, 12);
        const isOptional = (f: string) => OPTIONAL_PREFIXES.some((p) => f.startsWith(p));
        // "./" stands for the app root (index.html); all URLs are relative to the SW location (= base).
        const required = files.map((f) => (f === "index.html" ? "./" : f)).filter((f) => !isOptional(f));
        const optional = files.filter(isOptional);
        const template = readFileSync(resolve(root, "scripts/sw-template.js"), "utf8");
        const sw = template
          .replace("__VERSION__", version)
          .replace("__REQUIRED__", JSON.stringify(required, null, 2))
          .replace("__OPTIONAL__", JSON.stringify(optional, null, 2));
        writeFileSync(join(outDir, "sw.js"), sw);
        console.log(`[sw] wrote sw.js version ${version}: ${required.length} required, ${optional.length} optional files`);
      },
    },
  };
}

export default defineConfig({
  base,
  plugins: [serviceWorkerPlugin()],
});
