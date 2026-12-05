import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import PhotoBooth from './components/PhotoBooth/PhotoBooth.jsx';
import Footer from './components/Footer/Footer.jsx';
import { usePreferences } from './hooks/usePreferences.js';
import { useCamera } from './hooks/useCamera.js';
import { useAudio } from './hooks/useAudio.js';
import { usePhotoSession, makePhoto } from './hooks/usePhotoSession.js';
import { useReducedMotion } from './hooks/useReducedMotion.js';
import { buildPoseList } from './data/poses.js';
import { generatePrints, renderStrip, renderCombined } from './engine/stripGenerator.js';
import { canvasToBlob, createCanvas, fileToRawFrame } from './engine/imageProcessor.js';
import { downloadUrl, fileStamp, wait } from './utils/download.js';
import './App.css';

// Later stages are loaded on demand so the booth itself opens instantly.
const ContactSheet = lazy(() => import('./components/ContactSheet/ContactSheet.jsx'));
const FilmDeveloper = lazy(() => import('./components/FilmDeveloper/FilmDeveloper.jsx'));
const VintagePrinter = lazy(() => import('./components/VintagePrinter/VintagePrinter.jsx'));
const ResultScreen = lazy(() => import('./components/ResultScreen/ResultScreen.jsx'));
const PrintCustomizer = lazy(() => import('./components/PrintCustomizer/PrintCustomizer.jsx'));
const PrivacyDialog = lazy(() => import('./components/PrivacyDialog/PrivacyDialog.jsx'));

const DEVELOP_MIN_MS = 2600;

async function makePreview(canvas, width = 420) {
  const c = createCanvas(width, Math.round((canvas.height / canvas.width) * width));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, c.width, c.height);
  return URL.createObjectURL(await canvasToBlob(c, 'image/png'));
}

async function packagePrints(result) {
  const [a, b, comb] = await Promise.all([canvasToBlob(result.stripA), canvasToBlob(result.stripB), canvasToBlob(result.combined)]);
  const [previewA, previewB] = await Promise.all([makePreview(result.stripA), makePreview(result.stripB)]);
  return {
    layout: result.layout,
    blobs: { a, b, combined: comb },
    urlA: URL.createObjectURL(a),
    urlB: URL.createObjectURL(b),
    urlCombined: URL.createObjectURL(comb),
    previewA,
    previewB,
  };
}

function revokePrints(p) {
  if (!p) return;
  [p.urlA, p.urlB, p.urlCombined, p.previewA, p.previewB].forEach((u) => u && URL.revokeObjectURL(u));
}

