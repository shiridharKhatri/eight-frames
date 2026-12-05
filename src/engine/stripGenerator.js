import { getTheme, PAPER_COLORS } from '../data/themes.js';
import { createCanvas, renderFilmFrame, PHOTO_ASPECT } from './imageProcessor.js';
import { prng } from './filters.js';

export const STRIP_WIDTH = 1200;
export const STRIP_HEIGHT = 3600;
export const COMBINED_WIDTH = 2600;
export const COMBINED_HEIGHT = 3800;

const FONT = {
  display: '"Anton", "Oswald", Impact, sans-serif',
  serif: '"Playfair Display", Georgia, serif',
  hand: '"Caveat", "Bradley Hand", cursive',
  type: '"Special Elite", "Courier New", monospace',
};

export async function ensureFonts() {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load('40px "Anton"'),
      document.fonts.load('40px "Playfair Display"'),
      document.fonts.load('italic 40px "Playfair Display"'),
      document.fonts.load('40px "Caveat"'),
      document.fonts.load('40px "Special Elite"'),
    ]);
  } catch {
    /* fall back to system fonts */
  }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function roman(n) {
  const map = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}
export function formatDate(date, fmt) {
  const d = date.getDate();
  const mth = date.getMonth();
  const y = date.getFullYear();
  switch (fmt) {
    case 'none': return '';
    case 'short': return `${String(d).padStart(2, '0')}.${String(mth + 1).padStart(2, '0')}.${String(y).slice(-2)}`;
    case 'us': return `${MONTHS[mth].slice(0, 3)} ${d}, ${y}`;
    case 'roman': return `${roman(d)} · ${roman(mth + 1)} · ${roman(y)}`;
    case 'long':
    default: return `${String(d).padStart(2, '0')} ${MONTHS[mth]} ${y}`;
  }
}

export function serialNumber(seed, letter = 'A') {
  const r = prng(seed);
  const a = String(Math.floor(r() * 90 + 10));
  const b = String(Math.floor(r() * 9000 + 1000));
  return `Nº ${a}-${b}-${letter}`;
}

export function resolveStripStyle(options = {}) {
  const theme = getTheme(options.themeId);
  const paperOverride = PAPER_COLORS.find((p) => p.id === options.paperColor)?.value;
  const paper = paperOverride || theme.paper;
  const dark = luminance(paper) < 0.35;
  let ink = theme.ink;
  if (paperOverride) {
    // keep text legible when the user swaps the paper colour
    if (dark) ink = luminance(theme.ink) > 0.5 ? theme.ink : '#F1E3CC';
    else ink = luminance(theme.ink) > 0.5 ? '#392A22' : theme.ink;
  }
  return {
    theme,
    paper,
    ink,
    accent: theme.accent,
    dark,
    border: clampNum(options.border ?? theme.border, 30, 160),
    spacing: clampNum(options.spacing ?? theme.spacing, 8, 90),
  };
}

function clampNum(v, lo, hi) { return Math.max(lo, Math.min(hi, Number(v) || lo)); }
function luminance(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Geometry for a strip at base resolution (1200×3600). Photos are 4:3 — the same
 * aspect as the live preview — and shrink (staying centred) if a large border or
 * spacing would otherwise squeeze the footer below its minimum.
 */
export function computeStripLayout({ border = 64, spacing = 30, headerHeight = 0, width = STRIP_WIDTH, height = STRIP_HEIGHT, footerMin = 330 } = {}) {
  const top = border + headerHeight;
  let pw = width - border * 2;
  let ph = pw / PHOTO_ASPECT;
  const available = height - top - footerMin - spacing * 3;
  if (ph * 4 > available) {
    ph = available / 4;
    pw = ph * PHOTO_ASPECT;
  }
  pw = Math.round(pw);
  ph = Math.round(ph);
  const x = Math.round((width - pw) / 2);
  const rects = [0, 1, 2, 3].map((i) => ({ x, y: Math.round(top + i * (ph + spacing)), w: pw, h: ph }));
  const footerY = rects[3].y + ph;
  return { width, height, rects, footer: { y: footerY, h: height - footerY }, header: { y: border, h: headerHeight } };
}

// ── drawing helpers ─────────────────────────────────────────
function spacedText(ctx, text, x, y, spacing, align = 'center') {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => {
    ctx.fillText(c, cx, y);
    cx += widths[i] + spacing;
  });
  ctx.textAlign = prevAlign;
  return total;
}

