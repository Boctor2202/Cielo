"""Sound effects of sun-west.html, made from scratch: cabin air, flaps, impacts, whooshes, chimes. python3 sfx-sun-west.py out.wav"""
import sys, numpy as np, wave
SR=48000; D=45.5; n=int(SR*D); L=np.zeros(n+SR*3); R=np.zeros(n+SR*3); rng=np.random.default_rng(7)
TE,TS=15.0,18.846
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
# the flight deck: low airflow under the two views ahead
def air(a,d,g):
    t=tt(d); put(a,band(rng.normal(size=len(t)),70,420)*np.minimum(1,np.minimum(t/.5,(d-t)/.5)),g); put(a,band(rng.normal(size=len(t)),70,420)*np.minimum(1,np.minimum(t/.5,(d-t)/.5)),g,.8)
def swell(d,fs):
    t=tt(d); return sum(np.sin(2*np.pi*f*t+k)*(1+.3*np.sin(2*np.pi*.7*t+k)) for k,f in enumerate(fs))/len(fs)*np.sin(np.pi*np.minimum(1,t/d)**.6)
air(0,4.6,.5); air(17.7,7.2,.5); air(39.9,5.6,.35)
put(.0,swell(3.6,(196,247,294,392)),.14); put(.75,boom(),.8)
put(3.8,whoosh(.9),.45); put(4.6,pop(),.3); put(5.5,whoosh(1.4),.35); put(6.9,pop(),.3); put(7.6,whoosh(.5),.3); put(9.9,pop(),.35)
put(TE-1.7,riser(1.7),.42); put(TE,boom(),.7); put(TE,bell(659),.18); put(17.7,pop(),.3)
put(17.6,whoosh(.8,False),.35)
put(TS-.2,swell(4.2,(196,247,294,392,494)),.2)
for k,f in enumerate((392,494,587,784)): put(TS+k*.11,bell(f,2.4),.16,(k-1.5)*.4)
put(TS,boom(1.2),.45); put(21.3,pop(),.35); put(21.35,whoosh(1.2,False),.3,-.5)
put(24.3,whoosh(.7),.4); flaps(25.1,5); put(26.9,whoosh(.4),.25); flaps(27.8,5); put(28.35,boom(.9),.5); put(28.4,bell(523),.16)
put(30.7,whoosh(.6),.3)
for k in range(3): put(31.7+k*.18,pop(),.4,(k-1)*.5)
for k in range(8): put(32.6+k*.33,tick(),.2+.03*k)
put(34.3,riser(1.1),.3); put(35.4,boom(.7),.5)
for k,f in enumerate((523,659,784,1047)): put(35.4+k*.09,bell(f),.19,(k-1.5)*.4)
put(36.5,pop(),.3); put(40,whoosh(.8),.35); put(40.35,bell(392,2.4),.2); put(41.9,pop(),.45)
x=np.stack([L[:n],R[:n]],1); x=np.tanh(x*1.1)*.9
with wave.open(sys.argv[1],'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes())
