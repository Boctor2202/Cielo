# Viral formats (Instagram Reels)

1080×1920 reels built from HTML scenes (`window.setT(t)`), like `marketing/coming-soon/`.

| Reel | Source | Length | Cover at |
|---|---|---|---|
| Paper logbook (humour) | `paper-logbook.html` | 18 s | 10.8 s |
| Night quiz (challenge) | `night-quiz.html` | 20 s | 8.3 s |
| The race to 1,500 hours (career) | `race-1500.html` | 20 s | 12 s |
| Launch: "Pilots, stop everything!" | `launch.html` | 36 s | 35.6 s |
| Block time: "Your flight time does NOT start at takeoff" | `block-time.html` | 22 s | 1.5 s |
| 90-day recency: "Your 90 days do NOT start from your last landing" (voice-over) | `recency-90.html` | 53.6 s | 13.5 s |
| January 1st: "your flight hours do NOT go back to zero" (music) | `january-reset.html` | 46 s | 4.25 s |
| Medical: "One day too early, and your medical loses 6 weeks" (voice-over) | `medical-45.html` | 52.5 s | 4.2 s |
| Date line: "This flight takes off in 2027 and lands in 2026" (3D globe, sound effects, voice-over) | `date-line.html` | 43.5 s | 2.7 s |
| Sunrise in the west: "This pilot sees the sun rise in the west" (view from the flight deck, 3D globe, sound effects, voice-over) | `sun-west.html` | 45.5 s | 3 s |
| New Year: midnight from the flight deck, city by city, and 2027 written in the sky (epic orchestra) | `new-year.html` | 31 s | 29.8 s |

Shared: `common.css`, `common.js` (wordmark, particles, timing helpers).

```
node render.cjs night-quiz 20 8.3        # frames-night-quiz/ + cover.png
ffmpeg -y -framerate 30 -i frames-night-quiz/f%04d.png -c:v libx264 -pix_fmt yuv420p -crf 18 -movflags +faststart ../../apps/web/public/social/viral/night-quiz-reel.mp4
node snap.cjs night-quiz 0 4 9           # quick contact sheet (OUT=dir)
```

Night quiz answer (0:44) comes from `packages/core` `computeNight` (EASA civil twilight, sampled along the great circle):
LFPG→LPPT, 7 Dec 2026, 15:30Z–18:10Z; night starts at 17:26Z over northern Portugal.
Captions and the pinned answer comment: `apps/web/public/social/viral/captions.md`.

Block time (`block-time.html`): flight time for aeroplanes runs from the moment the aircraft first moves for the
purpose of taking off until it finally comes to rest (EASA Part-FCL FCL.010, FAA 14 CFR 1.1). The example legs are
illustrative: 18 min taxi out, 84 min airborne, 9 min taxi in; 27 min × 400 flights = 180 h.

90-day recency (`recency-90.html`): 3 takeoffs and landings as sole manipulator of the controls in the preceding 90
days, same type or class, 1 at night to carry passengers at night unless IR (EASA FCL.060(b); FAA 61.57). Landings on
3 Oct, 19 Oct, 6 Nov: passengers until 31 Dec (3 Oct + 89 days, as `packages/core` `currency.ts` counts), not 3 Feb.
Recency voice-over: Buzzy, MiniMax speech-2.8-hd, voice English_Trustworthy_Man, 7 clips trimmed and sped up 1.05×,
cues in `recency-90.html` (`C`); music `true-false-01-music.mp3` (branch claude/reel-vrai-faux-nuit) at 13 %, fade out
at 51.6 s. Mixed track: `marketing/audio/recency-90-mix.m4a`.

January reset (`january-reset.html`): EASA ORO.FTL.210(b), 100 h in 28 days, 900 h per calendar year, 1,000 h in 12 consecutive
calendar months; FAA 14 CFR 117.23(b). Illustrative example: Jan and Feb 2026 20 h each, Mar to Dec 85 h a month (890 h), Jan 2027 90 h:
Mar 2026 to Jan 2027 = 940 h, so 60 h left for February. Sums are checked in the page. Music: `true-false-01-music.mp3`
(branch claude/reel-vrai-faux-nuit). Render: `node render-fast.cjs january-reset 4.25` (4 pages in parallel, JPEG frames).

