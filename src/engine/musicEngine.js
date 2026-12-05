import { getBuses, noiseBuffer, fadeMusic } from './audioEngine.js';
import { TRACK_LENGTH_SECONDS } from '../data/music.js';
import { prng } from './filters.js';

/**
 * A tiny generative "house band". Each track is a chord progression + style; the
 * engine composes a motif from the track's seed and plays it with synthesised
 * instruments using a look-ahead scheduler. Original music, generated on device.
 */
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function env(ctx, g, t, { a = 0.005, peak = 0.3, d = 1.2, sustain = 0.0001 }) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t + a + d);
}

function voice(ctx, dest, t, freq, { type = 'sine', gain = 0.2, a = 0.005, d = 1, detune = 0, filter = null, send = null, sendAmt = 0 }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  const g = ctx.createGain();
  env(ctx, g, t, { a, peak: gain, d });
  let node = o;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = filter.type || 'lowpass';
    f.frequency.setValueAtTime(filter.from ?? filter.freq, t);
    if (filter.to) f.frequency.exponentialRampToValueAtTime(filter.to, t + (filter.time || 0.3));
    f.Q.value = filter.q ?? 0.7;
    node.connect(f);
    node = f;
  }
  node.connect(g);
  g.connect(dest);
  if (send && sendAmt) {
    const s = ctx.createGain();
    s.gain.value = sendAmt;
    g.connect(s).connect(send);
  }
  o.start(t);
  o.stop(t + a + d + 0.1);
}

const INSTRUMENTS = {
  piano(ctx, out, t, m, dur, vel, send) {
    const f = midiHz(m);
    const d = Math.max(1.2, dur * 2.2) * (m > 72 ? 0.7 : 1);
    voice(ctx, out, t, f, { type: 'triangle', gain: 0.16 * vel, a: 0.004, d, detune: -3, filter: { from: 3600, to: 900, time: d }, send, sendAmt: 0.5 });
    voice(ctx, out, t, f * 2, { type: 'sine', gain: 0.05 * vel, a: 0.003, d: d * 0.5, detune: 4 });
    voice(ctx, out, t, f * 3.01, { type: 'sine', gain: 0.015 * vel, a: 0.002, d: d * 0.25 });
  },
  epiano(ctx, out, t, m, dur, vel, send) {
    const f = midiHz(m);
    const d = Math.max(0.9, dur * 1.6);
    voice(ctx, out, t, f, { type: 'sine', gain: 0.14 * vel, a: 0.01, d, send, sendAmt: 0.4 });
    voice(ctx, out, t, f * 4, { type: 'sine', gain: 0.02 * vel, a: 0.002, d: 0.25 });
  },
  bass(ctx, out, t, m, dur, vel) {
    const f = midiHz(m);
    voice(ctx, out, t, f, { type: 'triangle', gain: 0.34 * vel, a: 0.008, d: Math.max(0.3, dur * 1.1), filter: { from: 900, to: 300, time: 0.25 } });
    voice(ctx, out, t, f * 2, { type: 'sine', gain: 0.05 * vel, a: 0.005, d: 0.18 });
  },
  pluck(ctx, out, t, m, dur, vel, send) {
    const f = midiHz(m);
    voice(ctx, out, t, f, { type: 'sawtooth', gain: 0.07 * vel, a: 0.002, d: Math.max(0.7, dur * 1.8), filter: { from: 3800, to: 500, time: 0.35, q: 1.2 }, send, sendAmt: 0.35 });
    voice(ctx, out, t, f * 2.003, { type: 'triangle', gain: 0.03 * vel, a: 0.002, d: 0.4 });
  },
  bell(ctx, out, t, m, dur, vel, send) {
    const f = midiHz(m);
    [[1, 0.12, 2.2], [2.76, 0.05, 1.1], [5.4, 0.025, 0.6], [8.93, 0.012, 0.3]].forEach(([r, g, d]) =>
      voice(ctx, out, t, f * r, { type: 'sine', gain: g * vel, a: 0.002, d, send, sendAmt: 0.6 })
    );
  },
  reed(ctx, out, t, m, dur, vel, send) {
    const f = midiHz(m);
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = f;
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.2;
    const vg = ctx.createGain();
    vg.gain.value = f * 0.006;
    vib.connect(vg).connect(o.frequency);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05 * vel, t + 0.05);
    g.gain.setValueAtTime(0.05 * vel, t + dur * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    o.connect(lp).connect(g).connect(out);
    if (send) { const s = ctx.createGain(); s.gain.value = 0.5; g.connect(s).connect(send); }
    o.start(t); vib.start(t);
    o.stop(t + dur + 0.15); vib.stop(t + dur + 0.15);
  },
  pad(ctx, out, t, m, dur, vel, send) {
    const f = midiHz(m);
    for (const det of [-9, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1100;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.025 * vel, t + dur * 0.4);
      g.gain.setValueAtTime(0.025 * vel, t + dur * 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.15);
      o.connect(lp).connect(g).connect(out);
      if (send) { const s = ctx.createGain(); s.gain.value = 0.7; g.connect(s).connect(send); }
      o.start(t);
      o.stop(t + dur * 1.2);
    }
  },
};

