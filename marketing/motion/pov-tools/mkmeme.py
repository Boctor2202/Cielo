import json,os,re
os.chdir("/home/user/fv/marketing/motion")
from PIL import Image
L=lambda at,x,y,w,text,st="impact",fs=46: dict(at=at,x=x,y=y,w=w,text=text,st=st,fs=fs)
R={
"meme-drake":dict(cut=[["roster-light",0,3.4],["dashboard-light",0.6,3.6]],img="drake",pov="Logging flights after a *4-sector day* 😮‍💨",
  labels=[L(.8,75,25,44,"Typing every flight into my logbook at 2am","dark",50),L(2.6,75,75,44,"Geardown pulling them *from my roster*","dark",50)],
  titles=[dict(at=0,text="Already in. *From my roster.*"),dict(at=3.4,text="Totals *up to date*.")],end="Tag a pilot who logs *the next morning* 👇"),
"meme-distracted":dict(cut=[["import-light",0,2.8],["import-light",19.0,22.27]],img="distracted",pov="Every pilot in *2026* 😏",
  labels=[L(.8,57,30,30,"Me",fs=58),L(1.6,86,62,26,"My paper logbook",fs=48),L(2.5,25,62,30,"Geardown",fs=62)],
  titles=[dict(at=0,text="Bring your *old logbook*."),dict(at=2.8,text="Totals, *checked*.")],end="Tag the pilot who *still logs on paper* 👇"),
"meme-fine":dict(cut=[["licences-light",0,3.0],["licences-light",4.0,8.0]],img="fine",pov="Pilots checking their *medical expiry date* 🙃",
  labels=[L(.8,25,22,46,"My Class 1 medical expires in 3 days",fs=38),L(2.2,25,82,46,"Next AME slot: in 6 weeks",fs=38),L(3.4,62,90,30,"Me",fs=40)],
  titles=[dict(at=0,text="Days left, *at a glance*."),dict(at=3.0,text="Reminded *before* it expires.")],end="Tag the pilot who *forgot their medical* 👇"),
"meme-yelling":dict(cut=[["audit-light",0,2.0],["audit-light",9.5,12.96]],img="yelling",pov="The night before the *sim check* 😬",
  labels=[L(.8,50,11,94,"Captain: your totals don't add up!","dark",40),L(2.4,75,86,48,"Me, who uses Geardown",fs=36)],
  titles=[dict(at=0,text="Errors? *Flagged for me.*")],end="Tag the pilot whose *totals never match* 👇"),
"meme-buttons":dict(cut=[["sleep-light",1.5,6.49]],img="buttons",pov="The night before a *04:15 report* ⏰",
  labels=[L(.8,31,10,28,"Sleep at 20:00","dark",34),L(1.6,70,8,28,"Scroll until 01:00","dark",34),L(2.8,50,92,60,"Me",fs=44)],
  titles=[dict(at=0,text="Now I sleep on *my body clock*.")],end="Tag a pilot who *never sleeps* 👇"),
"meme-offramp":dict(cut=[["layover-light",10.5,14.0],["layover-light",17.0,21.35]],img="offramp",pov="Pilots on a *26h layover* 🌴",
  labels=[L(.8,30,17,17,"Hotel room service again",fs=30),L(1.8,54,17,17,"Best spots near the hotel",fs=30),L(2.9,40,72,46,"Me on a layover",fs=56)],
  titles=[dict(at=0,text="I pick the *hotel*…"),dict(at=3.5,text="Best spots nearby, *ranked*.")],end="Tag your *layover crew* 👇"),
"meme-pooh":dict(cut=[["jobs-light",14.5,16.0],["jobs-light",19.0,20.3],["jobs-light",20.5,23.96]],img="pooh",pov="Applying to your *dream airline* ✈️",
  labels=[L(.9,69,22,56,"Sending my old Word CV","dark",44),L(2.4,69,72,56,"Sending a CV built from my logbook, made for *AI screening*","dark",40)],
  titles=[dict(at=0,text="My CV, *built from my flights*."),dict(at=2.8,text="Made for *AI screening*.")],end="Tag a pilot *job hunting* right now 👇"),
"meme-brain":dict(cut=[["unlock-light",0.45,4.0]],img="cheers",pov="Every pilot's *favourite day* ✈️",
  labels=[L(.8,50,10,94,"When you finally log",fs=64),L(2.0,50,88,94,"1,500 hours",fs=84)],
  titles=[dict(at=0,text="And the app *celebrates* it.")],end="Drop your hours *in the comments* 👇"),
}
for n,r in R.items():
    w,h=Image.open(next(f"memes/{r['img']}.{e}" for e in ("jpg","png") if os.path.exists(f"memes/{r['img']}.{e}"))).size
    open(f"cut/{n}.cjs","w").write("module.exports = "+json.dumps(r["cut"])+";\n")
    Ln=sum(b-a for _,a,b in r["cut"])
    dur=round(max(l["at"] for l in r["labels"])+2.4,2)
    for l in r["labels"]: l["at"]=0  # the whole meme from the first frame
    pre=dict(dur=dur,pov=r["pov"],kind="meme",img=next(f"memes/{r['img']}.{e}" for e in ("jpg","png") if os.path.exists(f"memes/{r['img']}.{e}")),w=w,h=h,labels=r["labels"],caps=[])
    cfg=dict(intro=0,light=True,pre=pre,titles=r["titles"],chips=[],zoom=[[0,1,.5,.5]],recLen=round(Ln,2),end=3.2,
             endTitle=re.sub(r"\*([^*]+)\*",r"<span class='g'>\1</span>",r["end"]),endSub="Geardown · the pilot logbook")
    open(f"cfg/{n}.js","w").write(f"// Meme reel {n}\nwindow.CFG="+json.dumps(cfg,ensure_ascii=False,indent=1)+";\n")
    os.system(f"node build-story.cjs {n} | tail -1")
