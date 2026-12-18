# Offline testing checklist

Nothing here is a claim that offline works. Each item is a test: run it, then write pass / fail and a note in the results table at the end. Test on the **deployed HTTPS site** (GitHub Pages) and also on `npm run build && npm run preview` locally. Service workers and the camera need HTTPS or localhost.

Tip: use a fresh browser profile (or Incognito/Private for a first look) so old caches do not hide problems. Private windows often clear storage on close, so do the autosave and eviction checks in a normal profile.

## 0. Before you start

- [ ] `npm run setup:offline` was run before the build (the hand model file exists in `dist/models/`).
- [ ] Use headphones (the mic is recorded raw).
- [ ] Note browser name and version, OS, and device.

## 1. First load, online

1. Open the site with the network on. Click "Start camera and microphone" and allow both.
2. Wait about 10 seconds, then reload once so the service worker controls the page.
3. Check the service worker:
   - Chrome/Edge: DevTools > Application > Service Workers: status "activated and running", and the page is "controlled".
   - Firefox: `about:debugging#/runtime/this-firefox` > Service Workers, or DevTools > Application.
   - Safari: Develop > Service Workers (enable the Develop menu in Settings > Advanced).
4. Check Cache Storage (DevTools > Application > Cache Storage, Safari: Storage tab). Look for: the page, JS/CSS, `recorder-worklet.js`, the MediaPipe `.wasm` and loader `.js` files, and `gesture_recognizer.task`. Write down anything missing.
5. Note the cache size (Application > Storage shows usage).

## 2. Offline reload

Do each method you can; they can behave differently.

- [ ] DevTools > Network > "Offline", then reload. The app shell appears.
- [ ] Real offline: turn on airplane mode / unplug network, close the tab, reopen the site from the address bar or bookmark.
- [ ] Close the whole browser, go offline, start it, open the site.
- [ ] Open a sub-path or a URL with a query string offline (for example `?x=1`). Does it load?
- Record the visible errors and any red lines in the Console.

## 3. Camera and microphone offline

- [ ] Offline, click "Start camera and microphone". Does the permission prompt appear or is the earlier permission remembered?
- [ ] The camera picture shows (the camera does not need the internet).
- [ ] Microphone level moves when you speak.
- [ ] Safari / iOS: permission may be asked again on every visit; note how often.

## 4. Hand tracking offline

- [ ] With the network off, hold up a hand: skeleton lines are drawn.
- [ ] Make Victory and thumbs up: the commands fire.
- [ ] Network tab (while offline) shows no failed requests to other domains (for example a CDN or Google storage). Any failed request means something is not bundled.
- [ ] Reload offline once more and repeat, to prove the WASM and model come from cache, not from memory.

## 5. GPU delegate falling back to CPU

The app may try the GPU first and use the CPU if that fails.

- [ ] Note in the Console which delegate was used online and offline (look for a message, or the FPS).
- [ ] Test on a machine or browser where WebGL/GPU is blocked or weak (Chrome: `chrome://flags` disable hardware acceleration, or a VM). Hand tracking should still work, only slower.
- [ ] Check that the fallback does not try to download something extra while offline.

## 6. Recording and autosave offline

- [ ] Offline, record a loop (Victory or key **R**). Count-in, recording, and playback are in time.
- [ ] Add a second layer, a drum take, a synth take.
- [ ] Wait 3 seconds. DevTools > Application > IndexedDB: an autosave entry exists.
- [ ] Reload (still offline), press **Restore autosave**: layers come back.
- [ ] Save session: the zip downloads offline.
- [ ] Load session from that zip offline.

## 7. Update flow after a new deploy

1. With the old version cached, push a visible change (for example edit a heading) and wait for the deploy.
2. Open the site online. Note: does the old version show first, and when does the new one appear (next reload? after closing all tabs? a prompt)?
3. After the update, DevTools > Cache Storage: the old cache name is gone, only the new one remains.
4. Big files (WASM, model) are not downloaded again if they did not change (Network tab shows "from ServiceWorker" or none).
5. Go offline and reload: the new version works.
6. Try the case where you update while a loop is recording or sitting unsaved. Does the page reload under you? (Unsaved layers must not be lost.)

## 8. Storage cleared by the user

