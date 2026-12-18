// Copies MediaPipe's WASM files from node_modules into public/mediapipe/wasm
// so the app can load them from its own site (needed for offline use).
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const to = join(root, "public", "mediapipe", "wasm");

if (!existsSync(from)) {
  console.error(`Could not find ${from}\nRun "npm install" first.`);
  process.exit(1);
}

mkdirSync(to, { recursive: true });
cpSync(from, to, { recursive: true });
console.log(`Copied ${readdirSync(from).length} MediaPipe WASM files to public/mediapipe/wasm`);
