/**
 * One AudioContext for the whole booth. Sound effects are synthesised (no samples,
 * no licences) and routed through their own bus so they can be muted separately
 * from the music. Everything is lazy: nothing is created until the first user
 * gesture, which keeps us inside browser autoplay rules.
 */
let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let musicOut = null;
let analyser = null;
let reverbSend = null;
let noiseBuf = null;

const state = { sfxEnabled: true, muted: false, volume: 0.7 };

export function audioAvailable() {
  return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
}

export function getContext() {
  if (ctx || !audioAvailable()) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  try {
    ctx = new AC({ latencyHint: 'interactive' });
  } catch {
    return null;
  }
  master = ctx.createGain();
  master.gain.value = state.muted ? 0 : 1;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.ratio.value = 3;
  master.connect(comp).connect(ctx.destination);

  sfxBus = ctx.createGain();
  sfxBus.gain.value = state.sfxEnabled ? 0.8 : 0;
  sfxBus.connect(master);

  musicOut = ctx.createGain();
  musicOut.gain.value = state.volume;
  analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  musicOut.connect(analyser);
  analyser.connect(master);

  // gentle "radio" voicing for the music
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 6200;
  tone.Q.value = 0.4;
  const warmth = ctx.createBiquadFilter();
  warmth.type = 'lowshelf';
  warmth.frequency.value = 220;
  warmth.gain.value = 2.5;
  musicBus = ctx.createGain();
  musicBus.gain.value = 0;
  musicBus.connect(tone).connect(warmth).connect(musicOut);

  const reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx, 2.4, 2.6);
  reverbSend = ctx.createGain();
  reverbSend.gain.value = 0.28;
  reverbSend.connect(reverb).connect(tone);
  return ctx;
}

export async function unlockAudio() {
  const c = getContext();
  if (!c) return false;
  if (c.state === 'suspended') {
    try { await c.resume(); } catch { return false; }
  }
  return c.state === 'running';
}

export function getBuses() {
  getContext();
  return { ctx, master, sfxBus, musicBus, musicOut, analyser, reverbSend };
}

export function setMuted(muted) {
  state.muted = muted;
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
}
export function setSfxEnabled(on) {
  state.sfxEnabled = on;
  if (sfxBus && ctx) sfxBus.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.02);
}
export function setMusicVolume(v) {
  state.volume = v;
  if (musicOut && ctx) musicOut.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
}

/** Smoothly fade the music bus. */
export function fadeMusic(to, seconds = 1.2) {
  if (!ctx || !musicBus) return;
  const t = ctx.currentTime;
  musicBus.gain.cancelScheduledValues(t);
  musicBus.gain.setValueAtTime(musicBus.gain.value, t);
  musicBus.gain.linearRampToValueAtTime(to, t + Math.max(0.01, seconds));
}

export function musicLevel() {
  if (!analyser) return 0;
  const buf = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(buf);
  let sum = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = (buf[i] - 128) / 128;
    sum += v * v;
  }
  return Math.sqrt(sum / buf.length);
}

function makeImpulse(c, seconds, decay) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

