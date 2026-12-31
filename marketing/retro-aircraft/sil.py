import cv2,numpy as np,sys
import json
C=json.load(open(sys.argv[1]));src,dst,rot,L=C['src'],C['dst'],C['rot'],C['logo']
import math
lx,ly,lk,la=L;ca,sa=math.cos(math.radians(la)),math.sin(math.radians(la))
dots=[(lx+lk*(u*ca-v*sa),ly+lk*(u*sa+v*ca),4.4*lk) for u,v in((0,-6.93),(-6,3.47),(6,3.47))]
o=cv2.imread(src,-1).astype(np.float32)/255;W0=1800;s=W0/o.shape[1]
fl=np.zeros(o.shape[:2],'uint8')
for p in C['erase']:cv2.fillPoly(fl,[np.array(p,np.int32)],255)
wi=np.zeros(o.shape[:2],np.float32)
for x0,y0,x1,y1,n,rx,ry in C['windows']:
    for i in range(n):
        t=i/max(1,n-1);z=np.zeros_like(fl);cv2.ellipse(z,((x0+(x1-x0)*t)*1.,(y0+(y1-y0)*t)*1.),0) if 0 else cv2.ellipse(z,(int(x0+(x1-x0)*t),int(y0+(y1-y0)*t)),(rx,ry),4,0,360,255,-1,cv2.LINE_AA);wi=np.maximum(wi,z/255.)
fl=cv2.GaussianBlur(fl.astype(np.float32)/255,(0,0),2)
o=np.dstack([o,fl,wi]);
if 'clear' in C or 'solid' in C:
    A=o[...,3].copy();h0,w0=A.shape
    for key,val in(('clear',0.),('solid',1.)):
        for p in C.get(key,[]):
            z=np.zeros((h0*4,w0*4),'uint8');cv2.fillPoly(z,[(np.array(p)*4).astype(np.int32)],255);z=cv2.resize(z,(w0,h0),interpolation=cv2.INTER_AREA)/255.;A=A*(1-z)+val*z
    o[...,3]=A
    # paint under the restored parts
    hole=((o[...,:3].sum(2)<.02)&(A>.3)).astype('uint8')
    o[...,:3]=np.where(hole[...,None]>0,.35,o[...,:3])
o[...,:3]*=o[...,3:4];o=cv2.resize(o,None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC)
H,W=o.shape[:2];pad=200;o=np.pad(o,((pad,pad),(60,60),(0,0)));H,W=o.shape[:2]
M=cv2.getRotationMatrix2D((W/2,H/2),rot,1);o=np.dstack([cv2.warpAffine(o[...,i],M,(W,H),flags=cv2.INTER_CUBIC) for i in range(6)]).clip(0,1);a=o[...,3]
a=np.clip((cv2.GaussianBlur(a,(0,0),1.7)-.34)/.42,0,1);nn,ll,st,_=cv2.connectedComponentsWithStats((a>.3).astype('uint8'));a=a*cv2.dilate((ll==1+st[1:,4].argmax()).astype('uint8'),np.ones((3,3)))
cut=o[...,4];win=o[...,5]
rgb=np.where(o[...,3:4]>.02,o[...,:3]/np.maximum(o[...,3:4],.02),0);lum=rgb@np.array([.114,.587,.299],np.float32)
# the paint goes: large tones normalised away, only the relief of the panels, windows and gaps is left
L=(lum*255).clip(0,255).astype('uint8');base=cv2.medianBlur(L,31).astype(np.float32)/255;det=np.clip(lum-base,-.25,.12)*a*(1-cut)-win*.13;det*=np.clip((a-.6)/.4,0,1)
# volume: height from the distance to the edge, lit from above and behind
d=cv2.distanceTransform((a>.5).astype('uint8'),cv2.DIST_L2,5);h=np.sqrt(np.clip(d/46,0,1)*(2-np.clip(d/46,0,1)));h=cv2.GaussianBlur(h,(0,0),3)
gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=5)/20;gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=5)/20;n=np.hypot(gx,gy)+1e-4;k=np.clip(n*9,0,1)
top=np.clip((-gy*-1*1.0+ -gx*.25*-1)/n,0,1) # gradient points inwards: light from above = gradient downwards
bot=np.clip(-gy/n,0,1)
edge=np.exp(-d/2.6);soft=np.exp(-d/13)
rim=(edge*1.0+soft*.34)*top*k;rim*=.75
sky=(soft*.20+np.exp(-d/40)*.10)*bot*k
c=np.zeros((H,W,3),np.float32);body=np.array([.066,.050,.043])[None,None] # bgr
c+=body*(1+.9*(1-np.linspace(0,1,H)[:,None,None]));c+=(det*.55)[...,None]*np.array([1.1,1,.95])
c+=rim[...,None]*np.array([.62,.46,.36])*.75  # the sky above, cold and faint
xx=np.linspace(0,1,W)[None,:];sunx=.55+.6*np.exp(-((xx-.62)/.33)**2)  # the sun is under the wing
warm=((edge*1.05+soft*.42)*.9+np.exp(-d/34)*.16)*bot*k*sunx
c+=warm[...,None]*np.array([.36,.66,1.0])
sky=warm*.6
# parts in front of the fuselage (nacelle, wing, tailplane) catch the light on their own edges
def chk(p,n=3):
    p=np.array(p,np.float32)
    for _ in range(n):
        q=np.roll(p,-1,0);p=np.stack([p*.8+q*.2,p*.2+q*.8],1).reshape(-1,2)
    return p
