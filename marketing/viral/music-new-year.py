"""Music and effects of new-year.html, made from scratch: "Auld Lang Syne" (traditional, public domain) at 120 beats a minute, fireworks on the picture.
python3 music-new-year.py out.wav"""
import sys, wave, numpy as np
SR=48000; D=31.0; N=int(SR*(D+4)); rng=np.random.default_rng(27); BT=.5
tt=lambda d:np.arange(int(SR*d))/SR
def new(): return np.zeros((N,2))
def put(b,t,x,g=1.,pan=0.):
    i=int(round(t*SR)); x=x[:max(0,N-i)]*g; b[i:i+len(x),0]+=x*np.sqrt(.5*(1-pan)); b[i:i+len(x),1]+=x*np.sqrt(.5*(1+pan))
def band(x,lo,hi):
    f=np.fft.rfft(x); w=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(f*np.exp(-(np.clip(lo-w,0,None)/(lo*.3))**2)*np.exp(-(np.clip(w-hi,0,None)/(hi*.3))**2),len(x))
noise=lambda d:rng.normal(size=int(SR*d))
hz=lambda m:440*2**((m-69)/12)
def env(t,d,a,r): return np.minimum(1,t/a)*np.minimum(1,np.maximum(0,(d-t)/r))
def saw(f,t,cut):  # band-limited saw, harmonics rolled off at cut
    x=np.zeros(len(t)); ph=rng.random()
    for k in range(1,min(30,int(15000/f))+1): x+=np.sin(2*np.pi*k*(f*t+ph))/k*np.exp(-(k*f/cut)**2)
    return x
def pad(ms,d,cut):
    t=tt(d); L=sum(saw(hz(m)*(1+q),t,cut) for m in ms for q in(-.004,.0015)); R=sum(saw(hz(m)*(1+q),t,cut) for m in ms for q in(.004,-.0015)); e=env(t,d,.02,.12); return L*e/len(ms),R*e/len(ms)
def bell(f,d=1.6): t=tt(d); return sum(a*np.sin(2*np.pi*f*k*t)*np.exp(-t*q) for k,a,q in((1,1,3),(2,.5,4.5),(3,.22,6),(4.2,.14,9),(5.4,.08,12)))
def lead(f,d):
    t=tt(d+.12); v=1+.004*np.sin(2*np.pi*5.5*t)*np.minimum(1,t/.3); ph=np.cumsum(f*v)/SR; return sum(np.sin(2*np.pi*k*ph)/k**1.25 for k in range(1,9))*env(t,d+.12,.012,.12)*(.65+.35*np.exp(-t*5))
def pluck(f): t=tt(.45); return sum(np.sin(2*np.pi*k*f*t)/k*np.exp(-t*(7+3.2*k)) for k in range(1,9))
def bass(f,d): t=tt(d); return np.tanh(1.6*(np.sin(2*np.pi*f*t)+.45*np.sin(4*np.pi*f*t)+.2*np.sin(6*np.pi*f*t)))*env(t,d,.006,.05)
def kick(): t=tt(.38); return np.sin(2*np.pi*np.cumsum(47+125*np.exp(-t*38))/SR)*np.exp(-t*8)+.25*band(noise(.38),2000,7000)*np.exp(-t*220)
def clap(): t=tt(.3); x=band(noise(.3),900,6500); return x*(np.exp(-t*24)+sum(.6*np.exp(-np.abs(t-q)*500) for q in(.0,.012,.024)))
def hat(o=0): d=.22 if o else .06; t=tt(d); return band(noise(d),7500,16000)*np.exp(-t*(15 if o else 75))
def boom(d=1.8): t=tt(d); return np.sin(2*np.pi*np.cumsum(36+70*np.exp(-t*14))/SR)*np.exp(-t*3)+.9*band(noise(d),50,750)*np.exp(-t*9)
def crackle(d=1.1):
    x=np.zeros(int(SR*(d+.1)))
    for _ in range(70): i=int(SR*d*rng.random()**.8); q=np.exp(-tt(.012)*420)*rng.normal(size=int(SR*.012)); x[i:i+len(q)]+=q*(1-i/len(x))*rng.random()
    return band(x,1800,12000)
def whistle(d=.7): t=tt(d); return np.sin(2*np.pi*np.cumsum(900+1500*(t/d))/SR)*np.sin(np.pi*t/d)**2*.4+band(noise(d),1500,5000)*np.sin(np.pi*t/d)**2*.5
def riser(d): t=tt(d); x=t/d; return band(noise(d),900,9000)*x**2.4*np.minimum(1,(d-t)/.02)
mus,drm,mel,sfx=new(),new(),new(),new()
C5=72; n=dict(G4=67,A4=69,C=72,D=74,E=76,G=79,A=81,c=84)
TUNE=[[('C',1.5),('C',.5),('C',1),('E',1)],[('D',1.5),('C',.5),('D',1),('E',1)],[('C',1.5),('C',.5),('E',1),('G',1)],[('A',3),('A',1)],[('G',1.5),('E',.5),('E',1),('C',1)],[('D',1.5),('C',.5),('D',1),('E',1)],[('C',1.5),('A4',.5),('A4',1),('G4',1)],[('C',3),('A',1)],
 [('G',1.5),('E',.5),('E',1),('C',1)],[('D',1.5),('C',.5),('D',1),('A',1)],[('G',1.5),('E',.5),('E',1),('G',1)],[('A',2),('G',1),('E',1)],[('C',1.5),('A4',.5),('A4',1),('G4',1)],[('C',5)]]
