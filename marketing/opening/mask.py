from PIL import Image
import numpy as np
for i,n in((0,'night'),(1,'dawn')):
    a=np.asarray(Image.open(f'e{i}.png').convert('RGB')).astype(float);h,w=a.shape[:2]
    y=np.clip(np.arange(h)/170,0,1);y=y*y*(3-2*y);al=np.repeat((y*255)[:,None],w,1)
    Image.fromarray(np.dstack([a,al]).astype('uint8'),'RGBA').save(f'../../apps/mobile/assets/opening-{n}.webp',quality=84,method=6)