MS=[]
for P in C.get('parts',[]):
    z=np.zeros((H*2,W*2),'uint8');q=chk(P['p'])*s+np.array([60,pad]);q=(q@M[:,:2].T+M[:,2])*2;cv2.fillPoly(z,[q.astype(np.int32)],255);MS.append(cv2.GaussianBlur(cv2.resize(z,(W,H),interpolation=cv2.INTER_AREA)/255.,(0,0),1.2))
for I,P in enumerate(C.get('parts',[])):
    m=MS[I]*a
    e=cv2.distanceTransform((m>.5).astype('uint8'),cv2.DIST_L2,5);wd=P.get('w',26);hh=cv2.GaussianBlur(np.sqrt(np.clip(e/wd,0,1)*(2-np.clip(e/wd,0,1))),(0,0),2.5);y=cv2.Sobel(hh,cv2.CV_32F,0,1,ksize=5)/20;x=cv2.Sobel(hh,cv2.CV_32F,1,0,ksize=5)/20;nn2=np.hypot(x,y)+1e-4;kk=np.clip(nn2*9,0,1)
    up=np.clip((y-.2*x*0+.25*x)/nn2,0,1)*kk;dn=np.clip(-y/nn2,0,1)*kk;ed=np.exp(-e/2.2);sf=np.exp(-e/(wd*.4))
    for N in MS[I+1:]:up=up*(1-N);dn=dn*(1-N)
    c+=(m*up*(ed*.30+sf*.16)*P.get('g',1))[...,None]*np.array([.62,.46,.36]);c+=(m*dn*(ed*.42+sf*.26)*sunx*P.get('g',1))[...,None]*np.array([.36,.66,1.0])
    c*=1-(cv2.GaussianBlur(m,(0,0),7)*(1-m)*.55)[...,None]  # its shade on what is behind
# the three green lights on the fin
S=1;G=np.zeros((H,W),np.float32);R=M
for x,y,r in dots:
    x=x*s+60;y=y*s+pad;X=R[0,0]*x+R[0,1]*y+R[0,2];Y=R[1,0]*x+R[1,1]*y+R[1,2];r*=s
    z=np.zeros((H*2,W*2),'uint8');cv2.circle(z,(round(X*2*16),round(Y*2*16)),round(r*2*16),255,-1,cv2.LINE_AA,4);G=np.maximum(G,cv2.resize(z,(W,H),interpolation=cv2.INTER_AREA)/255.)
glow=cv2.GaussianBlur(G,(0,0),16)
gr=np.array([.37,.77,.20]);sh=(.40+.9*np.clip(rim+sky,0,.5)+det*.9)[...,None];c=c*(1-G[...,None]*.95)+G[...,None]*gr*sh+glow[...,None]*gr*.03
if 'prop' in C:  # the turning propeller, seen edge-on: a faint disc
    px,py,rx,ry,an=C['prop'];p=np.array([px*s+60,py*s+pad]);p=M[:,:2]@p+M[:,2];z=np.zeros((H*2,W*2),np.float32);cv2.ellipse(z,(int(p[0]*2),int(p[1]*2)),(int(rx*s*2),int(ry*s*2)),an-rot,0,360,1,-1,cv2.LINE_AA);z=cv2.GaussianBlur(cv2.resize(z,(W,H),interpolation=cv2.INTER_AREA),(0,0),2.2)
    yy=np.linspace(-1,1,H)[:,None];pa=z*.34*(1-a);c=np.where((a<.5)[...,None],np.array([.10,.13,.17])[None,None]+np.clip((np.arange(H)[:,None,None]-p[1])/(ry*s),0,1)*np.array([.10,.20,.30]),c);a=np.maximum(a,pa)
g=np.random.default_rng(1).normal(0,.006,(H,W,1));c=np.clip(c+g,0,1)
out=np.dstack([c,a]);ys,xs=np.where(a>.02);out=out[ys.min()-4:ys.max()+4,xs.min()-4:xs.max()+4]
from PIL import Image
im=Image.fromarray((out[...,[2,1,0,3]]*255).astype('uint8'));im.save(dst+'.webp',quality=95,method=6);print(im.size)
b=Image.new('RGBA',im.size,(18,34,66,255));b.alpha_composite(im);b.convert('RGB').save(dst+'.jpg')