export default function App() {
  const prefsApi = usePreferences();
  const { prefs, update } = prefsApi;
  const reducedMotion = useReducedMotion();
  const audio = useAudio(prefs, update);
  const videoRef = useRef(null);
  const dispatchRef = useRef(null);
  const camera = useCamera({
    onInterrupted: (code) => dispatchRef.current?.({ type: 'CAMERA_ERROR', error: code, now: performance.now() }),
  });
  const session = usePhotoSession({ videoRef, camera, audio, prefs, reducedMotion });
  dispatchRef.current = session.dispatch;
  const { state, dispatch, announce } = session;
  const { stage } = state;

  const [prints, setPrints] = useState(null);
  const printsRef = useRef(null);
  printsRef.current = prints;
  const [develop, setDevelop] = useState({ progress: 0, message: 'Preparing your negatives...' });
  const [busy, setBusy] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [exportSize, setExportSize] = useState(1);
  const [sessionDate, setSessionDate] = useState(() => new Date());
  const seed = useMemo(() => (state.runId * 7919 + 13) % 100000, [state.runId]);
  const poses = useMemo(() => buildPoseList(prefs.poseCollection, seed + 1), [prefs.poseCollection, seed]);

  const renderOpts = useMemo(
    () => ({ filterId: prefs.filterId, adjustments: prefs.adjustments, mirror: prefs.mirrorExport, seed, date: sessionDate }),
    [prefs.filterId, prefs.adjustments, prefs.mirrorExport, seed, sessionDate]
  );

  // ── camera ──────────────────────────────────────────────
  const startCamera = useCallback(async () => {
    audio.unlock();
    audio.sfx.click();
    dispatch({ type: 'REQUEST_CAMERA' });
    const res = await camera.start();
    if (res?.superseded) return;
    if (res?.stream) dispatch({ type: 'CAMERA_READY' });
    else dispatch({ type: 'CAMERA_ERROR', error: res?.error || 'unknown', now: performance.now() });
  }, [audio, camera, dispatch]);

  const retryCamera = useCallback(async () => {
    dispatch({ type: 'CLEAR_CAMERA_ERROR' });
    const inSession = stage === 'session' || stage === 'retake';
    if (!inSession) dispatch({ type: 'REQUEST_CAMERA' });
    const res = await camera.start();
    if (res?.superseded) return;
    if (res?.stream) dispatch({ type: 'CAMERA_READY' });
    else dispatch({ type: 'CAMERA_ERROR', error: res?.error || 'unknown', now: performance.now() });
  }, [camera, dispatch, stage]);

  // The camera only runs while it is needed.
  useEffect(() => {
    if (['review', 'developing', 'printing', 'result'].includes(stage) && camera.status !== 'idle') camera.stop();
  }, [stage, camera]);

  // ── end of the eighth frame ────────────────────────────
  useEffect(() => {
    if (stage !== 'complete') return;
    audio.fadeOut(2.2);
    camera.stop();
    announce('All eight photographs captured.');
    const t = setTimeout(() => dispatch({ type: prefs.reviewEnabled ? 'OPEN_REVIEW' : 'DEVELOP' }), reducedMotion ? 200 : 900);
    return () => clearTimeout(t);
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── developing: real print generation drives the progress ─
  useEffect(() => {
    if (stage !== 'developing') return undefined;
    let cancelled = false;
    const stopAmbience = reducedMotion ? () => {} : audio.sfx.darkroom();
    const date = new Date();
    setSessionDate(date);
    (async () => {
      const started = performance.now();
      setDevelop({ progress: 0.02, message: 'Preparing your negatives...' });
      try {
        await wait(60);
        const result = await generatePrints(state.photos.map((p) => p.raw), prefs.strip, { ...renderOpts, date }, (progress, message) => {
          if (!cancelled) setDevelop({ progress, message });
        });
        const packaged = await packagePrints(result);
        if (cancelled) { revokePrints(packaged); return; }
        const remaining = reducedMotion ? 0 : DEVELOP_MIN_MS - (performance.now() - started);
        if (remaining > 0) await wait(remaining);
        if (cancelled) { revokePrints(packaged); return; }
        revokePrints(printsRef.current);
        setPrints(packaged);
        dispatch({ type: 'PRINTS_READY' });
      } catch (err) {
        console.error(err);
        announce('Something went wrong while developing. Please try again.');
        dispatch({ type: 'BACK_TO_REVIEW' });
      } finally {
        stopAmbience();
      }
    })();
    return () => {
      cancelled = true;
      stopAmbience();
    };
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── live reprint while customising on the result screen ──
  const firstResultRender = useRef(true);
  useEffect(() => {
    if (stage !== 'result') { firstResultRender.current = true; return undefined; }
    if (firstResultRender.current) { firstResultRender.current = false; return undefined; }
    let cancelled = false;
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const result = await generatePrints(state.photos.map((p) => p.raw), prefs.strip, renderOpts);
        const packaged = await packagePrints(result);
        if (cancelled) { revokePrints(packaged); return; }
        revokePrints(printsRef.current);
        setPrints(packaged);
      } finally {
        if (!cancelled) setBusy(false);
      }
    }, 280);
    return () => { cancelled = true; clearTimeout(t); };
  }, [prefs.strip, renderOpts]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => revokePrints(printsRef.current), []);

  // scroll to the top when the booth changes room
  const view = ['review'].includes(stage) ? 'review' : ['developing', 'printing', 'result'].includes(stage) ? stage : 'booth';
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [view, reducedMotion]);

  // ── uploads & review actions ────────────────────────────
  const useUploads = useCallback(() => {
    camera.stop();
    audio.sfx.click();
    dispatch({ type: 'USE_UPLOADS' });
    announce('Upload mode. Choose eight photographs from your device.');
  }, [camera, audio, dispatch, announce]);

  const readFiles = useCallback(async (files) => {
    const out = [];
    for (const f of files) {
      if (!f.type.startsWith('image/') && !/\.(jpe?g|png|webp|gif|heic|avif|bmp)$/i.test(f.name)) continue;
      try {
        out.push(makePhoto(await fileToRawFrame(f), 'upload'));
      } catch {
        announce(`Could not read ${f.name}.`);
      }
    }
    return out;
  }, [announce]);

  const addFiles = useCallback(async (files) => {
    setBusy(true);
    try {
      const empty = state.photos.filter((p) => !p).length;
      const photos = await readFiles(files.slice(0, empty));
      dispatch({ type: 'ADD_UPLOADS', photos });
      if (files.length > empty) announce(`Only ${empty} more photograph${empty === 1 ? '' : 's'} fit; extra files were skipped.`);
    } finally {
      setBusy(false);
    }
  }, [state.photos, readFiles, dispatch, announce]);

  const replaceFile = useCallback(async (index, file) => {
    setBusy(true);
    try {
      const [photo] = await readFiles([file]);
      if (photo) dispatch({ type: 'SET_PHOTO', index, photo });
    } finally {
      setBusy(false);
    }
  }, [readFiles, dispatch]);

  const startRetake = useCallback(async (index) => {
    session.retake(index);
    if (camera.status !== 'ready') {
      const res = await camera.start();
      if (res?.error) dispatch({ type: 'CAMERA_ERROR', error: res.error, now: performance.now() });
    }
  }, [session, camera, dispatch]);

  const newSession = useCallback(() => {
    revokePrints(printsRef.current);
    setPrints(null);
    setCatalogOpen(false);
    const wasCamera = state.source === 'camera';
    dispatch({ type: 'NEW_SESSION', cameraReady: false });
    announce('New session. Previous photographs were cleared.');
    if (wasCamera) startCamera();
  }, [state.source, dispatch, announce, startCamera]);

  // ── exports ─────────────────────────────────────────────
  const exportUrls = useCallback(async (kind) => {
    if (!prints) return [];
    const stamp = fileStamp(sessionDate);
    const names = { a: `eight-frames-${stamp}-strip-a.png`, b: `eight-frames-${stamp}-strip-b.png`, combined: `eight-frames-${stamp}-both-strips.png` };
    if (exportSize === 1) {
      const map = { a: prints.urlA, b: prints.urlB, combined: prints.urlCombined };
      return [{ url: map[kind], name: names[kind], temp: false }];
    }
    // smaller export, rendered on demand from the original captures
    const raws = state.photos.map((p) => p.raw);
    const a = renderStrip(raws.slice(0, 4), prefs.strip, { ...renderOpts, letter: 'A', scale: exportSize }).canvas;
    if (kind === 'a') return [{ url: URL.createObjectURL(await canvasToBlob(a)), name: names.a.replace('.png', '-small.png'), temp: true }];
    const b = renderStrip(raws.slice(4, 8), prefs.strip, { ...renderOpts, letter: 'B', scale: exportSize }).canvas;
    if (kind === 'b') return [{ url: URL.createObjectURL(await canvasToBlob(b)), name: names.b.replace('.png', '-small.png'), temp: true }];
    const fullA = renderStrip(raws.slice(0, 4), prefs.strip, { ...renderOpts, letter: 'A' }).canvas;
    const fullB = renderStrip(raws.slice(4, 8), prefs.strip, { ...renderOpts, letter: 'B' }).canvas;
    const c = renderCombined(fullA, fullB, prefs.strip, { date: sessionDate, scale: exportSize });
    return [{ url: URL.createObjectURL(await canvasToBlob(c)), name: names.combined.replace('.png', '-small.png'), temp: true }];
  }, [prints, sessionDate, exportSize, state.photos, prefs.strip, renderOpts]);

  const download = useCallback(async (kind) => {
    setBusy(true);
    try {
      const kinds = kind === 'both' ? ['a', 'b'] : [kind];
      for (const k of kinds) {
        const [file] = await exportUrls(k);
        downloadUrl(file.url, file.name);
        if (file.temp) setTimeout(() => URL.revokeObjectURL(file.url), 4000);
        if (kinds.length > 1) await wait(450);
      }
      announce(kind === 'both' ? 'Both strips downloaded.' : 'Download started.');
    } finally {
      setBusy(false);
    }
  }, [exportUrls, announce]);

  const canShare = typeof navigator !== 'undefined' && !!navigator.canShare;
  const share = useCallback(async () => {
    if (!prints) return;
    const stamp = fileStamp(sessionDate);
    const files = [
      new File([prints.blobs.a], `eight-frames-${stamp}-strip-a.png`, { type: 'image/png' }),
      new File([prints.blobs.b], `eight-frames-${stamp}-strip-b.png`, { type: 'image/png' }),
    ];
    const combined = [new File([prints.blobs.combined], `eight-frames-${stamp}.png`, { type: 'image/png' })];
    const data = { title: 'Eight Frames', text: 'A little piece of today, forever.' };
    try {
      if (navigator.canShare?.({ files })) return await navigator.share({ ...data, files });
      if (navigator.canShare?.({ files: combined })) return await navigator.share({ ...data, files: combined });
    } catch (err) {
      if (err?.name === 'AbortError') return undefined;
    }
    downloadUrl(prints.urlCombined, combined[0].name);
    announce('Sharing isn’t available in this browser, so the combined sheet was downloaded instead.');
    return undefined;
  }, [prints, sessionDate, announce]);

  // ── render ──────────────────────────────────────────────
  const fade = reducedMotion
    ? { initial: false, animate: { opacity: 1 }, exit: { opacity: 1 } }
    : { initial: { opacity: 0, filter: 'sepia(0.6) brightness(1.15)' }, animate: { opacity: 1, filter: 'sepia(0) brightness(1)' }, exit: { opacity: 0 }, transition: { duration: 0.5, ease: [0.22, 0.8, 0.3, 1] } };

  return (
    <div className={`app paper-texture view-${view}`}>
      <div className="page-vignette" aria-hidden="true" />
      <a className="skip-link" href="#main">Skip to the booth</a>
      <main id="main" className="app__main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} className="app__view" {...fade}>
            <Suspense fallback={<div className="app__loading label">Loading…</div>}>
              {view === 'booth' && (
                <PhotoBooth
                  session={session}
                  camera={camera}
                  audio={audio}
                  prefsApi={prefsApi}
                  videoRef={videoRef}
                  poses={poses}
                  reducedMotion={reducedMotion}
                  onStepInside={startCamera}
                  onUseUploads={useUploads}
                  onRetryCamera={retryCamera}
                />
              )}
              {view === 'review' && (
                <ContactSheet
                  photos={state.photos}
                  prefsApi={prefsApi}
                  source={state.source}
                  cameraAvailable={camera.error !== 'notfound' && camera.error !== 'unsupported' && camera.error !== 'insecure'}
                  busy={busy}
                  onRetake={startRetake}
                  onReplace={replaceFile}
                  onAddFiles={addFiles}
                  onMove={(from, to) => dispatch({ type: 'MOVE_PHOTO', from, to })}
                  onRemove={(index) => dispatch({ type: 'REMOVE_PHOTO', index })}
                  onDevelop={() => dispatch({ type: 'DEVELOP' })}
                  onStartOver={newSession}
                />
              )}
              {view === 'developing' && (
                <FilmDeveloper photos={state.photos} prefs={prefs} progress={develop.progress} message={develop.message} reducedMotion={reducedMotion} />
              )}
              {view === 'printing' && prints && (
                <VintagePrinter prints={prints} layout={prints.layout} sfx={audio.sfx} reducedMotion={reducedMotion} runKey={state.printRun} onDone={() => dispatch({ type: 'PRINT_DONE' })} />
              )}
              {view === 'result' && prints && (
                <ResultScreen
                  prints={prints}
                  date={sessionDate}
                  busy={busy}
                  reducedMotion={reducedMotion}
                  exportSize={exportSize}
                  onExportSize={setExportSize}
                  onDownload={download}
                  onShare={share}
                  canShare={canShare}
                  onCustomize={() => setCatalogOpen(true)}
                  onPrintAgain={() => dispatch({ type: 'PRINT_AGAIN' })}
                  onPrintPaper={() => window.print()}
                  onNewSession={newSession}
                />
              )}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer muted={prefs.muted} onToggleSound={() => update({ muted: !prefs.muted })} onPrivacy={() => setPrivacyOpen(true)} />

      <Suspense fallback={null}>
        {(catalogOpen || view === 'result') && <PrintCustomizer open={catalogOpen} onClose={() => setCatalogOpen(false)} prefsApi={prefsApi} busy={busy} />}
        {privacyOpen && <PrivacyDialog open={privacyOpen} onClose={() => setPrivacyOpen(false)} />}
      </Suspense>

      <div className="visually-hidden" aria-live="assertive" aria-atomic="true" data-testid="announcer">{session.announcement}</div>
    </div>
  );
}
