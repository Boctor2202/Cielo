// Instagram profile picture: 1080×1080, full-bleed navy (Instagram crops it to a circle), the three greens centred.
const { chromium } = require('playwright');
const G = '#22C55E', NAVY = '#0B1A2E';
const dots = (cx, cy, s) => [[0,-6.5],[-8.5,6.5],[8.5,6.5]].map(([x,y]) =>
  `<circle cx="${cx+x*s}" cy="${cy+y*s}" r="${5*s}" fill="${G}"/>`).join('');
const variants = {
  // the app icon: three greens alone
  'geardown-profile.png': `<rect width="1080" height="1080" fill="${NAVY}"/>${dots(540,540,22)}`,
  // the O of the wordmark: a ring around the three greens
  'geardown-profile-ring.png': `<rect width="1080" height="1080" fill="${NAVY}"/>
    <circle cx="540" cy="540" r="300" stroke="#fff" stroke-width="44" fill="none"/>
    ${[[0,-6.6],[-6,3.8],[6,3.8]].map(([x,y])=>`<circle cx="${540+x*17.3}" cy="${540+y*17.3}" r="${4.6*17.3}" fill="${G}"/>`).join('')}`,
};
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
  for (const [f, svg] of Object.entries(variants)) {
    await p.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080">${svg}</svg></body>`);
    await p.screenshot({ path: '../../apps/web/public/social/profile/' + f });
  }
  // preview as Instagram shows it: circles, large and small
  await p.setViewportSize({ width: 760, height: 360 });
  await p.setContent(`<body style="margin:0;background:#fff;display:flex;gap:40px;align-items:center;justify-content:center;height:360px;font:14px sans-serif">
    ${Object.keys(variants).map(f=>`<img src="data:image/png;base64,${require('fs').readFileSync(__dirname+'/../../apps/web/public/social/profile/'+f).toString('base64')}" style="width:220px;border-radius:50%">
      <img src="data:image/png;base64,${require('fs').readFileSync(__dirname+'/../../apps/web/public/social/profile/'+f).toString('base64')}" style="width:44px;border-radius:50%">`).join('')}</body>`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: process.argv[2] });
  await b.close();
})();
