# Gesture Looper (phase 5: synth, on top of voice layers and sessions)

A browser looper you control with your hands. Hold a gesture, and it records your
voice into a loop that stays exactly on the beat. Use headphones: the microphone is
recorded raw, so speakers would feed back.

## Run it

```
npm install     (first time only)
npm run dev
```

Open the printed address (normally http://localhost:5173), click
"Start camera and microphone", and allow both permissions.
If you add files while `npm run dev` is running, stop it (Ctrl+C) and start it again once.

## How recording works

1. Hold **Victory**. You hear a one-bar count-in (4 clicks, the first one higher).
2. Recording starts exactly on the bar line and runs for the loop length (default 2 bars).
3. The loop then plays back, perfectly in time with the click grid.
4. Hold **Victory** again to add another layer: it starts recording at the next loop start.
   Pressing Victory during a recording ends it at the next bar line (the rest of that layer stays silent).
5. With loop length **Auto**, the first Victory starts, the second closes the loop at the end of the bar.

## Gestures (left hand, edit in `src/config.ts`)

| Gesture | Command | Hold |
| --- | --- | --- |
| Victory | Record / close loop | 0.3 s |
| Thumbs up | Record synth take / close | 0.3 s |
| Fist | Stop / resume (also discards a take in progress) | 0.5 s |
| Thumbs down | Undo last layer (or discard a take in progress) | 0.5 s |
| I-love-you sign | Clear all | 1.2 s |

Keyboard backup for testing sound without the camera: **R** record, **S** stop/resume, **U** undo, **C** clear, **M** metronome on/off, **D** instrument take, **I** switch instrument, **1-9** mute layers, **Shift+1-9** solo.

## The right hand: synth or nothing

Settings > **Right hand plays** chooses what your right hand does (key **I** switches): **Synth chords** or **Nothing**. Layers you already recorded keep playing whichever you pick.
The left thumbs up (or key **D**) records a synth take.

## Synth chords

Settings > **Key** and **Scale** (Major, Minor, Dorian, Mixolydian) choose the notes; **Chords** chooses triads or chords with 7ths.
The seven chords of that key and scale are shown on the page (highest on top).

- **Pinch** (thumb tip touching index tip) = sound on, let go or make a **fist** = off (a hand that leaves the picture stops it after a moment).
- **Hand height** picks the chord: move up for higher chords. The picture is split into seven zones, with a little margin so a hand sitting on a border does not flicker.
- You can also hold a chord button with the mouse.
- A recorded synth take becomes a layer ("Synth 1", blue waveform) like any other: chord starts and stops are snapped to the beat (Recording snap), a chord held from the count-in starts at the loop start, and a chord held to the end stops at the loop end.
- The live sound and the recorded layer use the same sound recipe, so they match.
- Tuning is in `SYNTH` in `src/config.ts` (zones, top and bottom of the height range, hysteresis, gestures). `DRUM_LATENCY_MS` (name kept from the drum days) shifts recorded chord changes earlier to make up for camera delay.

## Layers

Every recording is its own layer, listed in the Layers panel with its waveform and a moving playhead.

- **M** button or key **1** to **9**: mute that layer (number = its position in the list).
- **S** button or **Shift + 1** to **9**: solo it (hear only that layer). A new recording clears any solo.
- **Slider**: volume, from silent up to 1.5x (boosts quiet takes).
- **x** button: delete that layer (the others keep playing; deleting the last one resets the loop).

## Saving and loading

- **Save session** downloads a zip: `session.json`, one lossless WAV per layer (`layer-1.wav`...),
  `mixdown.wav` (everything you hear, muted layers left out) and a short README. Open the WAVs in Audacity or any DAW.
  Tempo, loop length, layer names, volumes and mutes are saved. Solo, click and latency trim are not.
- **Load session** reads such a zip. If you already have layers, you must click the button twice (the second click replaces them).
  If the zip was saved at a different audio sample rate, it is converted automatically.
- **Autosave** keeps your latest session inside the browser (IndexedDB) about 1.5 seconds after every change.
  After a refresh or crash, press **Restore autosave**. It never saves an empty session, so even an accidental
  "Clear all" can be undone with Restore. **Delete autosave** wipes it. It lives only in this browser on this computer.

## Settings (on the page)

- **Tempo**: type a BPM or tap the Tap button. Locked while a loop exists.
- **Loop length**: 1, 2, 4 or 8 bars, or Auto. Locked while a loop exists.
- **Metronome**: master on/off switch (also key **M**). Off means no click at all, including the count-in, which then shows on screen only. The loop timing stays exactly the same. Remembered between visits.
- **Click during playback**: keep the metronome going after recording (needs the Metronome switch on).
- **Latency trim**: if your singing lands early or late against the click, nudge this. It is remembered.

## Known limits

- Bluetooth headphones add a lot of delay. Use the latency trim, or a wired headset.
- Keep the tab visible while looping; browsers slow background tabs, which can make clicks late.

## Project layout

```
index.html                    the page
public/recorder-worklet.js    records exact sample ranges on the audio thread
src/config.ts                 MAPPING: gestures -> commands, and timings (edit this one)
src/gestureEngine.ts          safety logic: smoothing, hold, release, cooldown
src/handTracker.ts            RECOGNITION: wraps MediaPipe
src/audio/grid.ts             beat/bar/loop maths in whole audio frames
src/audio/audioEngine.ts      microphone, recorder, metronome click
src/audio/looper.ts           the looper: count-in, layers (mute/solo/volume), stop/resume, undo, clear, save/load state
src/audio/synth.ts            chords of a key/scale, the synth sound (live and rendered)
src/synthEngine.ts            right-hand palm + height -> chord on/off
src/audio/mix.ts              shared loudness rules (volume curve, mute/solo, waveform outline)
src/session/session.ts        session <-> zip (session.json + WAV files + mixdown)
src/session/zip.ts            tiny zip writer/reader (no libraries)
src/session/wav.ts            WAV writer/reader
src/session/autosave.ts       latest session kept in the browser (IndexedDB)
src/main.ts                   camera, drawing, controls, and the live display
src/style.css                 the look
```

## Offline use and install

Gesture Looper is built to work without internet once it has been loaded once, and to be installable like an app.
This is the goal; check it in your own browsers with `docs/OFFLINE-TESTING.md` before relying on it.

What should work offline after the first online visit: the page itself, hand tracking (the MediaPipe files and the hand model are saved on your device, not fetched from the internet), camera and microphone, recording, synth, autosave, and saving and loading session zips.
What needs internet: the very first visit, and getting a new version after an update.

### Getting the offline files (developers)

The hand model is not stored in git (it is a large file). Download it and copy the MediaPipe files once with:

```
npm run setup:offline
```

`npm run dev` and `npm run build` copy the MediaPipe files automatically, but the model download is this separate step.

### Installing it

- **Chrome / Edge (computer):** click the install icon in the address bar, or the menu > Install.
- **Chrome (Android):** menu > Install app.
- **iPhone / iPad (Safari):** Share > Add to Home Screen.
- **Safari on Mac:** File > Add to Dock.

The app must be served over HTTPS (or localhost), because the camera and service workers need a secure connection.

### Publishing to GitHub Pages

1. Push the project to GitHub (branch `main`).
2. In the repository, open Settings > Pages and set **Source** to **GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml`, which runs `npm ci`, `npm run setup:offline` and the build, then publishes.
4. The site appears at `https://<your-user>.github.io/<repository-name>/`.

The workflow sets `BASE_PATH` to the repository name so files are found under that sub-folder.

### Known limits (offline)

- The first visit needs internet and enough free storage for the cache (the model and WASM are several megabytes).
- Browsers can delete stored data. Safari may remove site data after 7 days without a visit unless the site was added to the Home Screen. Clearing browser data removes the offline copy too: you need to be online once to get it back.
- Autosave lives in one browser on one device. Use **Save session** for anything you want to keep.
- After an update is published, you may need to close all tabs of the app (or reload) before the new version takes over.
- Camera and microphone permission rules differ by browser; some ask again each visit.
- Not yet tested on every browser: see the results table in `docs/OFFLINE-TESTING.md`.
