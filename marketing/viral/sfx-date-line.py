"""Sound effects of date-line.html, made from scratch: flaps, impacts, whooshes, rewind, chimes. python3 sfx-date-line.py out.wav"""
import sys, numpy as np, wave
SR=48000; D=43.5; n=int(SR*D); L=np.zeros(n+SR*3); R=np.zeros(n+SR*3); rng=np.random.default_rng(7)
TX,TU=9.474,20.858
def put(t,x,g=1.,pan=0.):
    i=int(t*SR); x=x*g; L[i:i+len(x)]+=x*(1-max(0,pan)); R[i:i+len(x)]+=x*(1+min(0,pan))
def tt(d): return np.arange(int(SR*d))/SR
def band(x,lo,hi):
    f=np.fft.rfft(x); w=np.fft.rfftfreq(len(x),1/SR); f*=np.exp(-(np.clip(lo-w,0,None)/(lo*.3))**2)*np.exp(-(np.clip(w-hi,0,None)/(hi*.3))**2); return np.fft.irfft(f,len(x))
def tick():
    t=tt(.05); return band(rng.normal(size=len(t)),1400,6500)*np.exp(-t*130)*1.6+np.sin(2*np.pi*320*t)*np.exp(-t*90)*.4
def flaps(t,cells):
    for c in range(cells):
        for k in range(10): put(t+c*.045+k/24,tick(),.13+.05*rng.random(),(c/cells-.5)*.8)
def boom(d=1.6):
    t=tt(d); f=38+85*np.exp(-t*16); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*3.2)+band(rng.normal(size=len(t)),60,900)*np.exp(-t*16)*.8
def whoosh(d,up=True):
    t=tt(d); x=t/d; a=band(rng.normal(size=len(t)),300,1200); b=band(rng.normal(size=len(t)),1500,6000); m=x if up else 1-x
    return (a*(1-m)+b*m)*np.sin(np.pi*x)**2*1.5
def riser(d):
    t=tt(d); x=t/d; return (band(rng.normal(size=len(t)),900,7000)*x**3*1.1+np.sin(2*np.pi*np.cumsum(160+520*x**2)/SR)*x**2*.22)*np.minimum(1,(d-t)/.02)
def bell(f,d=1.8):
    t=tt(d); return sum(np.sin(2*np.pi*f*k*t)*np.exp(-t*(2.4+k*1.6))*a for k,a in ((1,1),(2.01,.4),(3.02,.18)))
def pop():
    t=tt(.12); return np.sin(2*np.pi*np.cumsum(300+500*np.exp(-t*50))/SR)*np.exp(-t*38)
flaps(.62,4); put(1.15,boom(),.75); put(2.3,boom(.7),.35)
put(3.4,whoosh(1.5),.4); put(4.45,whoosh(.6,False),.25)
put(TX-1.6,riser(1.6),.4); put(TX,boom(),.8); flaps(TX,11)
put(13.2,bell(523),.16); put(13.2,pop(),.3)
r=whoosh(.45)
for k in range(4): put(15.05+k*.4,r[::-1] if k%2 else r,.4,(-1)**k*.5)
put(16.9,whoosh(.6,False),.3)
put(TU-1.4,riser(1.4),.36); put(TU,boom(),.65); flaps(TU,11)
for k,f in enumerate((523,659,784,1047)): put(TU+.05+k*.09,bell(f),.17,(k-1.5)*.4)
put(23.2,bell(659),.16)
put(24.7,boom(.9),.5); put(25.25,whoosh(.55),.4,-.6); put(26.25,whoosh(.55),.4,.6)
put(30.3,whoosh(.6),.3); put(30.9,pop(),.4); put(31.1,pop(),.4); put(31.95,whoosh(.5),.25)
t=tt(.42); put(32.6,np.sign(np.sin(2*np.pi*118*t))*np.exp(-t*4)*np.minimum(1,(.42-t)/.03),.17)
put(34.35,whoosh(.5),.28)
for k,f in enumerate((659,988)): put(35+k*.1,bell(f),.24)
put(35,boom(.6),.35); put(38.1,whoosh(.8),.35); put(38.35,bell(392,2.4),.2); put(39.7,pop(),.45)
x=np.stack([L[:n],R[:n]],1); x=np.tanh(x*1.1)*.9
with wave.open(sys.argv[1],'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes())
