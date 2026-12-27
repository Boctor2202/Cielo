const home=async R=>{await R.T(R.t('tabs.home')).last().click();await R.wait(1200)};
module.exports={
 account:async R=>{const{t,T,p}=R;
  R.beat('a1');await R.shot(2.2);await R.tap(T(t('access.createAccount')).first(),{after:1});
  R.beat('a2');await R.shot(.6);await R.tap(p.getByRole('checkbox'),{pos:{x:10,y:12},settle:400,after:1.4});
  R.beat('a3',120);const i=p.locator('input:visible');await R.type(await i.nth(0).elementHandle(),'thomas.mercier@example.com');await R.type(await i.nth(1).elementHandle(),'geardown-2026',{parts:3});
  await R.tap(p.getByRole('button',{name:t('auth.register')}).last(),{settle:1800,after:.8});
  R.beat('a4');await R.shot(.5);await R.type(await p.locator('input:visible').last().elementHandle(),'482913',{parts:3});await R.tap(T(t('auth.verify')).last(),{settle:4500,after:1});
  R.beat('a5');await R.shot(1);await R.scroll(await R.top(T(t('start.title')).first(),160),{after:2.5})},
 profile:async R=>{const{t,T}=R;const s=T(t('start.profile.title')).first();
  R.beat('p1');await R.shot(.8);await R.tap(s,{after:.8});
  const nm=T(t('more.fullName')).last();await R.scroll(await R.top(nm,230),{sec:1.1,after:.4});
  R.beat('p2');await R.type(await R.input(t('more.fullName')),'Thomas Mercier');
  await R.type(await R.input(t('more.homeBase')),'LFPO',{parts:2,after:.7});await R.tap(T('LFPO / ORY').last(),{settle:700,after:.8});
  const sv=T(t('common.save')).last();await R.scroll(await R.top(sv,560),{sec:.7,after:.3});await R.tap(sv,{settle:1500,after:1.2});
  R.beat('p3');await home(R);await R.shot(.5);await R.tap(R.p.getByRole('button',{name:t('tabs.account')}).filter({visible:true}).last(),{settle:1500,after:.9});
  const en=T(t('more.entry')).last();await R.scroll(await R.top(en,430),{sec:.6,after:.4});await R.tap(en,{settle:1500,after:.9});await R.tap(T('EASA').first(),{settle:900,after:1.8})},
 medical:async R=>{const{t,T,p}=R;
  R.beat('m1');await R.shot(.8);await R.tap(T(t('start.licences.title')).first(),{after:1.2});
  await R.tap(p.getByText('+',{exact:true}).filter({visible:true}).last(),{settle:1300,after:.8});
  await R.tap(T(t('docs.kind.medical')).last(),{settle:600,after:1.2});
  R.beat('m2');const ex=T(t('docs.date.examOn')).last();await R.scroll(await R.top(ex,250),{sec:.8,after:.3});
  await R.type(await R.input(t('docs.date.examOn')),'12/11/2026',{parts:3,after:2});
  await R.scroll(200,{sec:.4,after:1.4});
  R.beat('m3');const sv=T(t('common.save')).last();await R.scroll(await R.top(sv,600),{sec:.6,after:.3});await R.tap(sv,{settle:1800,after:2.4});await R.txt()},
 import:async R=>{const{t,T,p}=R;
  R.beat('i1');await R.shot(.8);await R.tap(T(t('start.import.title')).first(),{after:2.4});
  R.beat('i2');await R.shot(.3);await R.tap(T(t('uimp.file')).last(),{settle:2500,after:2.6});await R.scroll(430,{sec:.8,after:1});
  R.beat('i3');const im=p.getByRole('button',{name:new RegExp(t('uimp.importN').split('{n}')[0]+'\\s*\\d+')}).last();
  await im.scrollIntoViewIfNeeded();await R.wait(600);await R.shot(.8);await R.tap(im,{settle:300,after:.6});
  await R.wait(4500);await p.locator('#sys-alert button').click().catch(()=>{});await R.wait(500);
  await R.shot(1.6);const sk=T(t('badges.skipAll')).last();await R.tap(sk,{settle:2500,noshot:true});await p.evaluate(()=>{for(const k of ['','kv:']){localStorage.setItem(k+'gd-retro-2026-hidden','1');localStorage.setItem(k+'unassigned-dismissed','99999')}})},
roster:async R=>{const{t,T}=R;const st=T(t('start.roster.title')).first();
  R.beat('r1');await st.scrollIntoViewIfNeeded();await R.wait(500);await R.p.mouse.wheel(0,await R.top(st,430));await R.wait(700);await R.shot(1);await R.tap(st,{settle:1500,after:1.2});
  const h=T(t('roster.feed.title')).last();
  if(!await R.p.locator('input:visible').count())await R.tap(h,{settle:700,after:.8});
  R.beat('r2');await R.type(await R.input(h),'webcal://crew.example.com/roster.ics',{parts:5,after:.7});await R.tap(T(t('roster.feed.subscribe')).last(),{settle:2800,after:1.6});
  R.beat('r3');await R.tap(R.p.locator('#sys-alert button'),{settle:600,after:.6});await R.scroll(520,{sec:.8,after:2.6});await R.txt()},
 flight:async R=>{const{t,T,p}=R;
  R.beat('f1');await R.shot(.8);await R.tap(p.getByRole('button',{name:t('flight.new')}).filter({visible:true}).last(),{settle:1500,after:1.4});
  const f=async(k,v,o)=>R.type(await R.input(T(t(k)).last()),v,o);
  const top=await R.top(T(t('flight.dep')).last(),230);
  R.beat('f2');await R.scroll(top,{sec:.7,after:.4});await f('flight.dep','LFPO',{parts:1,after:.3});await f('flight.arr','LPPT',{parts:2,after:.5});await R.tap(T('LPPT / LIS').last(),{settle:600,after:.5});
  await f('flight.out','15:40',{parts:2,after:.3});await f('flight.in','18:15',{parts:2,after:.8});
  R.beat('f3');const ac=T(t('flight.chooseAircraft')).last();await R.scroll(await R.top(ac,250),{sec:.6,after:.4});await R.tap(ac,{settle:1300,after:1});await R.tap(T(/F-HGDN/).last(),{settle:1200,after:.8});
  const sic=T('SIC').last();const dy=await R.top(sic,520);if(dy>0)await R.scroll(dy,{sec:.5,after:.3});await R.tap(sic,{settle:600,after:.9});
  R.beat('f4');await R.scroll(-3000,{sec:.9,after:3});
  R.beat('f5');const sv=p.getByRole('button',{name:t('common.save')}).filter({visible:true}).last();await sv.scrollIntoViewIfNeeded();await R.wait(600);await R.shot(.8);await R.tap(sv,{settle:450,after:.6});await R.wait(3200);await R.shot(2)},
 sign:async R=>{const{t,T,p}=R;const st=T(t('start.signature.title')).first();
  R.beat('s1');await st.scrollIntoViewIfNeeded();await R.wait(400);await p.mouse.move(200,480);await p.mouse.wheel(0,await R.top(st,430));await R.wait(700);await R.shot(1);await R.tap(st,{settle:1500,after:.5});
  const sv=T(t('mysig.save')).last();await R.scroll(await R.top(sv,520),{sec:.8,after:.4});
  const b=await sv.boundingBox();const y=b.y-85,x=75;await p.mouse.move(x,y);await p.mouse.down();
  const P=[];for(let k=0;k<=60;k++){const u=k/60;P.push([x+u*215+Math.sin(u*19)*13,y-Math.sin(u*15)*34*(1-u*.65)+u*8])}
  for(let k=0;k<P.length;k++){await p.mouse.move(...P[k]);if(k%10===9){await R.wait(60);await R.shot(.13)}}
  await p.mouse.up();await R.wait(300);await R.shot(.7);await R.tap(sv,{settle:1500,after:1.6});await R.txt()},
 tour:async R=>{const{t,T,p}=R;const back=async()=>{await p.locator('header, [role=banner]').first().count();};
  R.beat('t1');await R.shot(.4);await R.tap(T(t('tabs.logbook')).last(),{settle:2000,after:1.4});await R.scroll(420,{sec:.8,after:1.2});
  R.beat('t2');await R.tap(p.getByRole('button',{name:t('tabs.account')}).filter({visible:true}).last(),{settle:1500,after:.7});const ex=T(t('more.export')).last();await R.scroll(await R.top(ex,430),{sec:.5,after:.3});await R.tap(ex,{settle:1500,after:2});
  R.beat('t3');await p.goBack();await R.wait(900);await R.tap(T(t('tabs.career')).last(),{settle:1300,after:1.2});await R.tap(T(t('tabs.experience')).last(),{settle:4500,after:1.2});await R.scroll(560,{sec:1,after:1.6});
  R.beat('t4');await T(t('tabs.activity')).last().click();await R.wait(1300);await R.shot(1.2);await R.tap(T(t('tabs.ftl')).last(),{settle:1800,after:2.2});
  R.beat('t5');await T(t('tabs.home')).last().click();await R.wait(1300);const st=T(t('start.title')).first();await R.shot(.6);await R.scroll(await R.top(st,150),{sec:.7,after:2.4})},
};
