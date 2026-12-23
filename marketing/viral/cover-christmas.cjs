// node cover-christmas.cjs <out.png> → dedicated cover for the Christmas reel
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(`file://${__dirname}/christmas-reel.html`, { waitUntil: "networkidle" });
  await p.evaluate(() => window.ready); await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => {
    window.setT(1.2); // hills and trees still visible, snow, garland
    document.querySelectorAll('.line,.wm').forEach(e => e.style.opacity = 0);
    // moon + Santa in the 3:4 grid-safe zone
    const c = document.getElementById('sky').getContext('2d');
    const sl = document.getElementById('sl'); sl.style.opacity = 1; sl.style.left = '250px'; sl.style.top = '300px'; sl.style.transform = 'rotate(-4deg)';
    const pl = document.getElementById('pl'); pl.style.opacity = 1; pl.style.left = '560px'; pl.style.top = '1230px'; pl.style.transform = 'rotate(-6deg)';
    const t = document.createElement('div');
    t.innerHTML = '<div style="font-size:46px;font-weight:700;letter-spacing:.3em;color:#F5C76A;margin-bottom:26px">CHRISTMAS EVE</div>To everyone<br>flying <em style="font-style:normal;color:#F5C76A">tonight</em> 🎄';
    Object.assign(t.style, { position: 'absolute', left: '60px', right: '60px', top: '740px', textAlign: 'center', fontSize: '104px', fontWeight: 800, lineHeight: 1.08, letterSpacing: '-.015em', color: '#EEF3F8', textShadow: '0 8px 50px rgba(0,0,0,.7)' });
    document.body.appendChild(t);
  });
  // move the moon behind Santa: redraw sky with moon at a different place is internal; overlay a moon instead
  await p.evaluate(() => {
    const m = document.createElement('div');
    Object.assign(m.style, { position: 'absolute', left: '680px', top: '250px', width: '240px', height: '240px', borderRadius: '50%', background: '#F4EAD0', boxShadow: '0 0 120px 60px rgba(245,230,190,.28)', zIndex: 0 });
    document.body.insertBefore(m, document.getElementById('sl'));
  });
  await p.screenshot({ path: process.argv[2] }); await b.close();
})();