function noiseHit(ctx, out, t, { type = 'highpass', freq = 7000, q = 0.7, gain = 0.05, d = 0.05, a = 0.001 }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 1.5);
  src.stop(t + d + 0.05);
}
function kick(ctx, out, t, vel = 1) {
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  const g = ctx.createGain();
  env(ctx, g, t, { a: 0.002, peak: 0.5 * vel, d: 0.28 });
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.35);
}

function crackle(ctx, out, t, len, amt) {
  for (let i = 0; i < len * 7 * amt; i++) {
    noiseHit(ctx, out, t + Math.random() * len, { type: 'highpass', freq: 2500 + Math.random() * 3000, gain: 0.01 + Math.random() * 0.03, d: 0.006 });
  }
}

// ── composition helpers ─────────────────────────────────────
function chordNotes(key, [deg, shape], octave = 0) {
  return shape.map((s) => key + deg + s + octave * 12);
}
function scaleFor(shape) {
  // minor-ish chords use dorian, others mixolydian/major
  return shape[1] === 3 ? [0, 2, 3, 5, 7, 9, 10] : shape[3] === 10 ? [0, 2, 4, 5, 7, 9, 10] : [0, 2, 4, 5, 7, 9, 11];
}

/** Compose a 2-bar rhythmic motif from the seed, reused with variations. */
function composeMotif(rand, beatsPerBar, swingy) {
  const slots = beatsPerBar * 2 * 2; // eighths over two bars
  const motif = [];
  let i = 0;
  while (i < slots) {
    const r = rand();
    const len = r < 0.35 ? 1 : r < 0.75 ? 2 : r < 0.92 ? 3 : 4;
    if (rand() < (swingy ? 0.72 : 0.62)) motif.push({ at: i, len: Math.min(len, slots - i), step: Math.floor(rand() * 5) - 2 });
    i += len;
  }
  return motif;
}

export class MusicEngine {
  constructor() {
    this.track = null;
    this.playing = false;
    this.timer = null;
    this.nextBarTime = 0;
    this.bar = 0;
    this.startedAt = 0;
    this.pausedOffset = 0;
    this.listeners = new Set();
    this.mediaEl = null;
    this.mediaNode = null;
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.listeners.forEach((fn) => fn(this.status())); }

  status() {
    const { ctx } = getBuses();
    let position = 0;
    let duration = TRACK_LENGTH_SECONDS;
    if (this.track?.style === 'local' && this.mediaEl) {
      position = this.mediaEl.currentTime || 0;
      duration = this.mediaEl.duration || 0;
    } else if (this.playing && ctx) {
      position = (ctx.currentTime - this.startedAt + this.pausedOffset) % duration;
    } else position = this.pausedOffset % duration;
    return { playing: this.playing, trackId: this.track?.id, position, duration };
  }

  setTrack(track, localUrl = null) {
    const wasPlaying = this.playing;
    this.stop(false);
    this.track = track;
    this.pausedOffset = 0;
    if (track?.style === 'local' && localUrl) {
      if (!this.mediaEl) {
        this.mediaEl = new Audio();
        this.mediaEl.loop = true;
        this.mediaEl.preload = 'auto';
        this.mediaEl.addEventListener('timeupdate', () => this.emit());
      }
      if (this.mediaEl.src !== localUrl) this.mediaEl.src = localUrl;
    }
    if (wasPlaying) this.play();
    this.emit();
  }

