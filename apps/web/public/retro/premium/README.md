Files of the 2026 retrospective (`../2026.html`).

- `globe.js`, `*.webp`: the Earth (NASA Blue Marble / Black Marble images, public domain).
- `world.js`: coastlines and borders (Natural Earth, public domain).
- `sunset.webp`: wing photo from `public/immersive/aircraft/airliner/`.
- `types.js`: aircraft names by ICAO designator, extracted from `packages/reference-data/src/index.ts`.
- `ac/<ICAO code>.webp`: the pilot's aircraft of the year, a real side photo cut out, unmarked and relit against the sunrise,
  with the three dots of the Geardown logo on the fin. Made with `marketing/retro-aircraft/` (one JSON per type).
  Photos from Wikimedia Commons: C68A, A320 (Pasci23456, CC0), AT76 (jan hendrik de wit, CC0), E50P (Jim van de Burgt, CC0),
  C510 (Craig Sunter, CC BY 2.0), C172, TB20 (GerardvdSchaaf, CC BY 2.0), BCS3, B38M, B738 (4300streetcar, CC BY 4.0).
- `save.js`: the reel as an MP4 (H.264, 1080 × 1920), drawn and encoded on the pilot's device; `?play&save` starts with it.
- `mp4-muxer.js`: https://github.com/Vanilagy/mp4-muxer 5.2.2 (MIT).
