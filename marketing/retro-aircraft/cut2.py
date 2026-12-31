import sys,cv2,numpy as np
from cut import mask
from pymatting import estimate_alpha_cf,estimate_foreground_ml
b=cv2.imread(sys.argv[1]);m=mask(b);ys,xs=np.where(m>.5);p=40
x0,x1,y0,y1=max(0,xs.min()-p),min(b.shape[1],xs.max()+p),max(0,ys.min()-p),min(b.shape[0],ys.max()+p)
b=b[y0:y1,x0:x1];m=mask(b);print(b.shape)
fg=cv2.erode((m>.9).astype('uint8'),np.ones((9,9)));bg=1-cv2.dilate((m>.08).astype('uint8'),np.ones((13,13)))
tri=np.full(m.shape,.5);tri[fg>0]=1;tri[bg>0]=0
im=b[...,::-1]/255.;a=estimate_alpha_cf(im,tri);f=estimate_foreground_ml(im,a)
a=np.clip((a-.06)/.88,0,1)
o=np.dstack([(f[...,::-1]*255),a*255]).clip(0,255).astype('uint8');cv2.imwrite(sys.argv[2],o)
bgc=np.array([90,45,15.]);v=o[...,:3]*a[...,None]+bgc*(1-a[...,None]);cv2.imwrite(sys.argv[2].replace('.png','_chk.png'),v.astype('uint8'))
