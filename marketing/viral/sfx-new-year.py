"""Sound effects of new-year.html, made from scratch: countdown, fireworks on the picture. python3 sfx-new-year.py out.wav"""
import sys, wave, numpy as np
SR=48000; D=31.0; N=int(SR*(D+4)); rng=np.random.default_rng(27)
tt=lambda d:np.arange(int(SR*d))/SR
def new(): return np.zeros((N,2))
def put(b,t,x,g=1.,pan=0.):
    i=int(round(t*SR)); x=x[:max(0,N-i)]*g; b[i:i+len(x),0]+=x*np.sqrt(.5*(1-pan)); b[i:i+len(x),1]+=x*np.sqrt(.5*(1+pan))
def band(x,lo,hi):
    f=np.fft.rfft(x); w=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(f*np.exp(-(np.clip(lo-w,0,None)/(lo*.3))**2)*np.exp(-(np.clip(w-hi,0,None)/(hi*.3))**2),len(x))
noise=lambda d:rng.normal(size=int(SR*d))
def boom(d=1.8): t=tt(d); return np.sin(2*np.pi*np.cumsum(36+70*np.exp(-t*14))/SR)*np.exp(-t*3)+.9*band(noise(d),50,750)*np.exp(-t*9)
def crackle(d=1.1):
    x=np.zeros(int(SR*(d+.1)))
    for _ in range(70): i=int(SR*d*rng.random()**.8); q=np.exp(-tt(.012)*420)*rng.normal(size=int(SR*.012)); x[i:i+len(q)]+=q*(1-i/len(x))*rng.random()
    return band(x,1800,12000)
def riser(d): t=tt(d); x=t/d; return band(noise(d),900,9000)*x**2.4*np.minimum(1,(d-t)/.02)

sfx=new()
for k in range(3): put(sfx,k,boom(1.6),.55+.12*k)   # 3, 2, 1
# the fireworks of the picture: time, place on the screen, size
SHOW=[(3,540,430),(3.5,250,270),(4,540,330),(4.5,200,290),(5,430,300),(5.5,760,320),(6,540,400),(6.5,900,230),*[(7.5+i,540,260) for i in range(12)],(19.5,230,210),(20,860,250),(20.5,430,280),(21,780,300),(21.5,560,240),(22,320,300),(22.5,600,330),(24,180,180),(25,900,180),(26,540,200),
 (27,540,560),(27.5,330,270),(28,540,330),(28.5,160,260),(29,420,280),(29.5,240,220),(30,560,330),(30.3,900,240)]
for a,x,s in SHOW:
    p=(x-540)/700; v=s/430; put(sfx,a,boom(),.5*v,p*.5); put(sfx,a+.35,crackle(),1.5*v,p)
put(sfx,3,boom(2.4),.6); put(sfx,27,boom(2.6),.7)
def verb(x,d=1.9):
    out=np.zeros_like(x); m=len(x)+int(SR*d); 
    for c in(0,1): ir=band(noise(d),250,6500)*np.exp(-tt(d)*3.6); ir/=np.sqrt((ir**2).sum()); out[:,c]=np.fft.irfft(np.fft.rfft(x[:,c],m)*np.fft.rfft(ir,m),m)[:len(x)]
    return out
x=(sfx+verb(sfx)*.45)[:int(SR*D)]; x[-int(SR*.5):]*=np.linspace(1,0,int(SR*.5))[:,None]; x=np.tanh(x/np.percentile(np.abs(x),99.9)*.8)*.9
with wave.open(sys.argv[1],'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes())