Cc,Gc,Am,Fc=[48,60,64,67],[43,59,62,67],[45,60,64,69],[41,60,65,69]
CH=[[Cc,Cc],[Gc,Gc],[Cc,Cc],[Fc,Fc],[Cc,Cc],[Gc,Gc],[Am,Gc],[Cc,Cc],[Cc,Am],[Gc,Gc],[Cc,Cc],[Fc,Gc],[Fc,Gc],[Cc,Cc]]
put(mel,2.5,lead(hz(67),.45),.5); put(mel,2.5,bell(hz(79)),.35)
for b,bar in enumerate(TUNE):
    T0=3+2*b; soft=b in(8,9); p=0
    for nm,q in bar:
        f=hz(n[nm]); put(mel,T0+p*BT,bell(f*2),.42 if soft else .3,.15)
        if not soft: put(mel,T0+p*BT,lead(f,q*BT*.92),.42); put(mel,T0+p*BT,lead(f/2,q*BT*.92),.16)
        p+=q
    for h,ch in enumerate(CH[b]):
        t=T0+h; d=1.0 if b<13 else (1.0 if h==0 else 1.4); l,r=pad(ch[1:],d,1100 if soft else 2600+(b in(10,11))*600); i=int(t*SR); g=.5; mus[i:i+len(l),0]+=l*g; mus[i:i+len(r),1]+=r*g
        if soft: put(mus,t,bass(hz(ch[0]),1.),.35)
        else:
            for k in range(4):
                if b<13: put(mus,t+k*.25,bass(hz(ch[0]-(0 if k%2 else 0)+(12 if k==3 else 0)),.21),.55 if k%2 else .3)
            if b==13 and h==0: put(mus,t,bass(hz(36),2.),.6)
        ar=[ch[1],ch[2],ch[3],ch[1]+12,ch[2]+12,ch[1]+12,ch[3],ch[2]]
        for k in range(8 if b<13 else 0): put(mus,t+k*.125,pluck(hz(ar[k]+12)),.2 if soft else .26,.6*np.sin(k*1.9+b))
    if b<13:
        for k in range(4):
            t=T0+k*BT
            if not soft and b not in(10,11): put(drm,t,kick(),1.)
            if b in(10,11): put(drm,t,kick(),.8)
            if not soft and k%2: put(drm,t,clap(),.45)
            for h in range(4): put(drm,t+h*.125,hat(h==2 and not soft),(.05 if soft else .11)*(1.4 if h==2 else .7),.3)
for k in range(16): put(drm,26+k/16,clap(),.12+.022*k)        # roll before the finale
# countdown
for k in range(3): put(drm,k,kick(),1.1); put(drm,k,bell(hz(60)*2,.9),.35); put(drm,k+.5,hat(),.2)
l,r=pad([55,60,64],3.,700); g=np.linspace(.15,.6,len(l)); mus[:len(l),0]+=l*g; mus[:len(r),1]+=r*g
put(sfx,.8,riser(2.2),.5); put(sfx,5.6,riser(1.4),.25); put(sfx,17.8,riser(1.2),.2); put(sfx,24.6,riser(2.4),.5)
# the fireworks of the picture: time, place on the screen, size
SHOW=[(3,540,430),(3.5,250,270),(4,540,330),(4.5,200,290),(5,430,300),(5.5,760,320),(6,540,400),(6.5,900,230),*[(7.5+i,540,260) for i in range(12)],(19.5,230,210),(20,860,250),(20.5,430,280),(21,780,300),(21.5,560,240),(22,320,300),(22.5,600,330),(24,180,180),(25,900,180),(26,540,200),
 (27,540,560),(27.5,330,270),(28,540,330),(28.5,160,260),(29,420,280),(29.5,240,220),(30,560,330),(30.3,900,240)]
for a,x,s in SHOW:
    p=(x-540)/700; v=s/430; put(sfx,a,boom(),.5*v,p*.5); put(sfx,a+.35,crackle(),1.5*v,p)
    if a>3 and (a<7 or a>=19): put(sfx,a-.72,whistle(),.1,p)
put(sfx,3,boom(2.4),.7); put(sfx,27,boom(2.6),.9)
for t in(3,27): x=band(noise(2.4),4500,15000)*np.exp(-tt(2.4)*2.1); put(sfx,t,x,.35)
# the kick makes room for itself
duck=np.ones(N)
for b in [*range(8),10,11,12]:
    for k in range(4): i=int((3+2*b+k*BT)*SR); d=np.minimum(1,.35+.65*(tt(.28)/.26)); duck[i:i+len(d)]*=d
mus*=duck[:,None]
def verb(x,d=1.9):
    out=np.zeros_like(x); m=len(x)+int(SR*d); 
    for c in(0,1): ir=band(noise(d),250,6500)*np.exp(-tt(d)*3.6); ir/=np.sqrt((ir**2).sum()); out[:,c]=np.fft.irfft(np.fft.rfft(x[:,c],m)*np.fft.rfft(ir,m),m)[:len(x)]
    return out
dry=mus*.55+drm*.8+mel*.62+sfx*.62; mix=dry+verb(mus*.1+mel*.22+drm*.05+sfx*.3)
x=mix[:int(SR*D)]; x[-int(SR*.5):]*=np.linspace(1,0,int(SR*.5))[:,None]; x=np.tanh(x/np.percentile(np.abs(x),99.7)*.95)*.92
with wave.open(sys.argv[1],'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes())
