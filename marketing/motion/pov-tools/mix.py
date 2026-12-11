import json,re,subprocess,sys,os
MUS=os.environ.get("MUSIC","meme.mp3"); VOL=os.environ.get("MVOL","0.30"); SUF=os.environ.get("SUF","")
S="/tmp/claude-0/s/444433896258/scratchpad/pov"; M="/home/user/fv/marketing/motion"
def cfg(n): return json.loads(re.search(r"window.CFG=(.*);\s*$",open(f"{M}/cfg/{n}.js").read(),re.S).group(1))
for n in sys.argv[1:]:
    c=cfg(n); p=c["pre"]; P=p["dur"]; R=c["recLen"]; D=P+R+c["end"]
    ev=[]
    NOSFX=os.environ.get("NOSFX")
    k=p["kind"]
    if k=="meme": ev+=[(l["at"],"pop",.7) for l in p["labels"]]
    if k=="chat": ev+=[(m["at"],"sent" if m.get("me") else "pop",.7) for m in p["msgs"]]
    if k=="notif": ev+=[(x["at"],"chime",.55) for x in p["notifs"]]+[(x["at"]+.5,"buzz",.35) for x in p["notifs"] if x.get("shake")]
    if k=="call":
        t=.3
        while t<min(p.get("stop",P),P)-.4: ev+=[(t,"ring",.5),(t,"buzz",.3),(t+.6,"buzz",.3)]; t+=2.4
    if k=="alarm":
        t=p.get("ring",0)
        while t<p.get("stop",P)-.3: ev.append((t,"alarm",.4)); t+=1.0
    if k=="counter":
        t=p["from_t"]; g=.09
        while t<p["to_t"]-.05: ev.append((t,"tick",.35)); t+=g; g*=1.035
        ev.append((p["to_t"],"ding",.6))
    ev+=[(x["at"],"pop",.35) for x in p.get("caps",[])]
    ev+=[(P-.3,"whoosh",.45),(P+R-.1,"whoosh",.35),(P+R+.2,"ding",.4)]
    if n=="pov-1500": ev.append((P+.05,"ding",.5))
    if NOSFX: ev=[]
    ins=["-i",f"{M}/out/{n}.mp4","-stream_loop","1","-i",f"{S}/{MUS}"]; fl=[]
    for i,(t,s,v) in enumerate(ev):
        ins+=["-i",f"{S}/sfx/{s}.wav"]; fl.append(f"[{i+2}]volume={v},adelay={int(t*1000)}:all=1[e{i}]")
    fl.append(f"[1]atrim=0:{D},volume={VOL},afade=t=in:d=0.3,afade=t=out:st={D-1.2}:d=1.2[m]")
    fl.append("[m]"+"".join(f"[e{i}]" for i in range(len(ev)))+f"amix=inputs={len(ev)+1}:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]")
    out=f"{S}/{n}{SUF}.mp4"
    subprocess.run(["ffmpeg","-v","error","-y",*ins,"-filter_complex",";".join(fl),"-map","0:v","-map","[a]","-c:v","copy","-c:a","aac","-b:a","192k","-shortest","-movflags","+faststart",out],check=True)
    subprocess.run(["ffmpeg","-v","error","-y","-ss","0","-i",out,"-frames:v","1","-q:v","2",f"{S}/{n}{SUF}-cover.jpg"],check=True)
    print(n,"ok")
