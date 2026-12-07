// Shared helpers: wordmark, background particles, timing.
const WM='<svg viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="17.3" stroke="#E8EEF5" stroke-width="3.4"/><circle cx="20" cy="13.4" r="4.6" fill="#22C55E"/><circle cx="14" cy="23.8" r="4.6" fill="#22C55E"/><circle cx="26" cy="23.8" r="4.6" fill="#22C55E"/></svg>';
document.querySelectorAll('.logo').forEach(e=>e.outerHTML=WM);
const cl=(x)=>Math.max(0,Math.min(1,x));
const ease=(x)=>1-Math.pow(1-cl(x),3);
const pop=(x)=>{x=cl(x);const c=1.7;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);}; // back-out
// opacity of a scene shown on [a,b) with fades (no fade-in at 0 so the first frame is the hook)
const win=(t,a,b,f=.35)=>t<a||t>=b?0:Math.min(a===0?1:(t-a)/f,(b-t)/f,1);
function fx(t){const cv=document.getElementById('fx'),cx=cv.getContext('2d');cx.clearRect(0,0,1080,1920);
  for(let k=0;k<50;k++){const sx=(k*197.3)%1080,sy=1920-((k*263.7+t*(30+(k%5)*12))%1920);
    cx.fillStyle=`rgba(74,222,128,${.1+.25*(.5+.5*Math.sin(t*3+k))})`;cx.beginPath();cx.arc(sx,sy,1.5+(k%4),0,7);cx.fill();}}
window.ready=Promise.all([...document.images].map(i=>i.decode()));
