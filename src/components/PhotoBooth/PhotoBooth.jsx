import { motion } from 'framer-motion';
import { Camera, ImagePlus, Pause, Play, X, RefreshCw, FlipHorizontal2, SwitchCamera, Lock } from 'lucide-react';
import CameraFrame from '../CameraFrame/CameraFrame.jsx';
import CameraView from '../CameraView/CameraView.jsx';
import Countdown from '../Countdown/Countdown.jsx';
import PoseIndicators from '../PoseIndicators/PoseIndicators.jsx';
import MusicPlayer from '../MusicPlayer/MusicPlayer.jsx';
import FilterSelector from '../FilterSelector/FilterSelector.jsx';
import BoothSettings from '../BoothSettings/BoothSettings.jsx';
import { Star, Typewriter, Ticket, RegMark } from '../Ornaments/Ornaments.jsx';
import { CAMERA_ERRORS } from '../../engine/camera.js';
import { getFilter } from '../../data/filters.js';
import { TOTAL_SHOTS } from '../../engine/session.js';
import './PhotoBooth.css';

export default function PhotoBooth({
  session,
  camera,
  audio,
  prefsApi,
  videoRef,
  poses,
  reducedMotion,
  onStepInside,
  onUseUploads,
  onRetryCamera,
}) {
  const { prefs, update, updateAdjustments } = prefsApi;
  const { state, secondsLeft, flashKey, freeze } = session;
  const { stage, shot, paused, photos, cameraError } = state;
  const inSession = stage === 'session' || stage === 'retake' || stage === 'complete';
  const live = camera.status === 'ready' && !!camera.stream;
  const currentIndex = shot?.index ?? photos.findIndex((p) => !p);
  const poseText = inSession && shot ? poses[shot.index] : stage === 'ready' ? poses[0] : '';
  const film = getFilter(prefs.filterId);
  const error = cameraError || camera.error;

  let screen;
  if (stage === 'welcome') {
    screen = (
      <div className="curtain">
        <div className="curtain__inner">
          <p className="micro curtain__kicker">Booth Nº 8 · Est. 1975</p>
          <p className="curtain__title">Step inside.<br />Strike a pose.</p>
          <button type="button" className="btn" onClick={onStepInside} data-testid="step-inside">
            <Camera size={18} aria-hidden="true" /> Turn on the camera
          </button>
          <button type="button" className="curtain__link" onClick={onUseUploads}>
            or use eight of your own photographs
          </button>
        </div>
      </div>
    );
  } else if (error && !live && stage !== 'session' && stage !== 'retake') {
    const e = CAMERA_ERRORS[error] || CAMERA_ERRORS.unknown;
    screen = (
      <div className="booth-note" role="alert" data-testid="camera-error">
        <div className="booth-note__card paper-texture">
          <span className="stamp booth-note__stamp">Out of order</span>
          <h2 className="booth-note__title">{e.title}</h2>
          <p className="booth-note__body">{e.body}</p>
          {error === 'denied' && (
            <ol className="booth-note__steps">
              <li>Click the camera or lock icon in your address bar.</li>
              <li>Set Camera to “Allow”.</li>
              <li>Press “Try again”.</li>
            </ol>
          )}
          <div className="booth-note__actions">
            <button type="button" className="btn btn--small" onClick={onRetryCamera}>
              <RefreshCw size={16} aria-hidden="true" /> Try again
            </button>
            <button type="button" className="btn-ghost" onClick={onUseUploads}>
              <ImagePlus size={15} aria-hidden="true" /> Use my photos
            </button>
          </div>
        </div>
      </div>
    );
  } else if (stage === 'permission' || camera.status === 'requesting') {
    screen = (
      <div className="curtain curtain--waiting">
        <div className="curtain__inner" role="status">
          <Lock size={22} aria-hidden="true" />
          <p className="curtain__title curtain__title--small">May we borrow your camera?</p>
          <p className="curtain__hint">Your browser is asking for permission. Photos never leave this device.</p>
        </div>
      </div>
    );
  } else if (stage === 'preparing' || (!live && !freeze)) {
    screen = (
      <div className="curtain curtain--warming">
        <div className="curtain__inner" role="status">
          <span className="bulbs" aria-hidden="true"><i /><i /><i /></span>
          <p className="curtain__title curtain__title--small">Warming up the bulbs…</p>
        </div>
      </div>
    );
  } else {
    screen = null;
  }

  const showView = live || freeze;
  const frameLabel = inSession && shot ? `FRAME ${String(shot.index + 1).padStart(2, '0')} / 08` : `FRAME 01 / 08`;

  return (
    <div className="booth">
      <section className="booth__left" aria-labelledby="booth-headline">
        <div className="wordmark" aria-label="Eight Frames">
          <Star size={16} color="var(--burgundy)" />
          <span className="wordmark__text">EIGHT FRAMES</span>
          <span className="wordmark__dash" aria-hidden="true" />
          <span className="wordmark__tag serif-italic">a little time machine</span>
        </div>

        <h1 id="booth-headline" className="headline display">
          <span>8 Poses.</span>
          <span>1 Song.</span>
          <span className="headline__accent">2 Strips.</span>
          <Star size={34} className="headline__star" color="var(--vintage-red)" />
        </h1>

        <p className="booth__lede">
          Eight little moments. Two timeless memories. Strike eight poses while a song plays, then watch your
          photo strips come out of the old machine.
        </p>
        <p className="hand booth__note" aria-hidden="true">some moments deserve to stay ↘</p>

        <PoseIndicators photos={photos} current={currentIndex} active={inSession} />

        <div className="booth__controls">
          <MusicPlayer audio={audio} prefs={prefs} update={update} locked={inSession} />
          <FilterSelector prefs={prefs} update={update} updateAdjustments={updateAdjustments} locked={stage === 'session' && !paused} />
          <BoothSettings prefs={prefs} update={update} locked={inSession} camera={camera} />
        </div>

        <div className="booth__cta">
          {!inSession && (
            <>
              {stage === 'ready' ? (
                <button type="button" className="btn booth__start" onClick={session.start} disabled={!live} data-testid="start-session">
                  Start session
                </button>
              ) : (
                <button type="button" className="btn booth__start" onClick={onStepInside} disabled={stage === 'permission' || camera.status === 'requesting'} data-testid="start-camera">
                  Step inside
                </button>
              )}
              <button type="button" className="btn-ghost" onClick={onUseUploads} data-testid="use-uploads">
                <ImagePlus size={15} aria-hidden="true" /> Use my photos
              </button>
            </>
          )}
          {inSession && stage !== 'complete' && (
            <>
              {paused ? (
                <button type="button" className="btn booth__start" onClick={session.resume} disabled={!live} data-testid="resume">
                  <Play size={18} aria-hidden="true" /> Resume
                </button>
              ) : (
                <button type="button" className="btn btn--ink booth__start" onClick={session.pause} data-testid="pause">
                  <Pause size={18} aria-hidden="true" /> Pause
                </button>
              )}
              <button type="button" className="btn-ghost" onClick={stage === 'retake' ? () => session.dispatch({ type: 'CANCEL_RETAKE' }) : session.cancel} data-testid="cancel">
                <X size={15} aria-hidden="true" /> {stage === 'retake' ? 'Cancel retake' : 'Cancel'}
              </button>
            </>
          )}
        </div>

        <Ticket className="booth__privacy" number="000808">
          <p className="booth__privacy-text">
            <strong>Your moments belong to you.</strong> All photographs stay on your device.
          </p>
        </Ticket>
      </section>

      <section className="booth__right" aria-label="Camera">
        <div className="booth__frame-wrap">
          <RegMark className="booth__reg booth__reg--a" />
          <RegMark className="booth__reg booth__reg--b" />
          <CameraFrame
            recording={inSession && !paused}
            frameLabel={frameLabel}
            shakeKey={flashKey}
            flashKey={flashKey}
            flashEnabled={prefs.flash}
            reducedMotion={reducedMotion}
            filmName={film.stock.toUpperCase()}
            footer={null}
          >
            {showView && (
              <CameraView
                ref={videoRef}
                stream={camera.stream}
                mirror={prefs.mirror}
                filterId={prefs.filterId}
                adjustments={prefs.adjustments}
                freeze={freeze}
                live={live}
              />
            )}
            {screen && <div className="booth__screen">{screen}</div>}
            {inSession && (
              <Countdown secondsLeft={secondsLeft} phase={shot?.phase} paused={paused} reducedMotion={reducedMotion} />
            )}
            {paused && (
              <div className="booth__paused" role="status">
                <span className="stamp">Paused</span>
                <p>
                  {state.pauseReason === 'hidden' && 'You stepped away, so we stopped the clock.'}
                  {state.pauseReason === 'camera' && (error ? (CAMERA_ERRORS[error] || CAMERA_ERRORS.unknown).title : 'The camera hiccuped.')}
                  {state.pauseReason === 'user' && 'Take your time.'}
                </p>
                {state.pauseReason === 'camera' && !live && (
                  <button type="button" className="btn btn--small" onClick={onRetryCamera}>
                    <RefreshCw size={16} aria-hidden="true" /> Reconnect camera
                  </button>
                )}
              </div>
            )}
          </CameraFrame>

          <div className="booth__under">
            <div className="booth__pose" aria-live="polite">
              {prefs.poseCollection !== 'none' && poseText ? (
                <>
                  <span className="label">{stage === 'retake' ? 'Retake' : `Pose ${String((shot?.index ?? 0) + 1).padStart(2, '0')}`}</span>
                  <Typewriter key={poseText} text={poseText} reducedMotion={reducedMotion} className="booth__pose-text" />
                </>
              ) : (
                <span className="booth__pose-text booth__pose-text--muted">
                  {inSession ? 'Do whatever feels right.' : 'Memories look better on film.'}
                </span>
              )}
            </div>
            <div className="booth__camtools">
              <button type="button" className="icon-btn" aria-label="Mirror preview" aria-pressed={prefs.mirror} onClick={() => update({ mirror: !prefs.mirror })}>
                <FlipHorizontal2 size={16} />
              </button>
              {camera.devices.length > 1 && (
                <button type="button" className="icon-btn" aria-label="Switch camera" onClick={camera.flipFacing} disabled={inSession || !live}>
                  <SwitchCamera size={16} />
                </button>
              )}
            </div>
          </div>
          {stage === 'session' && (
            <motion.p className="micro booth__count" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {photos.filter(Boolean).length} of {TOTAL_SHOTS} exposed
            </motion.p>
          )}
        </div>
      </section>
    </div>
  );
}
