# Getting-started video

A 1 min 55 user guide, 1080×1920, English and French: account, profile, medical, old flights, roster, a flight, signature,
rest of the app. The backbone is the "Getting started" card of the app (`GettingStarted.tsx`).

- `text.js`: chapters, captions and camera (zoom) per beat, in both languages.
- `guide.html?lang=en|fr`: the page that lays it out; `render.cjs <lang> [snap]` makes the frames.
- `capture/`: a record of how the screens were captured. The real iPhone app is exported for the browser from a **separate copy** of
  the repo (never commit that copy's changes): native modules replaced by empty ones, an in-memory database, every
  network call answered locally. `rec.cjs <lang> [chapter…]` then plays `flow.cjs` with a fictional pilot (`data.cjs`) and
  writes `cap/<lang>/<chapter>/`. Put or link `cap/` here before rendering (not committed).

```bash
node render.cjs en
```

```bash
ffmpeg -framerate 30 -i frames-en/f%04d.jpg -i music.m4a -c:v libx264 -pix_fmt yuv420p -crf 20 -c:a aac -b:a 192k -shortest -movflags +faststart getting-started-en.mp4
```
