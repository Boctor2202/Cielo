import numpy as np, wave, os
SR=48000; D="/tmp/claude-0/s/444433896258/scratchpad/pov/sfx"
def save(n,x):
    x=np.clip(x/ (np.abs(x).max()+1e-9)*0.8,-1,1); w=wave.open(f"{D}/{n}.wav","wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype(np.int16).tobytes()); w.close()
t=lambda d: np.arange(int(SR*d))/SR
def env(x,a=.005,r=.1):
    n=len(x); e=np.ones(n); na=int(a*SR); e[:na]=np.linspace(0,1,na); e*=np.exp(-np.arange(n)/SR/r); return x*e
# message pop: quick rising blip
tt=t(.12); f=900+900*tt/.12; save("pop",env(np.sin(2*np.pi*np.cumsum(f)/SR),.002,.04))
# sent: softer swoosh-blip
tt=t(.18); f=1400-600*tt/.18; save("sent",env(np.sin(2*np.pi*np.cumsum(f)/SR),.002,.05))
# notification chime: two bell notes
def bell(f,d=.9): tt=t(d); return env(np.sin(2*np.pi*f*tt)+.4*np.sin(2*np.pi*2.76*f*tt)+.2*np.sin(2*np.pi*5.4*f*tt),.002,.25)
a=bell(1046); b=bell(1568); x=np.zeros(int(SR*1.1)); x[:len(a)]+=a; x[int(.13*SR):int(.13*SR)+len(b)]+=b; save("chime",x)
# ringtone: marimba-ish arpeggio twice (2.4 s)
x=np.zeros(int(SR*2.4)); notes=[659,784,988,784,659,784,988,1175]
for i,f in enumerate(notes):
    s=int(i*.15*SR); tt=t(.4); n=env(np.sin(2*np.pi*f*tt)+.3*np.sin(2*np.pi*4*f*tt),.002,.09); x[s:s+len(n)]+=n
for i,f in enumerate(notes):
    s=int((1.3+i*.15)*SR); tt=t(.4); n=env(np.sin(2*np.pi*f*tt)+.3*np.sin(2*np.pi*4*f*tt),.002,.09); x[s:s+len(n)]+=n[:max(0,min(len(n),len(x)-s))]
save("ring",x)
# alarm: beep beep beep beep
x=np.zeros(int(SR*1.0))
for i in range(4):
    s=int(i*.13*SR); tt=t(.08); x[s:s+len(tt)]+=np.sign(np.sin(2*np.pi*2000*tt))*.5
save("alarm",x)
# tick
tt=t(.03); save("tick",env(np.sin(2*np.pi*3000*tt),.001,.006))
# whoosh: filtered noise swelling
n=int(SR*.5); w=np.random.randn(n); k=np.ones(30)/30; w=np.convolve(w,k,"same"); e=np.sin(np.pi*np.arange(n)/n)**2; save("whoosh",w*e)
# success ding
b2=np.pad(bell(1976,1.2),(int(.08*SR),0)); b1=bell(1318,1.4); b2=np.pad(b2,(0,len(b1)-len(b2))); save("ding",b1+.6*b2)
# buzz (phone vibration)
tt=t(.5); save("buzz",np.sin(2*np.pi*170*tt)*(0.5+0.5*np.sign(np.sin(2*np.pi*25*tt)))*env(np.ones_like(tt),.01,1))
