// POV opening act for scene.html (CFG.pre): a relatable setup before the app shows up.
// CFG.pre = { dur, pov: "POV: ...", kind: "chat"|"call"|"notif"|"counter"|"alarm", ..., caps: [{at, text}] }
// Built once, then drawn at time t by POVSET(t). Times are seconds from the start of the reel.
(function () {
  const P = window.CFG.pre; if (!P) return;
  const css = `
#pre{position:absolute;inset:0;z-index:8;overflow:hidden;background:#07111F}
#pre .pbg{position:absolute;inset:0;background:radial-gradient(900px 800px at 50% 30%,rgba(34,197,94,.10),transparent 60%),radial-gradient(900px 900px at 50% 110%,rgba(46,94,140,.35),transparent 60%)}
#pre .pov{position:absolute;left:60px;right:60px;top:150px;text-align:center;font-size:76px;font-weight:800;line-height:1.08;letter-spacing:-.02em;text-shadow:0 6px 40px rgba(0,0,0,.6);z-index:3}
#pre .pov span{display:inline-block;margin:0 .11em}
#pre .pov em{font-style:normal;color:#22C55E}
#pre .card{position:absolute;left:60px;right:60px;top:520px;bottom:360px;border-radius:56px;background:#0E1826;box-shadow:0 50px 140px rgba(0,0,0,.6),0 0 0 2px rgba(255,255,255,.07);overflow:hidden}
#pre .cap{position:absolute;left:50px;right:50px;bottom:150px;text-align:center;font-size:64px;font-weight:800;line-height:1.1;z-index:4;text-shadow:0 6px 30px rgba(0,0,0,.8);opacity:0}
#pre .cap em{font-style:normal;color:#22C55E}
/* chat */
#pre .ch{height:150px;display:flex;align-items:center;gap:26px;padding:0 44px;background:#142236;border-bottom:2px solid rgba(255,255,255,.06)}
#pre .av{width:92px;height:92px;border-radius:50%;display:grid;place-items:center;font-size:48px;background:linear-gradient(135deg,#1f6f43,#22C55E)}
#pre .cn{font-size:44px;font-weight:800}#pre .cs{font-size:30px;color:#8FA3B8;font-weight:600;margin-top:6px}
#pre .msgs{position:absolute;left:0;right:0;top:150px;bottom:0;padding:30px 36px;display:flex;flex-direction:column;justify-content:flex-end;gap:22px}
#pre .m{max-width:78%;padding:22px 30px;border-radius:38px;font-size:42px;font-weight:600;line-height:1.22;background:#1C2B40;align-self:flex-start;transform-origin:0 100%}
#pre .m.me{align-self:flex-end;background:#1E8F4E;transform-origin:100% 100%}
#pre .m .who{display:block;font-size:28px;font-weight:800;margin-bottom:6px}
#pre .typ{align-self:flex-start;padding:26px 34px;border-radius:38px;background:#1C2B40;display:flex;gap:12px}
#pre .typ i{width:16px;height:16px;border-radius:50%;background:#8FA3B8}
/* call */
#pre .call{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding-top:110px;background:linear-gradient(180deg,#1a2a40,#0b1422)}
#pre .call .cav{width:250px;height:250px;border-radius:50%;display:grid;place-items:center;font-size:120px;background:linear-gradient(135deg,#7a1f1f,#D62F2F);box-shadow:0 0 0 0 rgba(214,47,47,.5)}
#pre .call .cn{font-size:66px;margin-top:50px}#pre .call .cs{font-size:38px;margin-top:14px}
#pre .btns{position:absolute;left:0;right:0;bottom:90px;display:flex;justify-content:space-around}
#pre .btn{width:170px;height:170px;border-radius:50%;display:grid;place-items:center;font-size:80px}
/* notif */
#pre .lock{position:absolute;inset:0;background:linear-gradient(180deg,#24324a,#0b1422);display:flex;flex-direction:column;align-items:center}
#pre .lock .tm{font-size:200px;font-weight:700;letter-spacing:-.02em;margin-top:70px;line-height:1}
#pre .lock .dt{font-size:40px;font-weight:600;color:#C9D6E3;margin-top:16px}
#pre .nt{position:absolute;left:34px;right:34px;padding:28px 32px;border-radius:40px;background:rgba(235,240,247,.94);color:#0B1220;display:flex;gap:24px;align-items:flex-start;box-shadow:0 20px 60px rgba(0,0,0,.4)}
#pre .nt .ni{flex:none;width:84px;height:84px;border-radius:22px;display:grid;place-items:center;font-size:46px;background:#0B1220}
#pre .nt .na{font-size:28px;font-weight:800;color:#5b6676;text-transform:uppercase;letter-spacing:.06em}
#pre .nt .nh{font-size:40px;font-weight:800;margin-top:4px}#pre .nt .nb{font-size:34px;font-weight:600;color:#38465a;margin-top:4px;line-height:1.2}
/* counter, alarm */
#pre .big{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
#pre .num{font-size:210px;font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums;line-height:1}
#pre .lab{font-size:46px;font-weight:700;color:#9FB3C8;margin-top:26px;letter-spacing:.04em}
#pre .bar{width:760px;height:26px;border-radius:13px;background:rgba(255,255,255,.1);margin-top:60px;overflow:hidden}
#pre .bar i{display:block;height:100%;background:linear-gradient(90deg,#16a34a,#4ade80);border-radius:13px}
#pre .emo{position:absolute;font-size:150px;z-index:5;opacity:0}
`;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: css }));
  const pre = document.createElement("div"); pre.id = "pre"; document.body.appendChild(pre);
  const words = (s) => { let on = false; return s.split(" ").map((w) => { if (w.startsWith("*")) on = true; const c = on; if (w.replace(/[.,!?:…]$/, "").endsWith("*")) on = false; w = w.replace(/\*/g, ""); return `<span>${c ? "<em>" + w + "</em>" : w}</span>`; }).join(" "); };
  const em = (s) => s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  pre.innerHTML = `<div class="pbg"></div><div class="pov">${words(P.pov)}</div><div class="card"></div>` +
    (P.caps || []).map((c, k) => `<div class="cap" id="pc${k}">${em(c.text)}</div>`).join("") +
    (P.emoji || []).map((e, k) => `<div class="emo" id="pe${k}" style="left:${e.x}px;top:${e.y}px">${e.e}</div>`).join("");
  const card = pre.querySelector(".card");
  let draw = () => {};
  if (P.kind === "chat") {
    card.innerHTML = `<div class="ch"><div class="av">${P.avatar || "✈️"}</div><div><div class="cn">${P.title}</div><div class="cs">${P.sub || ""}</div></div></div><div class="msgs"></div>`;
    const box = card.querySelector(".msgs");
    const els = P.msgs.map((m) => { const d = document.createElement("div"); d.className = "m" + (m.me ? " me" : ""); d.innerHTML = (m.who ? `<span class="who" style="color:${m.c || "#4ade80"}">${m.who}</span>` : "") + em(m.text); return d; });
    const typ = Object.assign(document.createElement("div"), { className: "typ", innerHTML: "<i></i><i></i><i></i>" });
    draw = (t) => {
      box.innerHTML = ""; let typing = false;
      P.msgs.forEach((m, k) => { if (t >= m.at) { box.appendChild(els[k]); const u = (t - m.at) / .35; els[k].style.transform = `scale(${pop(u)})`; els[k].style.opacity = cl(u * 3); } else if (t >= m.at - .7 && !m.me) typing = true; });
      if (typing) { box.appendChild(typ); [...typ.children].forEach((i, j) => i.style.transform = `translateY(${-8 * Math.max(0, Math.sin(t * 9 - j * .8))}px)`); }
    };
  } else if (P.kind === "call") {
    card.innerHTML = `<div class="call"><div class="cav">${P.avatar || "📞"}</div><div class="cn">${P.title}</div><div class="cs">${P.sub || "incoming call…"}</div><div class="btns"><div class="btn" style="background:#D62F2F">✕</div><div class="btn" style="background:#22C55E">✆</div></div></div>`;
    const av = card.querySelector(".cav"), c = card.querySelector(".call");
    draw = (t) => { const r = (t * 1.3) % 1; av.style.boxShadow = `0 0 0 ${r * 90}px rgba(214,47,47,${.45 * (1 - r)})`; const buzz = Math.sin(t * 60) * (Math.sin(t * 6) > 0 ? 6 : 0); c.style.transform = `translateX(${t < (P.stop ?? 99) ? buzz : 0}px)`; };
  } else if (P.kind === "notif") {
    card.innerHTML = `<div class="lock"><div class="tm">${P.time}</div><div class="dt">${P.date || ""}</div></div>`;
    const lock = card.querySelector(".lock");
    const els = P.notifs.map((n, k) => { const d = document.createElement("div"); d.className = "nt"; d.innerHTML = `<div class="ni">${n.icon}</div><div><div class="na">${n.app}</div><div class="nh">${n.title}</div><div class="nb">${n.body}</div></div>`; lock.appendChild(d); return d; });
    draw = (t) => { let y = 420; P.notifs.forEach((n, k) => { const u = ease((t - n.at) / .45); const d = els[k]; d.style.opacity = cl((t - n.at) / .2); d.style.top = y + "px"; d.style.transform = `translateY(${(1 - u) * -60}px) scale(${.94 + .06 * u}) translateX(${n.shake && t > n.at + .5 && t < n.at + 1.3 ? Math.sin(t * 70) * 8 : 0}px)`; if (t >= n.at) y += d.offsetHeight + 24; }); };
  } else if (P.kind === "meme") {
    // the original meme picture, labels written on it one after the other (x, y: centre in % of the picture, w: width in %)
    document.head.appendChild(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Anton&display=swap" }));
    let W = P.w > P.h ? 1040 : 960, H = Math.round(W * P.h / P.w); if (H > 1120) { H = 1120; W = Math.round(H * P.w / P.h); }
    const top = Math.max(470, Math.round(1060 - H / 2));
    Object.assign(card.style, { top: top + "px", bottom: "auto", left: (1080 - W) / 2 + "px", right: "auto", width: W + "px", height: H + "px", background: "#fff", borderRadius: "28px" });
    card.innerHTML = `<img src="${P.img}" style="display:block;width:100%;height:100%">` + P.labels.map((l, k) => `<div class="ml ${l.st || "impact"}" id="ml${k}" style="left:${l.x - l.w / 2}%;top:${l.y}%;width:${l.w}%;font-size:${l.fs || 46}px">${em(l.text)}</div>`).join("");
    document.head.appendChild(Object.assign(document.createElement("style"), { textContent: `
#pre .ml{position:absolute;transform:translateY(-50%);text-align:center;line-height:1.08;opacity:0}
#pre .ml.impact{font-family:Anton,Impact,sans-serif;text-transform:uppercase;color:#fff;letter-spacing:.01em;-webkit-text-stroke:2px #000;paint-order:stroke fill;text-shadow:0 0 6px #000,0 3px 0 #000,0 -3px 0 #000,3px 0 0 #000,-3px 0 0 #000}
#pre .ml.black{font-family:Manrope,sans-serif;font-weight:800;color:#111;text-align:left}
#pre .ml.dark{font-family:Manrope,sans-serif;font-weight:800;color:#111}
#pre .ml em{font-style:normal;color:#16a34a}#pre .ml.impact em{color:#4ade80}` }));
    draw = (t) => P.labels.forEach((l, k) => { const d = document.getElementById("ml" + k), u = l.at <= 0 ? 9 : (t - l.at) / .35; d.style.opacity = cl(u * 2); d.style.transform = `translateY(-50%) scale(${t < l.at ? .6 : pop(u)})`; });
  } else if (P.kind === "counter" || P.kind === "alarm") {
    card.innerHTML = `<div class="big"><div class="num"></div><div class="lab">${P.label || ""}</div>${P.kind === "counter" ? '<div class="bar"><i></i></div>' : ""}</div>`;
    const num = card.querySelector(".num"), bar = card.querySelector(".bar i"), big = card.querySelector(".big");
    draw = (t) => {
      if (P.kind === "counter") { const u = cl((t - P.from_t) / (P.to_t - P.from_t)); const k = 1 - Math.pow(1 - u, 4); const v = P.a + (P.b - P.a) * k; num.textContent = v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); bar.style.width = (100 * v / P.b) + "%"; const hit = t >= P.to_t; num.style.color = hit ? "#4ade80" : "#E8EEF5"; num.style.transform = `scale(${hit ? pop((t - P.to_t) / .5) : 1})`; }
      else { num.textContent = P.time; const ring = t > (P.ring ?? 0) && t < (P.stop ?? 99); big.style.transform = `rotate(${ring ? Math.sin(t * 50) * 2.5 : 0}deg)`; num.style.color = ring && Math.sin(t * 12) > 0 ? "#f87171" : "#E8EEF5"; }
    };
  }
  window.POVSET = (t) => {
    pre.style.display = t < P.dur ? "" : "none";
    pre.style.opacity = Math.min(1, (P.dur - t) / .3);
    [...pre.querySelectorAll(".pov span")].forEach((w, j) => { const u = ease((t - j * .06) / .35); w.style.opacity = j === 0 && t === 0 ? 1 : u; w.style.transform = `translateY(${(1 - u) * 30}px)`; });
    if (t < .05) pre.querySelectorAll(".pov span").forEach((w) => { w.style.opacity = 1; w.style.transform = "none"; }); // the first frame shows the hook in full
    card.style.transform = `translateY(${-14 * Math.sin(Math.min(t, 1) * Math.PI)}px)`; // on screen from the first frame (the cover)
    draw(t);
    (P.caps || []).forEach((c, k) => { const d = document.getElementById("pc" + k), b = P.caps[k + 1]?.at ?? P.dur; const o = t < c.at || t >= b ? 0 : Math.min((t - c.at) / .2, 1); d.style.opacity = o; d.style.transform = `scale(${t < c.at ? 0 : pop((t - c.at) / .4)})`; });
    (P.emoji || []).forEach((e, k) => { const d = document.getElementById("pe" + k); d.style.opacity = t >= e.at ? 1 : 0; d.style.transform = `scale(${t < e.at ? 0 : pop((t - e.at) / .4)}) rotate(${Math.sin(t * 4 + k) * 8}deg)`; });
  };
})();
