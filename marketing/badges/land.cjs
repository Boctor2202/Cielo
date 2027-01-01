// land seen from space, as flat paths of radius 100 (orthographic)
const fs=require('fs');const f=''+__dirname+'/../../apps/web/public/retro/';let src='';for(const p of ['premium/world.js','world.js'])if(fs.existsSync(f+p)){src=fs.readFileSync(f+p,'utf8');break}
if(!src){const h=fs.readFileSync(f+'2026.html','utf8');const m=h.match(/const W=(\{.*?\});/s);src='const W='+m[1]}
const W=new Function(src.replace(/window\./g,'var ')+';return typeof W!=="undefined"?W:WORLD')();
const rad=Math.PI/180,V=(la,lo)=>[Math.cos(la*rad)*Math.cos(lo*rad),Math.cos(la*rad)*Math.sin(lo*rad),Math.sin(la*rad)];
const ARC=W.a.map(a=>{let x=0,y=0;const o=[];for(let i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];o.push(V(y/W.u,x/W.u))}return o});
const view=(la,lo,tol=.9)=>{const f=V(la,lo),r=[-Math.sin(lo*rad),Math.cos(lo*rad),0],u=[f[1]*r[2]-f[2]*r[1],f[2]*r[0]-f[0]*r[2],f[0]*r[1]-f[1]*r[0]].map(x=>x);const d=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];let out='';
for(const c in W.c)for(const ring of W.c[c]){let p=[],vis=0;for(const k of ring){const a=k<0?[...ARC[~k]].reverse():ARC[k];for(const q of a){const z=d(q,f);let x=d(q,r),y=-d(q,u);if(z<0){const l=Math.hypot(x,y)||1;x/=l;y/=l}else vis++;p.push([x*100,y*100])}}if(vis<3)continue;
const dp=(s)=>{if(s.length<3)return s;let m=0,k=0;const[a,b]=[s[0],s[s.length-1]],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let i=1;i<s.length-1;i++){const q=s[i];const e=L<1e-6?Math.hypot(q[0]-a[0],q[1]-a[1]):Math.abs((b[0]-a[0])*(a[1]-q[1])-(a[0]-q[0])*(b[1]-a[1]))/L;if(e>m){m=e;k=i}}return m>tol?[...dp(s.slice(0,k+1)).slice(0,-1),...dp(s.slice(k))]:[a,b]};
const h=p.length>>1;p=[...dp(p.slice(0,h+1)).slice(0,-1),...dp(p.slice(h))];let A=0;for(let i=0;i<p.length;i++){const[a,b]=[p[i],p[(i+1)%p.length]];A+=a[0]*b[1]-b[0]*a[1]}if(Math.abs(A)/2<4||p.length<4)continue;out+='M'+p.map(q=>q.map(v=>+v.toFixed(0)).join(' ')).join('L')+'Z'}return out};
const o={europe:view(44,12),africa:view(4,18),americas:view(18,-88),asia:view(28,95),pacific:view(-12,140),atlantic:view(30,-40)};for(const k in o)console.log(k,o[k].length);fs.writeFileSync('land.json',JSON.stringify(o));