Medical (`medical-45.html`): EASA MED.A.045, revalidation up to 45 days before expiry counts from the previous expiry date, otherwise a
renewal counts from the examination. 16 May and 15 May 2027 are 45 and 46 days before 30 June 2027 (checked in the page). Type rating:
FCL.740, 3 months. FAA: 14 CFR 61.23, counted from the month of the examination. Voice-over: `medical-45-voice.md`. The phone shows
the wording of the app's own notification (`docs.notifReval`), at its default hour (9:00).

Date line (`date-line.html`): Hong Kong 1 Jan 2027 00:20 (UTC+8) to Los Angeles 31 Dec 2026 20:30 (UTC-8), 12 h 10, checked in the page:
16:20 UTC on 31 Dec to 04:30 UTC on 1 Jan. Illustrative times, close to flights of this kind on 1 January 2025. The date to log: EASA
AMC1 FCL.050, column 1 is the date on which the flight commences, and times are in UTC. `globe.js` draws the Earth (WebGL2: NASA Blue
Marble and night lights from the MIT package three-globe, real position of the sun, clouds made up). Sound effects: `sfx-date-line.py`;
music as January reset. Render: `node render-fast.cjs date-line 2.7` (about 5 minutes); mixed track `marketing/audio/date-line-mix.m4a`.
Voice-over: `date-line-voice.md`, placed by `voice-date-line.py`.

Sunrise in the west (`sun-west.html`): illustrative flight Helsinki to Seattle, take-off 22 Mar 2027 17:25 UTC (19:25 local), landing 02:42 UTC
(19:42 local), 9 h 17 on the great circle at a constant 827 km/h. Everything is computed in the page from the position of the sun: end of night
(sun 6° below the horizon, EASA FCL.010 and civil twilight) at 2 h 03, first sun seen from 11,000 m at 2 h 35, azimuth 291°, second sunset at
9 h 06, landing with the sun 3.7° below the horizon (day). 2:03 of night is also what `packages/core` `computeNight` gives (123 min). The Earth's
surface turns at 1,670 km/h × cos(latitude), 324 km/h at the northernmost point. `sky.js` draws the view above the clouds (WebGL2, real height
and direction of the sun, disc enlarged). Sound effects: `sfx-sun-west.py`; same music; voice-over
`sun-west-voice.md`, placed by `voice-sun-west.py`. Mixed track: `marketing/audio/sun-west-mix.m4a`.

New Year (`new-year.html`): every cut and firework is on the beat (120 beats a minute from t = 3 s). Music: epic orchestra, Buzzy
(ElevenLabs Music, `music_v2`), placed by `mix-new-year.py`; fireworks' sounds: `sfx-new-year.py`. 26 hours: first midnight at UTC+14 (Kiritimati, 10:00 UTC on
31 Dec), last one at UTC-12 (uninhabited islands, 12:00 UTC on 1 Jan). The UTC clock and the midnight meridian follow the 12 cities.
Mixed track: `marketing/audio/new-year-mix.m4a`.

## Quality standard (every new reel)

Reference: `date-line.html`, approved by the owner on 29 December 2026 ("il faut que tous les reels aient la même qualité").

- **A real scene, not slides**: a 3D or illustrated set that fits the subject (`globe.js` for anything with a route, night, time
  zones or distance), with a camera that moves all the time. No plain background with text appearing on it.
- **Hook** readable on the first frame, surprising, resolved visually within 3 seconds; moving object from frame 0.
- **The technical point is shown, not told**: an animated object carries it (split-flap dates, instrument, logbook line), one idea
  per scene, then a question the viewer can answer in the comments.
- **Sound effects made for the picture** (start from `sfx-date-line.py`) on each impact, flip and transition, over the music, and a voice-over cut to
  the scenes, music lowered under it; -14 LUFS.
- **Layout**: no text over the plane or another text, cards inside the 60 px margins, key content between y = 250 and y = 1500.
- **Facts**: figures computed in the page, rule and source in this file, no airline named.
- **Checks before sending**: contact sheet of every scene, a close look at the key transition, cover, duration, sound level.
