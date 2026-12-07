# Marketing sources

- `launch-plan/`: the launch communication plan (LinkedIn & Instagram). `python3 build.py` writes `geardown-launch.html` from the posts in `build.py` and `template.html`; it is published as the "Geardown Launch Calendar" artifact.
- `roger-videos/`: how the Roger videos were made (finished files in `apps/web/public/social/roger/`).
  - `answers.cjs` asks Roger on geardown.app with the demo account (credentials read from the gitignored `apps/mobile/store.config.json`, never written here) and keeps its real answers (`answers*.json`).
  - `shoot.cjs` / `shoot-add.cjs` replay those answers on a local `next dev` (port 3123) and take the screens; `clean.js` hides the demo/trial notices and the aircraft backdrop.
  - `reel.html` (9:16) and `li.html` (4:5) lay out the videos; `render.cjs` / `render-li.cjs` render the frames, then `ffmpeg -framerate 30 -i frames/f%04d.png -c:v libx264 -pix_fmt yuv420p -crf 18 out.mp4`.
  - The screens (`shots/`, `c-*.png`) and the OpenArt clip (`ai/a2-cut.mp4`, from the OpenArt "Personal Project") are not kept here: re-run the scripts to regenerate them.
- `coming-soon/`: the "coming soon" Reel (`reel.html`, `render.cjs`, then ffmpeg as noted at the top of `render.cjs`) , 4:5 post (`post.html`, `post.cjs`) and 5-slide carousel (`carousel.html`, `carousel.cjs`), without a date; finished files in `apps/web/public/social/coming-soon/`.
- `viral/`: three reels in the formats that work in the niche (paper logbook, night quiz, 1,500 hours).
