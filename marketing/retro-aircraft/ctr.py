import json,cv2,numpy as np,math
C=json.load(open('BCS3.json'))
# the fin as seen: leading edge, tip, trailing edge down to the tailplane, root
fin=np.array([(1346,416),(1600,237),(1684,244),(1632,362),(1500,432)],np.float32)
m=cv2.moments(fin);x,y=m['m10']/m['m00'],m['m01']/m['m00'];k=4.3;a=C['logo'][3]
def gap(x,y,k):
    ca,sa=math.cos(math.radians(a)),math.sin(math.radians(a));return min(cv2.pointPolygonTest(fin,(x+k*(u*ca-v*sa),y+k*(u*sa+v*ca)),True)-4.4*k for u,v in((0,-6.93),(-6,3.47),(6,3.47)))
print('centre',x,y,'marge',gap(x,y,k));C['logo']=[x,y,k,a];json.dump(C,open('BCS3.json','w'))
k=4.0;g,x,y=max((gap(X,Y,k),X,Y) for X in range(1480,1640,2) for Y in range(290,390,2));print('place',x,y,'marge',round(g,1));C['logo']=[x,y,k,a];json.dump(C,open('BCS3.json','w'))
