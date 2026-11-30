// For the marketing captures only: hides the demo / trial notices and the dev overlay.
(() => {
  const hide = () => {
    document.querySelectorAll("nextjs-portal").forEach((n) => (n.style.display = "none"));
    for (const el of document.querySelectorAll("p,span")) {
      if (el.children.length) continue;
      const t = (el.textContent || "").trim();
      if (/^Demo account: fictional pilot/.test(t)) el.style.display = "none";
      else if (/^Free trial, no card/.test(t)) el.parentElement.style.display = "none";
    }
    // the app's full-screen backdrop (sky and aircraft): a plain dark background instead
    for (const m of document.querySelectorAll("img,video,picture,canvas")) {
      const r = m.getBoundingClientRect();
      if (r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.5) m.style.visibility = "hidden";
    }
    if (!document.getElementById("no-jet")) {
      const st = document.createElement("style");
      st.id = "no-jet";
      st.textContent = ".app-room{background:radial-gradient(900px 700px at 50% 20%,rgba(34,197,94,.10),transparent 60%),#081422!important}";
      (document.head || document.documentElement).appendChild(st);
    }
    document.documentElement.style.background = document.body.style.background = "#081422";
    // the trial pill in the header (an icon and "Trial · 87 d")
    for (const el of document.querySelectorAll("a,button,span,div")) {
      if (/^Trial\s*·\s*\d+\s*d$/.test((el.textContent || "").trim())) el.style.display = "none";
    }
  };
  new MutationObserver(hide).observe(document, { subtree: true, childList: true, characterData: true });
})();