  async play({ fadeIn = 1.2 } = {}) {
    const { ctx, musicBus } = getBuses();
    if (!ctx || !this.track || this.track.style === 'silent') { this.emit(); return; }
    if (ctx.state === 'suspended') { try { await ctx.resume(); } catch { /* blocked */ } }
    if (this.playing) return;
    this.playing = true;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    fadeMusic(1, fadeIn);
    if (this.track.style === 'local') {
      if (!this.mediaNode && this.mediaEl) {
        try {
          this.mediaNode = ctx.createMediaElementSource(this.mediaEl);
          this.mediaNode.connect(musicBus);
        } catch { /* already connected */ }
      }
      try { await this.mediaEl?.play(); } catch { this.playing = false; }
      this.emit();
      return;
    }
    this.startedAt = ctx.currentTime;
    const spb = 60 / this.track.bpm;
    const beats = this.track.meter || 4;
    const barLen = spb * beats;
    this.bar = Math.floor(this.pausedOffset / barLen);
    this.nextBarTime = ctx.currentTime + 0.08;
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 120);
    this.emit();
  }

  pause({ fadeOut = 0.4 } = {}) {
    if (!this.playing) return;
    const { ctx } = getBuses();
    fadeMusic(0.0001, fadeOut);
    if (ctx) this.pausedOffset += ctx.currentTime - this.startedAt;
    this.playing = false;
    clearInterval(this.timer);
    this.timer = null;
    if (this.track?.style === 'local' && this.mediaEl) setTimeout(() => !this.playing && this.mediaEl.pause(), fadeOut * 1000);
    this.emit();
  }

  stop(emit = true, { fadeOut = 0.05 } = {}) {
    if (this.playing) fadeMusic(0.0001, fadeOut);
    this.playing = false;
    clearInterval(this.timer);
    this.timer = null;
    this.pausedOffset = 0;
    if (this.mediaEl) { this.mediaEl.pause(); try { this.mediaEl.currentTime = 0; } catch { /* noop */ } }
    if (emit) this.emit();
  }

  /** Fade out then stop — used when the session ends. */
  fadeOutAndStop(seconds = 2) {
    if (!this.playing) return;
    fadeMusic(0.0001, seconds);
    setTimeout(() => this.stop(), seconds * 1000 + 50);
  }

  schedule() {
    const { ctx, musicBus, reverbSend } = getBuses();
    if (!ctx || !this.playing) return;
    const tr = this.track;
    const spb = 60 / tr.bpm;
    const beats = tr.meter || 4;
    const barLen = spb * beats;
    const chordBars = tr.style === 'dreamy' || tr.style === 'lofi' ? 2 : 1;
    while (this.nextBarTime < ctx.currentTime + 0.6) {
      const prog = tr.progression;
      const chord = prog[Math.floor(this.bar / chordBars) % prog.length];
      const rand = prng(tr.seed * 1000 + (this.bar % 64));
      const motifRand = prng(tr.seed * 77 + (Math.floor(this.bar / 8) % 2));
      this.playBar(ctx, musicBus, reverbSend, tr, chord, this.nextBarTime, spb, beats, rand, motifRand);
      this.nextBarTime += barLen;
      this.bar += 1;
    }
    this.emit();
  }

  playBar(ctx, out, send, tr, chord, t0, spb, beats, rand, motifRand) {
    const key = tr.key;
    const notes = chordNotes(key, chord);
    const bass = key + chord[0] - 24;
    const I = INSTRUMENTS;
    const swing = (i) => (i % 2 === 1 ? spb * 0.66 : 0) + Math.floor(i / 2) * spb; // swung eighth offset
    const straight = (i) => i * spb * 0.5;
    const scale = scaleFor(chord[1]);
    const motif = composeMotif(motifRand, beats, tr.style === 'jazz' || tr.style === 'lofi');
    const half = this.bar % 2;
    let melNote = key + chord[0] + 12 + (chord[1][1] === 3 ? 3 : 4);
    const melody = (inst, octave = 12, vel = 0.9, swingy = false) => {
      motif.filter((n) => Math.floor(n.at / (beats * 2)) === half).forEach((n) => {
        const slot = n.at % (beats * 2);
        const t = t0 + (swingy ? swing(slot) : straight(slot));
        // walk along the scale, landing on chord tones on strong beats
        const deg = scale[(Math.abs(n.step) + Math.floor(rand() * 3)) % scale.length];
        let target = key + chord[0] + octave + deg;
        if (slot % 2 === 0 && rand() < 0.6) target = notes[Math.floor(rand() * notes.length)] + octave;
        while (target - melNote > 7) target -= 12;
        while (melNote - target > 7) target += 12;
        melNote = target;
        inst(ctx, out, t, target, n.len * spb * 0.5, vel, send);
      });
    };

    switch (tr.style) {
      case 'jazz': {
        // walking bass
        const walk = [0, chord[1][1], 7, chord[1][2] === 7 ? 9 : 5];
        for (let b = 0; b < beats; b++) {
          const approach = b === beats - 1 ? (rand() < 0.5 ? 11 : 1) : walk[b];
          I.bass(ctx, out, t0 + b * spb, bass + (b === beats - 1 ? approach - 12 + 12 : walk[b]), spb * 0.9, b === 0 ? 1 : 0.8);
        }
        // comping on the "and" of 2 and on 4
        for (const at of [swing(3), swing(6)]) notes.slice(1).forEach((n) => I.piano(ctx, out, t0 + at, n, spb * 0.4, 0.5, send));
        // ride + brushes
        [0, 2, 3, 4, 6, 7].forEach((i) => noiseHit(ctx, out, t0 + swing(i), { freq: 8000, gain: i % 2 ? 0.018 : 0.03, d: i % 2 ? 0.08 : 0.22 }));
        [1, 3].forEach((b) => noiseHit(ctx, out, t0 + b * spb, { type: 'bandpass', freq: 2200, q: 0.5, gain: 0.04, d: 0.22, a: 0.03 }));
        melody(I.piano, 12, 0.75, true);
        break;
      }
      case 'piano': {
        const lh = [notes[0] - 12, notes[2] - 12, notes[1], notes[2], notes[3] ?? notes[0] + 12, notes[2], notes[1], notes[2] - 12];
        for (let i = 0; i < beats * 2; i++) I.piano(ctx, out, t0 + straight(i) + rand() * 0.012, lh[i % lh.length], spb * 0.5, i === 0 ? 0.7 : 0.42, send);
        melody(I.piano, 12, 0.8);
        break;
      }
      case 'acoustic': {
        const pattern = [0, 2, 1, 2, 0, 3, 1, 2];
        const voicing = [notes[0] - 12, notes[1], notes[2], notes[0] + 12];
        for (let i = 0; i < beats * 2; i++) {
          const n = i % 4 === 0 ? bass + 12 : voicing[pattern[i % pattern.length]];
          I.pluck(ctx, out, t0 + straight(i) + rand() * 0.01, n, spb * 0.5, i % 4 === 0 ? 1 : 0.7, send);
        }
        noiseHit(ctx, out, t0 + spb, { type: 'bandpass', freq: 5000, gain: 0.015, d: 0.07 });
        noiseHit(ctx, out, t0 + spb * 3, { type: 'bandpass', freq: 5000, gain: 0.015, d: 0.07 });
        if (this.bar % 4 >= 2) melody(I.pluck, 12, 0.6);
        break;
      }
      case 'cinema': {
        I.bass(ctx, out, t0, bass + 12, spb * 0.8, 1);
        for (let b = 1; b < beats; b++) notes.slice(0, 3).forEach((n) => I.piano(ctx, out, t0 + b * spb, n, spb * 0.4, 0.42, send));
        melody(I.reed, 12, 0.9);
        if (this.bar % 2 === 0) crackle(ctx, out, t0, spb * beats, 1);
        break;
      }
      case 'christmas': {
        I.bass(ctx, out, t0, bass + 12, spb * 1.8, 0.7);
        I.bass(ctx, out, t0 + spb * 2, bass + 19, spb * 1.8, 0.6);
        notes.forEach((n) => I.piano(ctx, out, t0, n, spb * 2, 0.35, send));
        notes.forEach((n) => I.piano(ctx, out, t0 + spb * 2, n, spb * 2, 0.3, send));
        for (let i = 0; i < beats * 2; i++) noiseHit(ctx, out, t0 + straight(i), { freq: 6500, q: 2, gain: i % 2 ? 0.012 : 0.022, d: 0.12, a: 0.01 });
        melody(I.bell, 24, 0.85);
        break;
      }
      case 'dreamy': {
        if (this.bar % 2 === 0) notes.forEach((n) => I.pad(ctx, out, t0, n, spb * beats * 2, 0.8, send));
        if (this.bar % 2 === 0) I.bass(ctx, out, t0, bass + 12, spb * beats * 1.8, 0.4);
        const arp = [...notes, notes[1] + 12, notes[2] + 12];
        for (let i = 0; i < beats * 2; i += 1) if (rand() < 0.7) I.bell(ctx, out, t0 + straight(i), arp[(i + this.bar) % arp.length] + 12, spb, 0.45, send);
        break;
      }
      case 'lofi': {
        kick(ctx, out, t0, 0.9);
        kick(ctx, out, t0 + spb * 2.5, 0.7);
        [1, 3].forEach((b) => noiseHit(ctx, out, t0 + b * spb, { type: 'bandpass', freq: 1800, q: 0.8, gain: 0.09, d: 0.18 }));
        for (let i = 0; i < 8; i++) noiseHit(ctx, out, t0 + swing(i), { freq: 9000, gain: i % 2 ? 0.01 : 0.02, d: 0.04 });
        if (this.bar % 2 === 0) notes.forEach((n) => I.epiano(ctx, out, t0 + 0.02, n, spb * 3, 0.6, send));
        else notes.slice(1).forEach((n) => I.epiano(ctx, out, t0 + swing(3), n, spb * 1.5, 0.45, send));
        I.bass(ctx, out, t0, bass + 12, spb * 1.5, 0.8);
        I.bass(ctx, out, t0 + spb * 2.5, bass + 12 + 7, spb, 0.6);
        crackle(ctx, out, t0, spb * beats, 1.4);
        if (this.bar % 4 === 1 || this.bar % 4 === 2) melody(I.epiano, 12, 0.5, true);
        break;
      }
      default:
    }
  }
}

export const musicEngine = new MusicEngine();
