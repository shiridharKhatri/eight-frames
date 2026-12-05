/**
 * Film stock definitions. Every value is consumed by engine/filters.js which turns
 * them into a colour matrix + tone-curve LUTs. The same pipeline renders the live
 * preview and the exported prints, so what you see is what gets printed.
 *
 * Colour values are 0..1. "warmth" shifts red/blue balance, "fade" lifts the black
 * point, "toe"/"shoulder" shape the tone curve, "split" tints shadows/highlights.
 */
export const FILTERS = [
  {
    id: 'classic-bw',
    name: 'Classic B&W',
    stock: 'Pan 400',
    note: 'Rich contrast, honest greys.',
    mono: true,
    mix: [0.3, 0.59, 0.11],
    contrast: 0.32,
    brightness: 0.02,
    fade: 0.03,
    shoulder: 0.04,
    grain: 0.38,
    vignette: 0.28,
    swatch: ['#1c1a17', '#8d8a84', '#f3f0ea'],
  },
  {
    id: 'silver-gelatin',
    name: 'Silver Gelatin',
    stock: 'Fibre Print',
    note: 'Inky blacks, soft silver highlights.',
    mono: true,
    mix: [0.36, 0.52, 0.12],
    contrast: 0.48,
    brightness: -0.02,
    fade: 0.0,
    toe: 0.08,
    shoulder: 0.1,
    split: { shadow: [0.0, 0.004, 0.012], highlight: [0.012, 0.01, 0.0], amount: 1 },
    grain: 0.28,
    vignette: 0.36,
    swatch: ['#0d0d0f', '#6f6d6b', '#ebe6dc'],
  },
  {
    id: 'sepia',
    name: 'Sepia Memories',
    stock: 'Toned 1920',
    note: 'Warm brown tones, gently faded.',
    mono: true,
    mix: [0.3, 0.59, 0.11],
    tone: { shadow: [0.2, 0.12, 0.07], mid: [0.62, 0.46, 0.3], highlight: [0.98, 0.92, 0.8] },
    contrast: 0.12,
    brightness: 0.03,
    fade: 0.07,
    shoulder: 0.06,
    grain: 0.3,
    vignette: 0.34,
    swatch: ['#3a2416', '#9c7650', '#f1e2c6'],
  },
  {
    id: '1978',
    name: '1978',
    stock: 'Colour 200',
    note: 'Golden highlights, a little faded.',
    saturation: 0.78,
    warmth: 0.55,
    contrast: 0.1,
    brightness: 0.03,
    fade: 0.07,
    shoulder: 0.05,
    split: { shadow: [0.0, 0.02, 0.035], highlight: [0.05, 0.03, -0.03], amount: 1 },
    grain: 0.3,
    vignette: 0.24,
    swatch: ['#3b2f2a', '#c08a4a', '#f4dfae'],
  },
  {
    id: 'faded',
    name: 'Faded Film',
    stock: 'Expired 100',
    note: 'Muted colour, lifted shadows.',
    saturation: 0.55,
    warmth: 0.12,
    contrast: -0.08,
    brightness: 0.05,
    fade: 0.16,
    shoulder: 0.1,
    split: { shadow: [0.0, 0.025, 0.04], highlight: [0.02, 0.015, 0.0], amount: 1 },
    grain: 0.24,
    vignette: 0.16,
    swatch: ['#56565a', '#a59b8a', '#ece4d4'],
  },
  {
    id: 'cinema',
    name: 'Cinema',
    stock: 'Tungsten 500',
    note: 'Deep contrast, quiet grading.',
    saturation: 0.86,
    warmth: 0.06,
    contrast: 0.3,
    brightness: -0.01,
    fade: 0.02,
    toe: 0.04,
    split: { shadow: [-0.01, 0.02, 0.04], highlight: [0.04, 0.02, -0.02], amount: 1 },
    grain: 0.2,
    vignette: 0.48,
    swatch: ['#162024', '#7c6650', '#e9d6b6'],
  },
  {
    id: 'disposable',
    name: 'Disposable',
    stock: 'Flash 800',
    note: 'Warm cast, chunky grain, a little bloom.',
    saturation: 1.04,
    warmth: 0.38,
    contrast: 0.16,
    brightness: 0.05,
    fade: 0.04,
    shoulder: 0.02,
    split: { shadow: [0.0, 0.015, -0.01], highlight: [0.03, 0.01, -0.03], amount: 1 },
    bloom: 0.4,
    grain: 0.5,
    vignette: 0.3,
    swatch: ['#2d2a1c', '#c87e4a', '#f7e7c3'],
  },
  {
    id: 'original',
    name: 'Original',
    stock: 'As Seen',
    note: 'Natural camera colour, no grading.',
    identity: true,
    grain: 0,
    vignette: 0,
    swatch: ['#3b4a5a', '#c49a7a', '#e8e2d8'],
  },
];

export const DEFAULT_FILTER_ID = 'classic-bw';

export const DEFAULT_ADJUSTMENTS = {
  intensity: 1, // 0..1 blend between original and the film stock
  grain: null, // null = use stock default, otherwise 0..1
  vignette: null,
  contrast: 0, // -1..1 added on top of the stock
  warmth: 0, // -1..1
  brightness: 0, // -1..1
  dust: 0.15, // 0..1
  dateStamp: false,
};

export function getFilter(id) {
  return FILTERS.find((f) => f.id === id) || FILTERS.find((f) => f.id === DEFAULT_FILTER_ID);
}
