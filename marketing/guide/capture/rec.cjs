// node rec.cjs <lang> <chapter...>  -> cap/<lang>/<chapter>/NNN.jpg + beats.json ; state kept in cap/<lang>/state-<chapter>.json
const L=require('./lib.cjs'),d=require('./data.cjs'),fs=require('fs');
const lang=process.argv[2],todo=process.argv.slice(3),scale=+process.env.SCALE||2.5;
const ORDER=['account','profile','medical','import','roster','flight','sign','tour'];
const run=async(ch)=>{const i=ORDER.indexOf(ch),base=`${__dirname}/cap/${lang}`,dir=`${base}/${ch}`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
 const state=i?JSON.parse(fs.readFileSync(`${base}/state-${ORDER[i-1]}.json`)):undefined;
 const{b,p,t}=await L.open(lang,{...d,state,scale});const beats=[];let n=0;const cur=()=>beats[beats.length-1];
 const R={p,t,lang,wait:ms=>p.waitForTimeout(ms),
  beat:(id,pan=0)=>beats.push({id,pan,frames:[]}),
  shot:async(dur=1)=>{const f=String(n++).padStart(3,'0')+'.jpg';await p.screenshot({path:`${dir}/${f}`,type:'jpeg',quality:92});cur().frames.push({f:`${ch}/${f}`,dur})},
  T:(x,o={})=>p.getByText(x,{exact:!(x instanceof RegExp)&&!o.loose}).filter({visible:true}),
  tap:async(l,{pos,settle=1100,after=1,noshot}={})=>{const bb=await l.boundingBox();if(!bb)throw new Error('no box');const x=bb.x+(pos?pos.x:bb.width/2),y=bb.y+(pos?pos.y:bb.height/2);const fr=cur().frames[cur().frames.length-1];if(fr)fr.tap={x,y};await p.mouse.click(x,y);await p.waitForTimeout(settle);if(!noshot)await R.shot(after)},
  input:async(label)=>{const l=(typeof label==='string'?R.T(label):label).last();const h=await l.evaluateHandle(e=>{let x=e;while(x&&!x.querySelector('input,textarea'))x=x.parentElement;return x.querySelector('input,textarea')});return h.asElement()},
  type:async(h,v,{parts=4,each=.16,after=.6}={})=>{await h.evaluate(e=>e.focus());for(let k=1;k<=parts;k++){await h.fill(v.slice(0,Math.ceil(v.length*k/parts)));await p.waitForTimeout(120);if(k<parts)await R.shot(each)}await p.waitForTimeout(450);await R.shot(after)},
  scroll:async(dy,{sec=.9,after=.8}={})=>{const room=await p.evaluate(d=>{let e=document.elementFromPoint(200,480);while(e){const o=getComputedStyle(e).overflowY;if((o==='auto'||o==='scroll')&&e.scrollHeight>e.clientHeight+2)return d>0?e.scrollHeight-e.clientHeight-e.scrollTop:-e.scrollTop;e=e.parentElement}return 0},dy);dy=dy>0?Math.min(dy,room):Math.max(dy,room);if(Math.abs(dy)<12){const l=cur().frames[cur().frames.length-1];if(l)l.dur+=after;return}const N=Math.max(4,Math.round(sec*22));let done=0;await p.mouse.move(200,480);for(let k=1;k<=N;k++){const e=k/N,to=dy*(e<.5?2*e*e:1-2*(1-e)*(1-e));await p.mouse.wheel(0,to-done);done=to;await p.waitForTimeout(25);await R.shot(sec/N)}await p.waitForTimeout(250);await R.shot(after)},
  top:async(l,at=300)=>{const bb=await l.boundingBox();return bb.y-at},
  txt:async()=>process.env.TXT&&console.log((await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(-2200))};
 try{await require('./flow.cjs')[ch](R)}catch(e){console.log('FAIL',ch,e.message.slice(0,300));beats.length||beats.push({id:'x',frames:[]});await R.shot();await R.txt()}
 fs.writeFileSync(`${dir}/beats.json`,JSON.stringify(beats,null,1));fs.writeFileSync(`${base}/state-${ch}.json`,JSON.stringify(await L.dump(p)));await b.close();console.log(ch,'frames',n)};
(async()=>{for(const c of todo.length?todo:ORDER)await run(c)})();
