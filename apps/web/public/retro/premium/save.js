/* The retrospective as a file: every image is drawn again on one canvas, encoded by the phone itself (WebCodecs) and wrapped
   in an MP4. Nothing is sent anywhere. Loaded by ../2026.html only when the pilot asks for the video. */
(() => {
  const W = 1080, H = 1920, FPS = 30;
  const X = {
    en: { get: "Fetching your video", mk: "Making your video", keep: "Keep this screen open. It takes one to three minutes.", ok: "Your video is ready", save: "Save or share", dl: "Download the video", hint: "Choose “Save Video” to find it in your photos.", back: "Back", no: "The video could not be made on this device.", tip: "You can record your screen while it plays, or open Geardown on a computer." },
    fr: { get: "Récupération de votre vidéo", mk: "Création de votre vidéo", keep: "Gardez cet écran ouvert. Il faut une à trois minutes.", ok: "Votre vidéo est prête", save: "Enregistrer ou partager", dl: "Télécharger la vidéo", hint: "Choisissez « Enregistrer la vidéo » pour la retrouver dans vos photos.", back: "Retour", no: "La vidéo n’a pas pu être créée sur cet appareil.", tip: "Vous pouvez enregistrer l’écran pendant la lecture, ou ouvrir Geardown sur un ordinateur." },
    es: { get: "Obteniendo tu vídeo", mk: "Creando tu vídeo", keep: "Deja esta pantalla abierta. Tarda de uno a tres minutos.", ok: "Tu vídeo está listo", save: "Guardar o compartir", dl: "Descargar el vídeo", hint: "Elige «Guardar vídeo» para encontrarlo en tus fotos.", back: "Volver", no: "No se ha podido crear el vídeo en este dispositivo.", tip: "Puedes grabar la pantalla durante la reproducción o abrir Geardown en un ordenador." },
    de: { get: "Ihr Video wird geladen", mk: "Ihr Video wird erstellt", keep: "Lassen Sie diesen Bildschirm offen. Es dauert ein bis drei Minuten.", ok: "Ihr Video ist fertig", save: "Sichern oder teilen", dl: "Video herunterladen", hint: "Wählen Sie „Video sichern“, um es in Ihren Fotos zu finden.", back: "Zurück", no: "Das Video konnte auf diesem Gerät nicht erstellt werden.", tip: "Sie können den Bildschirm während der Wiedergabe aufnehmen oder Geardown am Computer öffnen." },
  }[LG];

  // ---- one image of the reel, drawn from the page: the two canvases, the veils, then the texts and boxes of the visible scenes
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const c = out.getContext("2d", { alpha: false });
  const veil = (stops, a = 1) => {
    if (a <= 0) return;
    const G = c.createLinearGradient(0, 0, 0, H);
    stops.forEach(([p, k]) => G.addColorStop(p, k));
    c.globalAlpha = a;
    c.fillStyle = G;
    c.fillRect(0, 0, W, H);
  };
  const box = (x, y, w, h, r) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
  };
  /** a computed CSS linear-gradient as a canvas one */
  const gradient = (css, r) => {
    const m = css.match(/^linear-gradient\((?:(-?[\d.]+)deg, )?(.*)\)$/);
    if (!m) return null;
    const a = ((m[1] === undefined ? 180 : +m[1]) * Math.PI) / 180, s = Math.sin(a), k = -Math.cos(a), l = (Math.abs(r.width * s) + Math.abs(r.height * k)) / 2;
    const mx = r.left + r.width / 2, my = r.top + r.height / 2, G = c.createLinearGradient(mx - s * l, my - k * l, mx + s * l, my + k * l);
    const st = m[2].match(/rgba?\([^)]*\)(?: [\d.]+%)?/g) ?? [];
    st.forEach((x, i) => {
      const p = x.match(/ ([\d.]+)%$/);
      G.addColorStop(p ? +p[1] / 100 : i / Math.max(1, st.length - 1), x.replace(/ [\d.]+%$/, ""));
    });
    return G;
  };
  const range = document.createRange();
  const text = (n, st) => {
    const s = n.data;
    if (!s.trim()) return;
    c.font = `${st.fontWeight} ${st.fontSize} Manrope, system-ui, sans-serif`;
    c.fillStyle = st.color;
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    const up = st.textTransform === "uppercase", ls = parseFloat(st.letterSpacing) || 0, asc = c.measureText("H").fontBoundingBoxAscent, dsc = c.measureText("H").fontBoundingBoxDescent;
    // letter by letter: spacing, kerning and figures of equal width stay where the page puts them
    for (let i = 0; i < s.length; i++) {
      let ch = s[i];
      if (/[\uD800-\uDBFF]/.test(ch)) ch += s[++i] ?? "";
      if (!ch.trim()) continue;
      range.setStart(n, i - ch.length + 1);
      range.setEnd(n, i + 1);
      const r = range.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      if (up) ch = ch.toUpperCase();
      const dx = /\d/.test(ch) ? (r.width - ls - c.measureText(ch).width) / 2 : 0;
      c.fillText(ch, r.left + dx, r.top + (r.height - asc - dsc) / 2 + asc);
    }
  };
  const svg = (e) => {
    const r = e.getBoundingClientRect(), v = e.viewBox.baseVal, k = Math.min(r.width / v.width, r.height / v.height);
    c.save();
    c.translate(r.left + (r.width - v.width * k) / 2, r.top + (r.height - v.height * k) / 2);
    c.scale(k, k);
    c.lineCap = c.lineJoin = "round";
    for (const s of e.children) {
      const p = s.tagName === "path" ? new Path2D(s.getAttribute("d")) : new Path2D();
      if (s.tagName === "circle") p.arc(+s.getAttribute("cx"), +s.getAttribute("cy"), +s.getAttribute("r"), 0, 7);
      const of = (n) => s.getAttribute(n) ?? e.getAttribute(n), f = of("fill"), l = of("stroke");
      if (f && f !== "none") (c.fillStyle = f), c.fill(p);
      if (l && l !== "none") (c.strokeStyle = l), (c.lineWidth = +of("stroke-width")), c.stroke(p);
    }
    c.restore();
  };
  const nums = (s) => (s.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
  const sun = (e) => {
    const [x, y] = nums(e.style.transform);
    c.save();
    c.globalAlpha *= +e.style.opacity;
    c.translate(x, y);
    const glow = (rx, ry, st) => {
      c.save();
      c.scale(1, ry / rx);
      const G = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      st.forEach(([p, k]) => G.addColorStop(p, k));
      c.fillStyle = G;
      c.fillRect(-rx, -rx, 2 * rx, 2 * rx);
      c.restore();
    };
    glow(450, 450, [[0, "rgba(255,246,226,1)"], [0.03, "rgba(255,232,190,.95)"], [0.08, "rgba(255,190,110,.42)"], [0.26, "rgba(255,140,70,.16)"], [0.55, "rgba(255,110,60,.05)"], [1, "rgba(255,110,60,0)"]]);
    glow(750, 8, [[0, "rgba(255,226,180,.55)"], [0.45, "rgba(255,170,100,.16)"], [1, "rgba(255,170,100,0)"]]);
    c.restore();
  };
  const plane = (e) => {
    const [x, y, r, k] = nums(e.style.transform), i = e.firstElementChild;
    if (!i.naturalWidth) return;
    const w = parseFloat(i.style.width), h = (w * i.naturalHeight) / i.naturalWidth;
    c.save();
    c.translate(x, y);
    c.rotate((r * Math.PI) / 180);
    c.scale(k, k);
    c.drawImage(i, -w / 2, -h / 2, w, h);
    c.restore();
  };
  const node = (e) => {
    const st = getComputedStyle(e), o = +st.opacity;
    if (o <= 0.003 || st.visibility === "hidden") return;
    if (e.id === "sun") return sun(e);
    if (e.id === "ac") return plane(e);
    c.save();
    c.globalAlpha *= o;
    const r = e.getBoundingClientRect(), tf = e.style.transform;
    if (tf) {
      // the page is laid out without its transforms meanwhile (.saving): each one is applied here, around the middle
      const m = new DOMMatrix(tf), x = r.left + r.width / 2, y = r.top + r.height / 2;
      c.translate(x, y);
      c.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      c.translate(-x, -y);
    }
    if (e.tagName === "svg") svg(e);
    else {
      const card = e.classList.contains("card"), rad = st.borderRadius.split(" ").map(parseFloat), g = st.backgroundImage !== "none" && r.width > 0.5 && r.height > 0.5 ? gradient(st.backgroundImage, r) : null;
      if (g || (st.backgroundColor !== "rgba(0, 0, 0, 0)" && r.width > 0.5)) {
        c.save();
        if (card) (c.shadowColor = "rgba(0,0,0,.6)"), (c.shadowBlur = 120), (c.shadowOffsetY = 40);
        if (e.tagName === "U" && e.parentElement.classList.contains("on")) (c.shadowColor = "rgba(242,200,121,.45)"), (c.shadowBlur = 50);
        c.fillStyle = g ?? st.backgroundColor;
        box(r.left, r.top, r.width, r.height, rad);
        c.fill();
        c.restore();
      }
      if (card) {
        c.strokeStyle = "rgba(255,255,255,.13)";
        c.lineWidth = 1.5;
        box(r.left + 0.75, r.top + 0.75, r.width - 1.5, r.height - 1.5, rad[0]);
        c.stroke();
        const G = c.createLinearGradient(0, r.top, 0, r.top + 26);
        G.addColorStop(0, "rgba(255,255,255,.28)");
        G.addColorStop(1, "rgba(255,255,255,0)");
        c.strokeStyle = G;
        c.stroke();
      }
      const p = e.parentElement;
      if (p.classList.contains("stamps")) {
        c.strokeStyle = st.color;
        c.lineWidth = 3;
        box(r.left + 1.5, r.top + 1.5, r.width - 3, r.height - 3, 14.5);
        c.stroke();
        c.lineWidth = 1.5;
        box(r.left + 9.25, r.top + 9.25, r.width - 18.5, r.height - 18.5, 7);
        c.stroke();
      }
      if (p.classList.contains("st") && e.previousElementSibling) {
        const G = c.createLinearGradient(0, r.top + 12, 0, r.top + 104);
        G.addColorStop(0, "rgba(255,255,255,0)");
        G.addColorStop(0.5, "rgba(255,255,255,.35)");
        G.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = G;
        c.fillRect(r.left, r.top + 12, 1, 92);
      }
      for (const n of e.childNodes) n.nodeType === 3 ? text(n, st) : n.nodeType === 1 && node(n);
    }
    c.restore();
  };
  const shot = (t) => {
    setT(t);
    c.globalAlpha = 1;
    c.drawImage($("gl"), 0, 0, W, H);
    c.globalAlpha = +$("ov").style.opacity;
    c.drawImage($("ov"), 0, 0, W, H);
    veil([[0, "rgba(2,4,10,.72)"], [0.25, "rgba(2,4,10,0)"], [0.6, "rgba(2,4,10,0)"], [0.82, "rgba(2,4,10,.9)"], [1, "#02040a"]], +$("v").style.opacity);
    veil([[0, "rgba(2,4,10,.82)"], [0.2, "rgba(2,4,10,.74)"], [0.36, "rgba(2,4,10,0)"], [1, "rgba(2,4,10,0)"]], +$("v2").style.opacity);
    c.globalAlpha = 1;
    for (const s of SC) if (s.o > 0) node(s.e);
    c.globalAlpha = 1;
  };

  // ---- encoding
  const load = (src) =>
    new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = ok;
      s.onerror = no;
      document.head.append(s);
    });
  const config = async () => {
    if (!window.VideoEncoder || !window.VideoFrame) return null;
    // H.264 first: the one the iPhone's Photos and Instagram take
    for (const [codec, mp4] of [["avc1.640028", "avc"], ["avc1.4d0028", "avc"], ["avc1.420028", "avc"], ["vp09.00.40.08", "vp9"]]) {
      const v = { codec, width: W, height: H, bitrate: 5_000_000, framerate: FPS, ...(mp4 === "avc" ? { avc: { format: "avc" } } : {}) };
      const r = await VideoEncoder.isConfigSupported(v).catch(() => null);
      if (r?.supported) return { v, mp4 };
    }
    return null;
  };
  const make = async (progress, stopped) => {
    const cf = await config();
    if (!cf) throw new Error("no encoder");
    if (!window.Mp4Muxer) await load("premium/mp4-muxer.js");
    const target = new Mp4Muxer.ArrayBufferTarget(), mux = new Mp4Muxer.Muxer({ target, video: { codec: cf.mp4, width: W, height: H, frameRate: FPS }, fastStart: "in-memory" });
    let bad = null;
    const enc = new VideoEncoder({ output: (k, m) => mux.addVideoChunk(k, m), error: (e) => (bad = e) });
    enc.configure(cf.v);
    const n = Math.round(LENGTH * FPS);
    try {
      for (let i = 0; i < n; i++) {
        if (bad) throw bad;
        if (stopped()) return null;
        shot(i / FPS);
        const f = new VideoFrame(out, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
        enc.encode(f, { keyFrame: i % (2 * FPS) === 0 });
        f.close();
        // let the encoder and the screen breathe: a phone has little memory for waiting images
        do await new Promise((r) => setTimeout(r, 0));
        while (enc.encodeQueueSize > 3 && !bad && !stopped());
        if (i % 6 === 0) progress(i / n);
      }
      await enc.flush();
      if (bad) throw bad;
      mux.finalize();
      progress(1);
      return new File([target.buffer], "geardown-2026.mp4", { type: "video/mp4" });
    } finally {
      if (enc.state !== "closed") enc.close();
    }
  };

  /** the video already made for this pilot: a short download, nothing to encode; null when it cannot be read */
  const fetched = async (progress, stopped) => {
    try {
      const u = new URL(FILE);
      if (u.protocol !== "https:" || !/\.supabase\.co$/.test(u.hostname)) return null;
      const res = await fetch(u);
      if (!res.ok || !res.body) return null;
      const all = +res.headers.get("content-length") || 21e6, parts = [], rd = res.body.getReader();
      for (let got = 0; ; ) {
        const { done, value } = await rd.read();
        if (done) break;
        if (stopped()) return void rd.cancel();
        parts.push(value);
        got += value.length;
        progress(Math.min(1, got / all));
      }
      return new File(parts, "geardown-2026.mp4", { type: "video/mp4" });
    } catch {
      return null;
    }
  };

  // ---- the screen shown meanwhile
  const css = document.createElement("style");
  css.textContent = `.saving #stage *{transform:none!important}.saving body{transform:none!important}
#sv{position:fixed;inset:0;z-index:20;background:radial-gradient(circle at 50% 30%,#0d2036,#02040a 70%);display:flex;align-items:center;justify-content:center;color:#F3EFE6}
#sv>div{flex:none;width:900px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:34px}#sv h1{font-size:64px;font-weight:300;letter-spacing:-.03em;line-height:1.15}#sv p{font-size:36px;color:#AEB9C8;line-height:1.4}
#sv .ba{width:640px;height:10px;border-radius:10px;background:rgba(255,255,255,.14);overflow:hidden}#sv .ba i{display:block;height:100%;width:0;border-radius:10px;background:linear-gradient(90deg,#22C55E,#86EFAC)}#sv .pc{font-size:90px;font-weight:250;font-variant-numeric:tabular-nums;color:#F3EFE6}
#sv canvas,#sv video{position:static;width:324px;height:576px;border-radius:34px;box-shadow:0 0 0 1.5px rgba(255,255,255,.14),0 30px 90px rgba(0,0,0,.6);background:#02040a}
#sv button{border:0;border-radius:999px;font-weight:700;font-size:40px;padding:28px 60px;background:#22C55E;color:#04140A}#sv button.lk{background:none;color:#AEB9C8;font-weight:500;font-size:34px;padding:20px}`;
  document.head.append(css);

  let busy = false;
  window.saveVideo = async () => {
    if (busy) return;
    busy = true;
    let stop = false, lock = null, link = null;
    const ui = document.createElement("div"), touch = matchMedia("(pointer:coarse)").matches;
    ui.id = "sv";
    const page = (h) => (ui.innerHTML = `<div>${h}</div>`);
    const size = () => (ui.firstChild.style.transform = `scale(${Math.min(innerWidth / 1080, innerHeight / 1500)})`);
    const close = () => {
      stop = true;
      busy = false;
      removeEventListener("resize", size);
      if (link) URL.revokeObjectURL(link);
      ui.remove();
      document.documentElement.classList.remove("saving");
      PLAY.back();
    };
    PLAY.pause();
    document.documentElement.classList.add("saving");
    page(`<canvas width="324" height="576"></canvas><h1>${FILE ? X.get : X.mk}</h1><div class="pc">0 %</div><div class="ba"><i></i></div><p>${FILE ? "" : X.keep}</p><button class="lk">${X.back}</button>`);
    document.body.append(ui);
    size();
    addEventListener("resize", size);
    ui.querySelector("button").onclick = close;
    const pv = ui.querySelector("canvas").getContext("2d"), pc = ui.querySelector(".pc"), ba = ui.querySelector(".ba i");
    try {
      lock = await navigator.wakeLock?.request("screen").catch(() => null);
      const bar = (x) => {
        pc.textContent = `${Math.floor(x * 100)} %`;
        ba.style.width = `${x * 100}%`;
      };
      let file = null;
      if (FILE) {
        shot(2.6);
        pv.drawImage(out, 0, 0, 324, 576);
        file = await fetched(bar, () => stop);
        if (!file && !stop) {
          ui.querySelector("h1").textContent = X.mk;
          ui.querySelector("p").textContent = X.keep;
        }
      }
      if (!file && !stop)
        file = await make((x) => {
          bar(x);
          pv.drawImage(out, 0, 0, 324, 576);
        }, () => stop);
      if (!file) return;
      window.savedVideo = file;
      link = URL.createObjectURL(file);
      const share = touch && navigator.canShare?.({ files: [file] });
      page(`<video src="${link}" muted loop autoplay playsinline></video><h1>${X.ok}</h1><button class="go">${share ? X.save : X.dl}</button><p>${share ? X.hint : ""}</p><button class="lk">${X.back}</button>`);
      size();
      const dl = () => Object.assign(document.createElement("a"), { href: link, download: file.name }).click();
      // a refusal other than "the pilot closed the sheet" falls back on a plain download
      ui.querySelector(".go").onclick = () => (share ? navigator.share({ files: [file] }).catch((e) => e?.name !== "AbortError" && dl()) : dl());
      ui.querySelector(".lk").onclick = close;
    } catch (e) {
      console.warn("video", e);
      if (!stop) {
        page(`<h1>${X.no}</h1><p>${X.tip}</p><button>${X.back}</button><p class="er" style="font-size:24px"></p>`);
        size();
        ui.querySelector(".er").textContent = String(e?.message ?? e).slice(0, 120);
        ui.querySelector("button").onclick = close;
      }
    } finally {
      lock?.release?.().catch(() => undefined);
    }
  };
  window.saveShot = shot;
  window.saveCanvas = out;
})();
