// Fails the build with a helpful message if the gesture model is missing.
import { existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const file = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "models", "gesture_recognizer.task");
if (!existsSync(file) || statSync(file).size < 1024 * 1024) {
  console.error('\nThe gesture model is missing: public/models/gesture_recognizer.task\nRun "npm run setup:offline" (needs internet once), then build again.\n');
  process.exit(1);
}