function paperNoise(ctx, w, h, paper, dark, strength, seed) {
  const nw = Math.ceil(w / 3), nh = Math.ceil(h / 3);
  const n = createCanvas(nw, nh);
  const nctx = n.getContext('2d');
  const img = nctx.createImageData(nw, nh);
  const r = prng(seed);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = 128 + (r() - 0.5) * 90;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  nctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = dark ? 'screen' : 'multiply';
  ctx.globalAlpha = (dark ? 0.06 : 0.13) * strength;
  ctx.drawImage(n, 0, 0, w, h);
  ctx.restore();

  // large mottling / foxing
  ctx.save();
  ctx.globalCompositeOperation = dark ? 'screen' : 'multiply';
  for (let i = 0; i < 14; i++) {
    const x = r() * w, y = r() * h, rad = (0.08 + r() * 0.25) * w;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const a = (dark ? 0.025 : 0.06) * strength;
    g.addColorStop(0, dark ? `rgba(255,240,220,${a})` : `rgba(150,110,60,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // edge ageing
  const edge = Math.min(w, h) * 0.09;
  const edgeColor = dark ? 'rgba(0,0,0,0)' : `rgba(120,80,40,${0.22 * strength})`;
  const sides = [
    [0, 0, edge, 0, 0, 0, edge, h],
    [w, 0, w - edge, 0, w - edge, 0, edge, h],
    [0, 0, 0, edge, 0, 0, w, edge],
    [0, h, 0, h - edge, 0, h - edge, w, edge],
  ];
  if (!dark) {
    for (const [x0, y0, x1, y1, rx, ry, rw, rh] of sides) {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, edgeColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(rx, ry, rw, rh);
    }
  }
  ctx.restore();
}

function star4(ctx, x, y, r, fill) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.28;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function star5(ctx, x, y, r, fill, stroke, lw = 3) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
  ctx.restore();
}

function heart(ctx, x, y, s, fill, stroke) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 100, s / 100);
  ctx.beginPath();
  ctx.moveTo(0, 30);
  ctx.bezierCurveTo(-60, -10, -40, -60, 0, -30);
  ctx.bezierCurveTo(40, -60, 60, -10, 0, 30);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = 5; ctx.strokeStyle = stroke; ctx.stroke(); }
  ctx.restore();
}

function flower(ctx, x, y, r, petal, centre) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = petal;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.55, r * 0.32, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = centre;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function sun(ctx, x, y, r, fill, ink) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = fill;
  ctx.lineWidth = r * 0.12;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.62);
    ctx.lineTo(0, -r * 0.95);
    ctx.stroke();
  }
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = r * 0.06; ctx.stroke();
  ctx.restore();
}

function filmRoll(ctx, x, y, s, ink, accent) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.2);
  ctx.fillStyle = accent;
  ctx.fillRect(-s * 0.35, -s * 0.5, s * 0.7, s);
  ctx.fillStyle = ink;
  ctx.fillRect(-s * 0.4, -s * 0.56, s * 0.8, s * 0.1);
  ctx.fillRect(-s * 0.4, s * 0.46, s * 0.8, s * 0.1);
  ctx.fillRect(s * 0.35, -s * 0.2, s * 0.5, s * 0.36);
  ctx.fillStyle = accent;
  for (let i = 0; i < 3; i++) ctx.fillRect(s * 0.42 + i * s * 0.14, -s * 0.16, s * 0.07, s * 0.07);
  ctx.fillStyle = '#F8EEDC';
  ctx.font = `${s * 0.34}px ${FONT.display}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('8', 0, 2);
  ctx.restore();
}

function drawSticker(ctx, id, x, y, size, style) {
  const ink = '#29231F';
  switch (id) {
    case 'star': star5(ctx, x, y, size * 0.5, '#C4A05C', ink, size * 0.04); break;
    case 'heart': heart(ctx, x, y + size * 0.1, size * 1.05, '#A3433D', ink); break;
    case 'sparkle': star4(ctx, x, y, size * 0.55, '#FFF5E4'); star4(ctx, x + size * 0.38, y - size * 0.3, size * 0.2, '#C4A05C'); break;
    case 'flower': flower(ctx, x, y, size * 0.55, '#F1E3CC', '#C4A05C'); break;
    case 'film': filmRoll(ctx, x, y, size * 0.8, ink, '#C4A05C'); break;
    case 'sun': sun(ctx, x, y, size * 0.55, '#C4A05C', ink); break;
    default: star4(ctx, x, y, size * 0.4, style.accent);
  }
}

function holly(ctx, x, y, s, leaf, berry) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = leaf;
  for (const a of [-0.5, 0.5, Math.PI]) {
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    // scalloped leaf
    ctx.bezierCurveTo(s * 0.2, -s * 0.18, s * 0.55, -s * 0.22, s, 0);
    ctx.bezierCurveTo(s * 0.55, s * 0.22, s * 0.2, s * 0.18, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = berry;
  for (const [bx, by] of [[-s * 0.08, -s * 0.12], [s * 0.1, -s * 0.06], [0, s * 0.1]]) {
    ctx.beginPath(); ctx.arc(bx, by, s * 0.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function tape(ctx, x, y, w, h, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(214, 190, 130, 0.72)';
  ctx.beginPath();
  // zig-zag torn ends
  const teeth = 6;
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2);
  for (let i = 0; i <= teeth; i++) ctx.lineTo(w / 2 + (i % 2 ? -6 : 0), -h / 2 + (h / teeth) * i);
  ctx.lineTo(-w / 2, h / 2);
  for (let i = teeth; i >= 0; i--) ctx.lineTo(-w / 2 + (i % 2 ? 6 : 0), -h / 2 + (h / teeth) * i);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(-w / 2, -h / 2, w, h * 0.3);
  ctx.restore();
}

function tornEdgePath(ctx, w, h, seed) {
  const r = prng(seed);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  for (let y = 0; y <= h; y += 14) ctx.lineTo(w - 4 - r() * 14, y);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  for (let y = h; y >= 0; y -= 14) ctx.lineTo(4 + r() * 14, y);
  ctx.closePath();
}

function postageStamp(ctx, x, y, w, h, style) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.05);
  // perforated edge
  ctx.fillStyle = '#FBF6EC';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = style.paper;
  const step = 14;
  for (let i = step / 2; i < w; i += step) {
    ctx.beginPath(); ctx.arc(i, 0, 4.5, 0, Math.PI * 2); ctx.arc(i, h, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = step / 2; i < h; i += step) {
    ctx.beginPath(); ctx.arc(0, i, 4.5, 0, Math.PI * 2); ctx.arc(w, i, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#A3433D';
  ctx.fillRect(12, 12, w - 24, h - 24);
  ctx.fillStyle = '#F8EEDC';
  ctx.font = `${h * 0.42}px ${FONT.display}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('8', w / 2, h * 0.44);
  ctx.font = `${h * 0.1}px ${FONT.type}`;
  ctx.fillText('FRAMES · POSTE', w / 2, h * 0.8);
  star4(ctx, w * 0.24, h * 0.24, h * 0.07, '#C4A05C');
  ctx.restore();
}

function postmark(ctx, x, y, r, ink, date) {
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r * 0.78, 0, Math.PI * 2); ctx.stroke();
  ctx.font = `${r * 0.22}px ${FONT.type}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(date.toUpperCase(), x, y);
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    const yy = y - r * 0.5 + i * r * 0.33;
    ctx.moveTo(x + r * 1.1, yy);
    for (let k = 0; k <= 8; k++) ctx.lineTo(x + r * 1.1 + k * 32, yy + (k % 2 ? 9 : -9));
    ctx.stroke();
  }
  ctx.restore();
}

function drawPhoto(ctx, raw, rect, opts, style, index) {
  const tmp = createCanvas(rect.w, rect.h);
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  if (raw) {
    renderFilmFrame(tctx, raw, rect.w, rect.h, {
      filterId: opts.filterId,
      adjustments: opts.adjustments,
      mirror: opts.mirror,
      seed: (opts.seed || 1) + index * 13,
      forceMono: style.theme.forceMono,
      date: opts.date,
    });
  } else {
    tctx.fillStyle = '#2a2420';
    tctx.fillRect(0, 0, rect.w, rect.h);
  }
  ctx.save();
  // soft contact shadow on the paper
  ctx.shadowColor = style.dark ? 'rgba(0,0,0,0.6)' : 'rgba(41,35,31,0.35)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = style.theme.photoEdge;
  ctx.fillRect(rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4);
  ctx.restore();
  ctx.drawImage(tmp, rect.x, rect.y);
  // fine inner edge, like a darkroom print
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
  ctx.restore();
}

/**
 * Generate a single 4-photo strip. `photos` are raw 4:3 canvases (unfiltered).
 * Returns { canvas, layout }.
 */
export function renderStrip(photos, stripOptions = {}, renderOpts = {}) {
  const { letter = 'A', scale = 1, date = new Date(), seed = 1 } = renderOpts;
  const style = resolveStripStyle(stripOptions);
  const { theme } = style;
  const decor = new Set(theme.decor);
  const headerHeight = decor.has('masthead') ? 190 : 0;
  const footerMin = theme.id === 'polaroid' ? 380 : 330;
  const layout = computeStripLayout({ border: style.border, spacing: style.spacing, headerHeight, footerMin });
  const W = Math.round(STRIP_WIDTH * scale);
  const H = Math.round(STRIP_HEIGHT * scale);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.scale(scale, scale);
  const w = STRIP_WIDTH, h = STRIP_HEIGHT;
  const rand = prng(seed * 31 + letter.charCodeAt(0));

  // paper
  if (decor.has('torn')) {
    tornEdgePath(ctx, w, h, seed + 5);
    ctx.save();
    ctx.clip();
  }
  ctx.fillStyle = style.paper;
  ctx.fillRect(0, 0, w, h);
  paperNoise(ctx, w, h, style.paper, style.dark, theme.texture ?? 0.5, seed * 3 + letter.charCodeAt(0));

  const dateText = formatDate(date, stripOptions.dateFormat ?? 'long');
  const caption = (stripOptions.caption ?? '').trim() || theme.defaultCaption || '';

  // themed borders
  if (decor.has('candy')) {
    for (const yy of [18, h - 30]) {
      for (let x = -40; x < w + 40; x += 48) {
        ctx.fillStyle = (x / 48) % 2 === 0 ? '#A3433D' : '#77795A';
        ctx.beginPath();
        ctx.moveTo(x, yy); ctx.lineTo(x + 24, yy); ctx.lineTo(x + 36, yy + 12); ctx.lineTo(x + 12, yy + 12);
        ctx.fill();
      }
    }
  }
  if (decor.has('airmail')) {
    ctx.save();
    for (let i = -2; i < h / 40 + 2; i++) {
      ctx.fillStyle = i % 2 ? '#A3433D' : '#3a3a5a';
      ctx.beginPath();
      const y0 = i * 40;
      for (const xEdge of [[0, 18], [w - 18, w]]) {
        ctx.moveTo(xEdge[0], y0); ctx.lineTo(xEdge[1], y0 - 18); ctx.lineTo(xEdge[1], y0 + 2); ctx.lineTo(xEdge[0], y0 + 20);
      }
      ctx.globalAlpha = 0.8;
      ctx.fill();
    }
    ctx.restore();
  }
  if (decor.has('sprockets') && style.border >= 48) {
    ctx.fillStyle = style.dark ? 'rgba(241,227,204,0.12)' : 'rgba(41,35,31,0.12)';
    for (let y = 40; y < h - 40; y += 64) {
      for (const x of [style.border * 0.28, w - style.border * 0.28 - 18]) {
        roundRect(ctx, x, y, 18, 26, 4);
        ctx.fill();
      }
    }
  }
  if (decor.has('masthead')) {
    ctx.fillStyle = style.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 92px ${FONT.serif}`;
    ctx.fillText('The Daily Frame', w / 2, style.border + 96);
    ctx.fillRect(style.border, style.border + 120, w - style.border * 2, 5);
    ctx.fillRect(style.border, style.border + 131, w - style.border * 2, 2);
    ctx.font = `22px ${FONT.type}`;
    ctx.textAlign = 'left';
    ctx.fillText(`VOL. VIII — No. ${letter === 'A' ? 1 : 2}`, style.border, style.border + 164);
    ctx.textAlign = 'right';
    ctx.fillText((dateText || 'EXTRA EDITION').toUpperCase(), w - style.border, style.border + 164);
  }

  // photos
  const set = photos.slice(0, 4);
  layout.rects.forEach((rect, i) => drawPhoto(ctx, set[i], rect, { ...renderOpts, date }, style, i + (letter === 'B' ? 4 : 0)));

  // frame numbers
  if (decor.has('frameNumbers')) {
    ctx.save();
    ctx.fillStyle = style.ink;
    ctx.globalAlpha = 0.75;
    ctx.font = `22px ${FONT.type}`;
    ctx.textBaseline = 'middle';
    layout.rects.forEach((r, i) => {
      const n = i + 1 + (letter === 'B' ? 4 : 0);
      ctx.save();
      ctx.translate(r.x - style.border / 2, r.y + r.h / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      spacedText(ctx, `${String(n).padStart(2, '0')}  ▸`, 0, 0, 3);
      ctx.restore();
      ctx.save();
      ctx.translate(r.x + r.w + style.border / 2, r.y + r.h / 2);
      ctx.rotate(Math.PI / 2);
      spacedText(ctx, `${n}A`, 0, 0, 3);
      ctx.restore();
    });
    ctx.restore();
  }
  if (decor.has('stars')) {
    layout.rects.forEach((r, i) => {
      if (style.spacing >= 16 && i < 3) star4(ctx, w / 2, r.y + r.h + style.spacing / 2, Math.min(14, style.spacing * 0.4), style.accent);
    });
    star4(ctx, style.border * 0.5, style.border * 0.5, 14, style.accent);
    star4(ctx, w - style.border * 0.5, style.border * 0.5, 14, style.accent);
  }
  if (decor.has('tape')) {
    layout.rects.forEach((r, i) => {
      tape(ctx, r.x + 30, r.y + 8, 150, 46, -0.6 + rand() * 0.2);
      if (i % 2 === 0) tape(ctx, r.x + r.w - 30, r.y + r.h - 8, 150, 46, -0.6 + rand() * 0.2);
      else tape(ctx, r.x + r.w - 26, r.y + 6, 140, 44, 0.6 + rand() * 0.2);
    });
  }

  // user stickers — tucked onto photo corners
  (stripOptions.stickers || []).forEach((id, i) => {
    const r = layout.rects[(i * 3 + (letter === 'B' ? 1 : 0)) % 4];
    const corner = i % 2 === 0 ? [r.x + r.w - 40, r.y + r.h - 34] : [r.x + 40, r.y + 36];
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    drawSticker(ctx, id, corner[0], corner[1], 110, style);
    ctx.restore();
  });

  // footer
  drawFooter(ctx, layout, style, { caption, dateText, letter, seed, branding: stripOptions.branding !== false, decor, rand });

  if (decor.has('torn')) ctx.restore();
  return { canvas, layout };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFooter(ctx, layout, style, { caption, dateText, letter, seed, branding, decor, rand }) {
  const w = layout.width;
  const { y: fy, h: fh } = layout.footer;
  const cx = w / 2;
  const { theme } = style;
  ctx.save();
  ctx.fillStyle = style.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const lines = [];
  const titleFont = theme.titleFont;
  if (branding) {
    if (titleFont === 'display' || titleFont === 'type') lines.push({ kind: 'brand', h: 112 });
    else lines.push({ kind: 'brand-serif', h: 104 });
    lines.push({ kind: 'tag', h: 40 });
  }
  if (caption) lines.push({ kind: 'caption', h: titleFont === 'hand' || decor.has('handCaption') ? 86 : 64 });
  if (dateText) lines.push({ kind: 'date', h: 44 });
  if (decor.has('serial') || branding) lines.push({ kind: 'serial', h: 36 });

  const total = lines.reduce((a, l) => a + l.h, 0);
  let y = fy + Math.max(40, (fh - total) / 2) + 6;

  for (const line of lines) {
    y += line.h;
    switch (line.kind) {
      case 'brand':
        ctx.font = `${titleFont === 'type' ? '64px ' + FONT.type : '96px ' + FONT.display}`;
        spacedText(ctx, 'EIGHT FRAMES', cx, y - 14, titleFont === 'type' ? 10 : 6);
        break;
      case 'brand-serif':
        ctx.font = titleFont === 'hand' ? `600 100px ${FONT.hand}` : `italic 88px ${FONT.serif}`;
        ctx.fillText(titleFont === 'hand' ? 'Eight Frames' : 'Eight Frames', cx, y - 18);
        break;
      case 'tag': {
        ctx.font = `24px ${FONT.type}`;
        ctx.globalAlpha = 0.8;
        spacedText(ctx, 'A LITTLE TIME MACHINE', cx, y - 10, 6);
        ctx.globalAlpha = 1;
        star4(ctx, cx - 250, y - 18, 10, style.accent);
        star4(ctx, cx + 250, y - 18, 10, style.accent);
        break;
      }
      case 'caption': {
        const hand = titleFont === 'hand' || decor.has('handCaption');
        ctx.font = hand ? `500 74px ${FONT.hand}` : `italic 52px ${FONT.serif}`;
        ctx.fillStyle = decor.has('holly') ? style.accent : style.ink;
        const text = fitText(ctx, caption, w - 160);
        ctx.fillText(text, cx, y - 16);
        ctx.fillStyle = style.ink;
        break;
      }
      case 'date':
        ctx.font = `28px ${FONT.type}`;
        spacedText(ctx, dateText.toUpperCase(), cx, y - 10, 4);
        break;
      case 'serial':
        ctx.font = `20px ${FONT.type}`;
        ctx.globalAlpha = 0.6;
        spacedText(ctx, `${serialNumber(seed, letter)}   ·   STRIP ${letter}`, cx, y - 8, 3);
        ctx.globalAlpha = 1;
        break;
      default:
    }
  }

  // themed footer ornaments
  if (decor.has('holly')) {
    holly(ctx, 130, fy + fh - 120, 70, '#77795A', '#A3433D');
    holly(ctx, w - 130, fy + 110, 70, '#77795A', '#A3433D');
  }
  if (decor.has('postage')) postageStamp(ctx, w - 230, fy + fh - 250, 150, 180, style);
  if (decor.has('postmark')) postmark(ctx, 220, fy + fh - 150, 82, '#3a3a5a', dateText ? dateText.slice(0, 11) : 'EIGHT FRAMES');
  if (decor.has('doodles')) {
    star5(ctx, 120, fy + 100, 34, null, style.accent, 4);
    star5(ctx, w - 140, fy + fh - 110, 26, null, style.ink, 3);
    star4(ctx, w - 110, fy + 130, 16, style.accent);
    ctx.strokeStyle = style.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 40; i++) ctx.lineTo(90 + i * 5, fy + fh - 80 + Math.sin(i / 2.4) * 10);
    ctx.stroke();
  }
  if (decor.has('columns')) {
    ctx.globalAlpha = 0.18;
    const colW = (w - style.border * 2 - 40) / 3;
    for (let c = 0; c < 3; c++) {
      for (let i = 0; i < 4; i++) {
        const lw = colW * (0.7 + rand() * 0.3);
        ctx.fillRect(style.border + c * (colW + 20), fy + fh - 120 + i * 18, lw, 6);
      }
    }
    ctx.globalAlpha = 1;
  }
  if (theme.id === 'classic-cream' || theme.id === 'midnight') {
    // registration marks
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = style.ink;
    ctx.lineWidth = 2;
    for (const [x, yy] of [[60, fy + fh - 60], [w - 60, fy + fh - 60]]) {
      ctx.beginPath(); ctx.arc(x, yy, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 22, yy); ctx.lineTo(x + 22, yy); ctx.moveTo(x, yy - 22); ctx.lineTo(x, yy + 22); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function fitText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}

/** Two strips side by side on one print-ready sheet (~2600×3800). */
export function renderCombined(stripA, stripB, stripOptions = {}, { date = new Date(), scale = 1 } = {}) {
  const W = Math.round(COMBINED_WIDTH * scale);
  const H = Math.round(COMBINED_HEIGHT * scale);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const style = resolveStripStyle(stripOptions);
  const bg = style.dark ? '#2b2621' : '#E6D6BA';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, COMBINED_WIDTH, COMBINED_HEIGHT);
  paperNoise(ctx, COMBINED_WIDTH, COMBINED_HEIGHT, bg, style.dark, 0.6, 99);
  const gap = 80;
  const x0 = (COMBINED_WIDTH - STRIP_WIDTH * 2 - gap) / 2;
  const y0 = 70;
  [stripA, stripB].forEach((s, i) => {
    ctx.save();
    ctx.shadowColor = 'rgba(30,20,10,0.35)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 10;
    ctx.drawImage(s, x0 + i * (STRIP_WIDTH + gap), y0, STRIP_WIDTH, STRIP_HEIGHT);
    ctx.restore();
  });
  ctx.fillStyle = style.dark ? 'rgba(241,227,204,0.7)' : 'rgba(57,42,34,0.75)';
  ctx.font = `30px ${FONT.type}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  spacedText(ctx, `EIGHT FRAMES  ✦  8 POSES · 1 SONG · 2 STRIPS  ✦  ${formatDate(date, 'long').toUpperCase()}`, COMBINED_WIDTH / 2, y0 + STRIP_HEIGHT + (COMBINED_HEIGHT - y0 - STRIP_HEIGHT) / 2, 5);
  return canvas;
}

/** Full render of both strips + combined sheet. Yields between steps so the UI can animate progress. */
export async function generatePrints(photos, stripOptions, renderOpts = {}, onProgress = () => {}) {
  await ensureFonts();
  const tick = () => new Promise((r) => setTimeout(r, 0));
  onProgress(0.1, 'Preparing your negatives...');
  await tick();
  const a = renderStrip(photos.slice(0, 4), stripOptions, { ...renderOpts, letter: 'A' });
  onProgress(0.45, 'Developing your memories...');
  await tick();
  const b = renderStrip(photos.slice(4, 8), stripOptions, { ...renderOpts, letter: 'B' });
  onProgress(0.75, 'Applying the finishing touches...');
  await tick();
  const combined = renderCombined(a.canvas, b.canvas, stripOptions, renderOpts);
  onProgress(1, 'Getting your prints ready...');
  return { stripA: a.canvas, stripB: b.canvas, combined, layout: a.layout };
}
