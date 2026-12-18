# Gesture Looper: offline/PWA work (context from chat, 18 Dec 2026)

## Project
- Local repo: `C:\Users\user\git\gesture-looper` (GitHub: margalis/loooper). Vite + TypeScript, MediaPipe hand tracking (`@mediapipe/tasks-vision` 0.10.21), Web Audio with `public/recorder-worklet.js`, IndexedDB autosave in `src/session/autosave.ts`.
- Goal: make the looper work without internet and be installable as a PWA. Also useful as portfolio evidence for offline web app work (service workers, storage, browser differences).

## What was found
- Only two things needed the internet, both in `src/handTracker.ts`: the MediaPipe WASM files (jsDelivr CDN) and the ~8 MB gesture model (storage.googleapis.com).
- No other external network calls in `src/` or `index.html`.

## What was changed (written to the repo folder)
- `src/handTracker.ts`: WASM and model now load from same-origin paths using `import.meta.env.BASE_URL` (`mediapipe/wasm`, `models/gesture_recognizer.task`). GPU-then-CPU fallback kept.
- `scripts/copy-mediapipe.mjs`: copies WASM from node_modules into `public/mediapipe/wasm`.
- `scripts/fetch-model.mjs`: downloads the model into `public/models/` (run via `npm run setup:offline`).
- `scripts/check-model.mjs`: `prebuild` fails with a clear message if the model is missing.
- `scripts/sw-template.js` and `vite.config.ts`: hand-written service worker, generated into `dist/sw.js` at build time with a hashed precache list. Required files fail install if missing; MediaPipe and model files are cached one by one so a missing model does not break install. Cache-first for precached files, network-first for navigation, Range requests answered from cache, old caches deleted on activate. Updates activate when all tabs close, or via `window.applyLooperUpdate()`.
- `public/manifest.webmanifest`, `public/icons/*`, `scripts/make-icons.py`: manifest and original generated icons.
- `src/registerSw.ts`: registers the worker in production over a secure context and requests persistent storage. Called from `src/main.ts` (two lines added).
- `src/storageInfo.ts`: storage quota helper, not wired in yet.
- `docs/OFFLINE-TESTING.md` and a README section: offline test checklist with a browser results table.
- `.gitignore`: node_modules, dist, `public/mediapipe/`, `public/models/*.task`, `.idea`.
- `vite.config.ts` uses `base: process.env.BASE_PATH ?? "/"` for GitHub Pages sub-paths.
- `.github/workflows/deploy.yml` (GitHub Pages deploy): the tools could not write to `.github`, so it was given as a file for the owner to add by hand. Pages source must be set to GitHub Actions.

## Verified so far
- `tsc --noEmit` and `npm run build` pass (tested with a dummy model file), also with `BASE_PATH=/gesture-looper/`.
- Headless Chrome with a dummy model: service worker registered and controlled the page, 14 cache entries, page reloaded offline, `audioWorklet.addModule` worked offline, Range request returned 206.

## Not verified
- Real model download (host was blocked in the sandbox), camera, MediaPipe inference offline, GPU-to-CPU fallback offline, install prompt, update flow, Firefox and Safari, the GitHub Actions workflow.

## Next steps
1. `npm run setup:offline` once with internet, then test the real app offline in Chrome, Firefox and Safari using `docs/OFFLINE-TESTING.md`.
2. Add `deploy.yml`, push, set Pages source to GitHub Actions, test install on a phone.
3. Run `git rm -r --cached .idea` (IDE files were staged). Check whether `src/Tests.java` belongs in the repo.
4. Optionally wire in `storageInfo.ts` (could replace the persist call in `registerSw.ts`) and add a visible "offline ready" or storage-full message.
5. Only add "offline PWA" to the CV or README after it is tested.