- [ ] Online: DevTools > Application > Storage > "Clear site data". Reload. The app downloads everything again and works.
- [ ] Offline: clear site data, then reload while offline. Expected: the page cannot load at all (browser's own offline error). Note exactly what you see.
- [ ] Partial clearing: delete only the Cache Storage entries, then go offline and reload while the service worker is still registered. Does the app show a clear message about the missing files, or a blank page or silent failure?
- [ ] Delete only the model file from the cache, go offline, start the camera. Is there a clear problem message about hand tracking? (Keyboard controls should still work.)
- [ ] Clear only IndexedDB: Restore autosave should say there is nothing to restore.

## 9. Low storage and quota

- [ ] Note usage and quota on the page or in Application > Storage.
- [ ] Chrome DevTools > Application > Storage: tick "Simulate custom storage quota" and set a tiny value (for example 5 MB). Reload and install again. What happens when caching the model fails? Is there an error message?
- [ ] Fill the quota with a long recording (several layers at 8 bars) and watch the autosave: does it fail quietly or show a message?
- [ ] Is persistent storage granted (`navigator.storage.persisted()` in the Console)? Note it per browser; Chrome decides itself, Firefox asks.
- [ ] The model is roughly several MB and the WASM several more; check the total cache against what the device allows (especially phones).

## 10. Safari's 7-day eviction

Safari (and iOS browsers, which all use WebKit) may delete script-written storage (IndexedDB, Cache Storage, service worker registration) after 7 days of no use for sites **not added to the Home Screen**. This is documented by WebKit; you cannot see it in a quick test, so test it like this:

- [ ] Visit the site in Safari (not installed), record a loop so an autosave exists. Write down the date.
- [ ] Do not open the site for 8 or more days. Then open it online: are the autosave, caches and service worker still there?
- [ ] Repeat with the site added to the Home Screen (iOS: Share > Add to Home Screen). Eviction should not apply there, but verify instead of assuming.
- [ ] Offline after 8 days: does it open? If not, note the browser's error.
- Because of this, tell users to **Save session** (zip) for anything they want to keep. Autosave is a convenience, not a backup.

## 11. Install flow

### Chrome / Edge desktop
- [ ] Install icon appears in the address bar (or menu > Install). Install it.
- [ ] The app opens in its own window with the right name and icon.
- [ ] Offline, launch the installed app from the OS.

### Firefox desktop
- [ ] Firefox desktop does not install PWAs (as of the versions you test; check). Note whether offline still works in a normal tab.

### Safari desktop
- [ ] File > Add to Dock (Safari 17+). Check icon, offline launch, and camera permission.

### Chrome Android
- [ ] Menu > Install app / Add to Home screen. Check it is installed as an app, not just a shortcut.
- [ ] Airplane mode, launch from the home screen.
- [ ] Camera and microphone permission in the installed app.

### iOS Safari
- [ ] Share > Add to Home Screen. Launch it.
- [ ] Airplane mode, launch from the home screen.
- [ ] Does the camera/microphone work in the home-screen app? Does audio start only after a tap?
- [ ] Is the icon correct (iOS uses its own touch icon)?
- [ ] After closing and reopening the app, is the autosave still there?

## Results table

Fill in `P` (pass), `F` (fail), `-` (not tested), plus a short note. Add the version in the header row.

| Check | Chrome desktop (ver) | Firefox desktop (ver) | Safari desktop (ver) | Chrome Android (ver) | iOS Safari (ver) |
| --- | --- | --- | --- | --- | --- |
| 1 First load, SW active, caches filled | | | | | |
| 2 Offline reload (DevTools offline) | | | | | |
| 2 Offline reload (real airplane mode) | | | | | |
| 3 Camera + mic offline | | | | | |
| 4 Hand tracking offline (WASM + model) | | | | | |
| 5 GPU to CPU fallback | | | | | |
| 6 Record loop offline | | | | | |
| 6 Autosave + restore offline | | | | | |
| 7 Update flow, old cache removed | | | | | |
| 8 Storage cleared, online re-fetch | | | | | |
| 8 Storage cleared, offline message | | | | | |
| 9 Low quota behaviour | | | | | |
| 9 Persistent storage granted | | | | | |
| 10 7-day eviction (not installed) | | | | | |
| 10 7-day eviction (home screen) | | | | | |
| 11 Install works | | | | | |
| 11 Installed app works offline | | | | | |

### Notes on browser differences

| Browser | Difference seen | How to work around it |
| --- | --- | --- |
| | | |
