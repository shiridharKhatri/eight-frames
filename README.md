# EIGHT FRAMES — a little time machine

**8 poses. 1 song. 2 strips.** A vintage photo booth that runs entirely in your browser.
Grant the camera, pick a film stock and a song, strike eight poses, then watch two photo
strips feed out of an old print machine — and download them.

Nothing leaves your device: no backend, no uploads, no tracking, no accounts.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # production build in dist/
npm run preview      # serve the build on http://localhost:4173
npm test             # Vitest unit tests
npx playwright install chromium webkit   # once
npm run test:e2e     # Playwright (builds + serves automatically)
```

Node 20+ recommended (developed on Node 22).

## Deploy

It is a static site — deploy `dist/`.

- **Vercel:** import the repo; framework preset *Vite*; build `npm run build`; output `dist`.
- **Netlify:** build command `npm run build`; publish directory `dist`.
  (No redirects are needed — the app is a single page with no routes.)

Make sure `sw.js` is served without long-term caching (both hosts do this by default for
non-hashed files) so updates reach installed PWAs.

## Camera security requirements

Browsers only expose the camera on **secure contexts**: `https://…` or `http://localhost`.
Opening the dev server from another device via a LAN IP (`http://192.168…`) will show the
"needs a secure room" notice — use HTTPS (e.g. a tunnel or `vite --https` with a cert) to
test on a phone. Permission is only requested after the user presses *Turn on the camera*.

## How it works

```
src/
  engine/   session.js (pure state machine) · camera.js · filters.js (colour matrix + tone LUTs)
            imageProcessor.js (grain, vignette, bloom, dust, date stamp, crop)
            stripGenerator.js (1200×3600 strips, 2600×3800 sheet, 9 themes)
            audioEngine.js (synth SFX) · musicEngine.js (generative original music)
  hooks/    usePhotoSession · useCamera · useAudio · usePreferences · useReducedMotion
  components/ PhotoBooth · CameraFrame · CameraView · Countdown · PoseIndicators · MusicPlayer
            FilterSelector · BoothSettings · ContactSheet · FilmDeveloper · VintagePrinter
            PhotoStrip · PrintCustomizer · ThemeSelector · ResultScreen · Footer · PrivacyDialog
```

- **One pipeline for preview and print.** The live preview is the video drawn through the
  exact same film pipeline used for exports, at a lower, self-adjusting resolution. Full
  resolution processing happens only at export.
- **Same crop everywhere.** Photos are 4:3 in the viewfinder, the capture and the strip.
- **No duplicate shots.** The session is a reducer driven by absolute timestamps; each
  capture has a one-time token, so timers, double clicks or React StrictMode remounts cannot
  produce extra photos. Hiding the tab, locking the phone or losing the camera pauses the
  session and the next frame gets a full fresh countdown.
- **Orientation.** The preview is mirrored by default (toggle). Saved prints use the true
  orientation unless *Mirror prints too* is on.
- **Privacy.** Photographs exist only as in-memory canvases and `blob:` URLs; they are
  revoked on new sessions and never written to storage. `localStorage` holds only
  preferences (film, theme, volume…). The service worker caches only the app shell.
- **Music** is original and synthesised in the browser (see `ASSET_LICENSES.md`); users can
  also play a local audio file.

## Features checklist

Camera permission/denied/no-camera/in-use/insecure states with retry · camera switching ·
mirror toggle · upload-8-photos mode · 3/5/8/10 s countdowns · pause/resume/cancel · pose
collections with typewriter labels · flash + shutter (both optional) · 8 film stocks with
intensity, grain, vignette, contrast, warmth, brightness, dust, date stamp · radio-style
player (8 categories, prev/next, volume, mute, progress, VU meter) · darkroom developing
tied to real processing · mechanical printer (skippable) · optional contact-sheet review
with retake/reorder/replace/remove · 9 strip themes + paper colour, border, spacing, caption,
date format, stickers, branding · downloads (A, B, both, combined, smaller size) · Web
Share with download fallback · print stylesheet · PWA (manifest, icons, offline shell) ·
reduced motion · keyboard & screen-reader support.

## Test results (last run: 5 Dec 2026, this machine)

- **Vitest:** 4 files, **48/48 passed** — session timing & duplicate prevention,
  pause/resume/interrupt/cancel, retake/reorder, uploads, filter correctness & determinism,
  strip geometry for all themes, date formats, crop, preference sanitising.
- **Playwright:** **25 passed, 0 failed** (40 skipped on purpose — heavy flows run on a
  subset of devices) across `desktop-chrome`, `desktop-safari` (WebKit), `iphone` (WebKit,
  iPhone 13 viewport), `android` (Chromium, Pixel 7) and `tablet` (WebKit, iPad).
  Covers: full 8-photo session → developer → printer → result; PNG downloads verified at
  1200×3600 and 2600×3800; camera tracks stopped after the session; restart; permission
  denied; no camera; camera busy; pause/resume/cancel; hidden-tab pause; contact sheet
  retake/reorder/filter; upload mode; theme customisation; print again; camera switching;
  silent mode; Chromium's real fake-media device. Screenshots land in `tests/screenshots/`.
- `node scripts/shoot.mjs` screenshots every stage at 6 viewport sizes and reports
  horizontal overflow (0 px at all sizes on the last run).

## Known limitations

- **Not verified on physical devices.** All mobile results come from emulated viewports
  (Playwright WebKit/Chromium) with a synthetic camera stream. Real iPhone/Android camera
  behaviour, audio latency and performance still need checking by hand.
- The reference video mentioned in the brief was not available, so the layout follows the
  written description.
- iOS Safari may ask for camera permission again on each visit; installed PWAs on older
  iOS versions have limited camera support.
- Some browsers block the second file of *Download both*; the individual buttons always work.
- Web Share with files depends on the browser (mostly mobile); elsewhere it downloads.
- Synthesised music is pleasant but simple — it is generative, not a studio recording.
