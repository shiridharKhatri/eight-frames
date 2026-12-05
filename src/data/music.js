/**
 * Every track is ORIGINAL music, composed as data and synthesised live in the
 * browser by engine/musicEngine.js (Web Audio API). Nothing is downloaded, so there
 * is no licensing to worry about. See ASSET_LICENSES.md.
 *
 * Chords use semitone offsets from the track key (MIDI note number).
 */
export const MUSIC_CATEGORIES = [
  { id: 'jazz', name: 'Vintage jazz' },
  { id: 'piano', name: 'Soft piano' },
  { id: 'acoustic', name: 'Acoustic' },
  { id: 'cinema', name: 'Old cinema' },
  { id: 'christmas', name: 'Christmas' },
  { id: 'dreamy', name: 'Dreamy' },
  { id: 'lofi', name: 'Lo-fi memories' },
  { id: 'silent', name: 'Silent session' },
];

// Chord vocabularies (semitones above root)
const M7 = [0, 4, 7, 11];
const m7 = [0, 3, 7, 10];
const D7 = [0, 4, 7, 10];
const M = [0, 4, 7];
const m = [0, 3, 7];
const M9 = [0, 4, 7, 11, 14];
const m9 = [0, 3, 7, 10, 14];
const sus = [0, 5, 7];
const M6 = [0, 4, 7, 9];

export const TRACKS = [
  {
    id: 'jazz-rue',
    category: 'jazz',
    title: 'Rue des Martyrs, 1962',
    artist: 'The Eight Frames Trio',
    style: 'jazz',
    bpm: 112,
    key: 53, // F
    progression: [[2, m7], [7, D7], [0, M7], [0, M6], [9, m7], [2, D7], [7, m7], [0, D7]],
    seed: 11,
  },
  {
    id: 'jazz-booth',
    category: 'jazz',
    title: 'Coin in the Slot',
    artist: 'The Eight Frames Trio',
    style: 'jazz',
    bpm: 128,
    key: 55, // G
    progression: [[0, M7], [9, m7], [2, m7], [7, D7], [4, m7], [9, D7], [2, m7], [7, D7]],
    seed: 23,
  },
  {
    id: 'piano-window',
    category: 'piano',
    title: 'Window Light',
    artist: 'Eight Frames Parlour',
    style: 'piano',
    bpm: 72,
    key: 60, // C
    progression: [[0, M9], [9, m7], [5, M7], [7, sus], [0, M7], [4, m7], [5, M9], [7, M]],
    seed: 5,
  },
  {
    id: 'piano-letters',
    category: 'piano',
    title: 'Letters Never Sent',
    artist: 'Eight Frames Parlour',
    style: 'piano',
    bpm: 66,
    key: 57, // A
    progression: [[0, m9], [5, m7], [10, M7], [3, M7], [8, M7], [5, m7], [7, sus], [7, M]],
    seed: 17,
  },
  {
    id: 'acoustic-porch',
    category: 'acoustic',
    title: 'Front Porch Polaroids',
    artist: 'Eight Frames Strings',
    style: 'acoustic',
    bpm: 96,
    key: 52, // E
    progression: [[0, M], [7, M], [9, m], [5, M], [0, M], [7, M], [5, M], [7, sus]],
    seed: 31,
  },
  {
    id: 'acoustic-roadtrip',
    category: 'acoustic',
    title: 'Postcards from the Coast',
    artist: 'Eight Frames Strings',
    style: 'acoustic',
    bpm: 104,
    key: 50, // D
    progression: [[0, M], [5, M], [9, m], [7, M], [0, M], [4, m], [5, M], [7, M]],
    seed: 41,
  },
  {
    id: 'cinema-matinee',
    category: 'cinema',
    title: 'Saturday Matinée',
    artist: 'The Picture House Orchestra',
    style: 'cinema',
    bpm: 150,
    key: 58, // Bb
    progression: [[0, M], [0, M6], [7, D7], [7, D7], [7, D7], [7, D7], [0, M], [0, M6]],
    seed: 7,
    meter: 3,
  },
  {
    id: 'cinema-intermission',
    category: 'cinema',
    title: 'Intermission Waltz',
    artist: 'The Picture House Orchestra',
    style: 'cinema',
    bpm: 138,
    key: 55,
    progression: [[0, M], [9, m], [2, m], [7, D7], [0, M], [5, M], [7, D7], [0, M]],
    seed: 19,
    meter: 3,
  },
  {
    id: 'christmas-snow',
    category: 'christmas',
    title: 'First Snow on Elm Street',
    artist: 'Eight Frames Carollers',
    style: 'christmas',
    bpm: 92,
    key: 60,
    progression: [[0, M], [9, m], [5, M], [7, D7], [0, M], [4, m], [5, M6], [7, D7]],
    seed: 3,
  },
  {
    id: 'christmas-fireside',
    category: 'christmas',
    title: 'Fireside, 1975',
    artist: 'Eight Frames Carollers',
    style: 'christmas',
    bpm: 84,
    key: 55,
    progression: [[0, M7], [5, M7], [9, m7], [7, D7], [2, m7], [7, D7], [0, M6], [0, M6]],
    seed: 29,
  },
  {
    id: 'dreamy-afterglow',
    category: 'dreamy',
    title: 'Afterglow',
    artist: 'Eight Frames Ensemble',
    style: 'dreamy',
    bpm: 70,
    key: 57,
    progression: [[0, M9], [5, M9], [9, m9], [7, sus]],
    seed: 13,
  },
  {
    id: 'dreamy-slowdissolve',
    category: 'dreamy',
    title: 'Slow Dissolve',
    artist: 'Eight Frames Ensemble',
    style: 'dreamy',
    bpm: 64,
    key: 52,
    progression: [[0, m9], [8, M9], [3, M9], [10, sus]],
    seed: 37,
  },
  {
    id: 'lofi-shoebox',
    category: 'lofi',
    title: 'Shoebox of Photographs',
    artist: 'Eight Frames Tapes',
    style: 'lofi',
    bpm: 80,
    key: 51,
    progression: [[0, M9], [9, m9], [2, m9], [7, D7]],
    seed: 43,
  },
  {
    id: 'lofi-rewind',
    category: 'lofi',
    title: 'Rewind the Afternoon',
    artist: 'Eight Frames Tapes',
    style: 'lofi',
    bpm: 76,
    key: 54,
    progression: [[0, m9], [5, m9], [10, D7], [3, M9]],
    seed: 47,
  },
  {
    id: 'silent',
    category: 'silent',
    title: 'Silence, please',
    artist: '— no music —',
    style: 'silent',
    bpm: 60,
    key: 60,
    progression: [],
    seed: 1,
  },
];

export const TRACK_LENGTH_SECONDS = 96; // each generated piece loops on this length

export function getTrack(id) {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}
