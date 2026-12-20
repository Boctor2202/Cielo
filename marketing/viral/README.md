# Viral formats (Instagram Reels)

1080×1920 reels built from HTML scenes (`window.setT(t)`), like `marketing/coming-soon/`.

| Reel | Source | Length | Cover at |
|---|---|---|---|
| Paper logbook (humour) | `paper-logbook.html` | 18 s | 10.8 s |
| Night quiz (challenge) | `night-quiz.html` | 20 s | 8.3 s |
| The race to 1,500 hours (career) | `race-1500.html` | 20 s | 12 s |
| Launch: "Pilots, stop everything!" | `launch.html` | 36 s | 35.6 s |
| True or false #1: night on a day flight | `night-day-flight.html` | 79 s | 23 s |

Shared: `common.css`, `common.js` (wordmark, particles, timing helpers).

```
node render.cjs night-quiz 20 8.3        # frames-night-quiz/ + cover.png
ffmpeg -y -framerate 30 -i frames-night-quiz/f%04d.png -c:v libx264 -pix_fmt yuv420p -crf 18 -movflags +faststart ../../apps/web/public/social/viral/night-quiz-reel.mp4
node snap.cjs night-quiz 0 4 9           # quick contact sheet (OUT=dir)
```

Night quiz answer (0:44) comes from `packages/core` `computeNight` (EASA civil twilight, sampled along the great circle):
LFPG→LPPT, 7 Dec 2026, 15:30Z–18:10Z; night starts at 17:26Z over northern Portugal.
Captions and the pinned answer comment: `apps/web/public/social/viral/captions.md`.

True or false #1: voice `marketing/audio/true-false-01-night-en-v2.mp3` (Aussie Bloke, +0.2 s), music `true-false-01-music.mp3` at 14 %, fade out at 76.5 s; render `node render.cjs night-day-flight 79 23`.
Flight data from `computeNight` / `sunElevation` every 5 min along the great circle (script: `marketing/scripts/vrai-ou-faux-01-nuit.md`).