export function noiseBuffer() {
  const c = getContext();
  if (!c) return null;
  if (noiseBuf) return noiseBuf;
  const len = c.sampleRate * 2;
  noiseBuf = c.createBuffer(1, len, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

function noiseBurst(t, dur, { type = 'bandpass', freq = 2000, q = 1, gain = 0.5, attack = 0.002, dest } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(dest || sfxBus);
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
}

function tone(t, dur, { type = 'sine', freq = 440, to = null, gain = 0.3, attack = 0.003, dest } = {}) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest || sfxBus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function ready() {
  return !!getContext() && ctx.state !== 'closed';
}

export const sfx = {
  /** Mechanical SLR-style shutter: mirror slap, curtain, film advance. */
  shutter() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.005;
    noiseBurst(t, 0.045, { freq: 2600, q: 0.9, gain: 0.9 });
    tone(t, 0.09, { freq: 150, to: 55, gain: 0.55 });
    noiseBurst(t + 0.065, 0.03, { type: 'highpass', freq: 3800, gain: 0.6 });
    tone(t + 0.065, 0.04, { type: 'square', freq: 1800, to: 900, gain: 0.05 });
    // winder
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(95, t + 0.16);
    o.frequency.linearRampToValueAtTime(140, t + 0.42);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.19);
    g.gain.setValueAtTime(0.16, t + 0.38);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);
    o.connect(f).connect(g).connect(sfxBus);
    o.start(t + 0.15); o.stop(t + 0.5);
    for (let i = 0; i < 6; i++) noiseBurst(t + 0.17 + i * 0.045, 0.012, { type: 'highpass', freq: 5000, gain: 0.12 });
  },
  /** Soft countdown tick; the last second gets a brighter bell. */
  tick(final = false) {
    if (!ready()) return;
    const t = ctx.currentTime + 0.005;
    if (final) {
      tone(t, 0.5, { freq: 1318.5, gain: 0.12 });
      tone(t, 0.35, { freq: 2637, gain: 0.03 });
    } else {
      noiseBurst(t, 0.025, { freq: 3200, q: 3, gain: 0.25 });
      tone(t, 0.05, { type: 'triangle', freq: 820, gain: 0.06 });
    }
  },
  /** Flash capacitor whine before the bulb fires. */
  flashCharge(seconds = 0.8) {
    if (!ready()) return;
    const t = ctx.currentTime;
    tone(t, seconds, { freq: 2400, to: 7400, gain: 0.018, attack: seconds * 0.6 });
  },
  click() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.003;
    noiseBurst(t, 0.02, { freq: 2200, q: 2, gain: 0.35 });
    tone(t, 0.03, { freq: 380, to: 200, gain: 0.08 });
  },
  clunk() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.003;
    tone(t, 0.18, { freq: 90, to: 40, gain: 0.5 });
    noiseBurst(t, 0.08, { type: 'lowpass', freq: 900, gain: 0.5 });
    noiseBurst(t + 0.05, 0.05, { freq: 2600, q: 2, gain: 0.2 });
  },
  paperDrop() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.003;
    noiseBurst(t, 0.18, { type: 'bandpass', freq: 1400, q: 0.6, gain: 0.18, attack: 0.02 });
    noiseBurst(t + 0.12, 0.06, { type: 'lowpass', freq: 600, gain: 0.25 });
  },
  bell() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.01;
    for (const [f, g, d] of [[1046.5, 0.12, 1.6], [2093, 0.05, 0.9], [2891, 0.03, 0.6]]) tone(t, d, { freq: f, gain: g });
    for (const [f, g, d] of [[784, 0.1, 1.8], [1568, 0.04, 1]]) tone(t + 0.18, d, { freq: f, gain: g });
  },
  /** Darkroom ambience: a low safelight hum + liquid trickles. Returns a stop function. */
  darkroom() {
    if (!ready()) return () => {};
    const t = ctx.currentTime;
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 60;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.4);
    hum.connect(g).connect(sfxBus);
    hum.start(t);
    let alive = true;
    const drip = () => {
      if (!alive) return;
      const tt = ctx.currentTime + 0.01;
      tone(tt, 0.12, { freq: 900 + Math.random() * 700, to: 1800 + Math.random() * 800, gain: 0.03 });
      setTimeout(drip, 220 + Math.random() * 420);
    };
    drip();
    return () => {
      alive = false;
      const now = ctx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      hum.stop(now + 0.35);
    };
  },
  /**
   * Printer motor: gear chatter + stepper ticks. Returns { stop }.
   */
  printerMotor() {
    if (!ready()) return { stop() {} };
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.32, t + 0.12);
    out.connect(sfxBus);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.connect(out);
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 58;
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.value = 117;
    const og = ctx.createGain();
    og.gain.value = 0.35;
    o1.connect(og); o2.connect(og);
    // gear chatter (amplitude LFO)
    const am = ctx.createGain();
    am.gain.value = 0.6;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 21;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.4;
    lfo.connect(lfoGain).connect(am.gain);
    og.connect(am).connect(lp);
    // paper/roller rustle
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer();
    n.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 1800;
    nf.Q.value = 0.7;
    const ng = ctx.createGain();
    ng.gain.value = 0.09;
    n.connect(nf).connect(ng).connect(out);
    [o1, o2, lfo, n].forEach((s) => s.start(t));
    let alive = true;
    const step = () => {
      if (!alive) return;
      noiseBurst(ctx.currentTime + 0.005, 0.012, { type: 'highpass', freq: 4200, gain: 0.07 });
      setTimeout(step, 85);
    };
    step();
    return {
      stop() {
        if (!alive) return;
        alive = false;
        const now = ctx.currentTime;
        out.gain.cancelScheduledValues(now);
        out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), now);
        out.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        [o1, o2, lfo, n].forEach((s) => { try { s.stop(now + 0.2); } catch { /* noop */ } });
        noiseBurst(now + 0.02, 0.05, { type: 'lowpass', freq: 700, gain: 0.3 });
      },
    };
  },
};
