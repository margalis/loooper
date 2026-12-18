// Downloads the MediaPipe gesture model into public/models so the app can
// serve it itself (needed for offline use). Skips the download if it is already there.
// Usage: node scripts/fetch-model.mjs
// Testing only: set MODEL_SOURCE_URL to download from somewhere else.
import { existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const URL_ =
  process.env.MODEL_SOURCE_URL ||
  "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";
const MIN_BYTES = Number(process.env.MODEL_MIN_BYTES || 1024 * 1024);

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "public", "models");
const file = join(dir, "gesture_recognizer.task");

if (existsSync(file) && statSync(file).size > MIN_BYTES) {
  console.log("Model already present, skipping download.");
  process.exit(0);
}

try {
  mkdirSync(dir, { recursive: true });
  console.log(`Downloading ${URL_} ...`);
  const res = await fetch(URL_);
  if (!res.ok) throw new Error(`server answered ${res.status} ${res.statusText}`);
  const data = Buffer.from(await res.arrayBuffer());
  if (data.length <= MIN_BYTES) throw new Error(`file is only ${data.length} bytes, expected several MB`);
  // Write to a temp file first so a failed download never leaves a broken model behind.
  const tmp = file + ".part";
  writeFileSync(tmp, data);
  renameSync(tmp, file);
  console.log(`Saved ${(data.length / 1048576).toFixed(1)} MB to public/models/gesture_recognizer.task`);
} catch (err) {
  rmSync(file + ".part", { force: true });
  console.error(`\nCould not download the gesture model: ${err.message}`);
  console.error(`Download it by hand from:\n  ${URL_}\nand save it as:\n  ${file}`);
  process.exit(1);
}
