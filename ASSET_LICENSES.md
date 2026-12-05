# Asset licences — Eight Frames

Everything the app ships is either original work created for this project or an openly
licensed font bundled locally. No images, sounds or music are downloaded at runtime, and
there are no external URLs.

| Asset | File path | Source | Creator | Licence | Attribution required |
|---|---|---|---|---|---|
| Anton (display type) | bundled from `@fontsource/anton` → `dist/assets/anton-*.woff2` | https://fonts.google.com/specimen/Anton | Vernon Adams | SIL Open Font License 1.1 | No (licence text ships in `node_modules/@fontsource/anton/LICENSE`) |
| Playfair Display (editorial serif) | `@fontsource/playfair-display` | https://fonts.google.com/specimen/Playfair+Display | Claus Eggers Sørensen | SIL OFL 1.1 | No |
| Special Elite (typewriter labels) | `@fontsource/special-elite` | https://fonts.google.com/specimen/Special+Elite | Astigmatic | Apache License 2.0 | No (keep licence notice) |
| Caveat (handwritten notes) | `@fontsource/caveat` | https://fonts.google.com/specimen/Caveat | Impallari Type | SIL OFL 1.1 | No |
| Paper, fibre, mottling, grain, scratch, stamp-ink textures | `src/styles/textures.css` (inline SVG `feTurbulence`) | Original, procedural | Eight Frames project | Project licence | No |
| Film grain, dust, vignette, bloom, date stamp on photos | `src/engine/imageProcessor.js` | Original, procedural (Canvas) | Eight Frames project | Project licence | No |
| Strip themes, stars, stamps, tape, holly, postage stamp, postmark, stickers | `src/engine/stripGenerator.js` | Original, procedural (Canvas) | Eight Frames project | Project licence | No |
| Printer, curtain, radio, film reels, negatives | `src/components/**` (CSS/SVG) | Original | Eight Frames project | Project licence | No |
| Shutter, countdown tick, flash whine, printer motor, paper drop, bell, darkroom hum | `src/engine/audioEngine.js` | Original, synthesised with Web Audio | Eight Frames project | Project licence | No |
| All 14 music tracks (jazz, piano, acoustic, cinema, Christmas, dreamy, lo-fi) | `src/data/music.js` + `src/engine/musicEngine.js` | Original compositions, generated live with Web Audio | Eight Frames project | Project licence | No |
| App icon / favicon | `public/favicon.svg`, `public/assets/icons/*` | Original | Eight Frames project | Project licence | No |
| Icons in buttons | `lucide-react` | https://lucide.dev | Lucide contributors | ISC | No |
| Test fixture photos | `tests/fixtures/photo-*.jpg` | Generated with FFmpeg `testsrc2` | Eight Frames project | Project licence | No |

The `public/assets/{textures,music,sounds,stickers}` folders are intentionally empty:
those assets are procedural. Music a user loads with **Your own record** stays on their
device and is their responsibility.
