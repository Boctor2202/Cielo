// a fictional A320 first officer: two years of flights, then three days of roster
let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(R()*a.length)];
const D={LFMN:85,LFBO:75,LFML:80,LEBL:105,LEMD:125,LPPT:150,LIRF:125,LGAV:190,LEPA:110,LIMC:90,EGKK:70,LPPR:130};
const C=['A. Moreau','L. Garnier','S. Laurent','J. Petit','M. Roux'],G=['F-HGDN','F-HGDW','F-HGDX'];
const p=n=>String(n).padStart(2,'0'),hm=m=>p(Math.floor(m/60)%24)+':'+p(m%60);
const rows=['Date,Operator,From,To,Off Block,On Block,Aircraft Type,Registration,PIC Name,Function,Landings Day,Landings Night,IFR Time'];
let d=Date.UTC(2025,0,8);const end=Date.UTC(2026,11,22);
while(d<end){const dw=new Date(d).getUTCDay();if(dw===0||dw>4||R()<.12){d+=864e5;continue}let t=(Math.floor((d/864e5+3)/7)%2?840:480)+pick([0,10,25,30]);for(let k=0;k<1;k++){const a=pick(Object.keys(D)),cap=pick(C),reg=pick(G);for(const[x,y]of[['LFPO',a],[a,'LFPO']]){const m=D[a]+pick([-4,0,3,6]);if(t+m>1430)break;const day=new Date(d).toISOString().slice(0,10),pf=R()<.5,n=t+m>1110;rows.push([day,'Skyline Airways',x,y,hm(t),hm(t+m),'A320',reg,cap,'Copilot',pf&&!n?1:0,pf&&n?1:0,hm(m)].join(','));t+=m+45}}d+=864e5}
exports.csv=rows.join('\n');
const now=new Date(),z=(o,h)=>{const x=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+o,Math.floor(h),Math.round(h%1*60)));return x.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'};
const ev=[[1,6.5,7.9,'ORY-NCE'],[1,8.7,10.1,'NCE-ORY'],[2,12.25,14.25,'ORY-FCO'],[2,15,17.1,'FCO-ORY'],[4,6,8.1,'ORY-MAD'],[4,9,11,'MAD-ORY']];
exports.ics=['BEGIN:VCALENDAR','VERSION:2.0',...ev.flatMap(([o,a,b,n],i)=>['BEGIN:VEVENT','UID:g'+i,'DTSTART:'+z(o,a),'DTEND:'+z(o,b),'SUMMARY:'+n,'END:VEVENT']),'END:VCALENDAR'].join('\r\n');
exports.count=rows.length-1;
