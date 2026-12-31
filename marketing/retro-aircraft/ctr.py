import sys,json,cv2,numpy as np,math
C=json.load(open(sys.argv[1]))
# the fin as seen: leading edge, tip, trailing edge down to the tailplane, root
fin=np.array(C.get('fin') or [(1346,416),(1600,237),(1684,244),(1632,362),(1500,432)],np.float32)
m=cv2.moments(fin);x,y=m['m10']/m['m00'],m['m01']/m['m00'];k=4.3;a=C['logo'][3]
def gap(x,y,k):
    ca,sa=math.cos(math.radians(a)),math.sin(math.radians(a));return min(cv2.pointPolygonTest(fin,(x+k*(u*ca-v*sa),y+k*(u*sa+v*ca)),True)-4.4*k for u,v in((0,-6.93),(-6,3.47),(6,3.47)))
print('centre',x,y,'marge',gap(x,y,k));C['logo']=[x,y,k,a];json.dump(C,open(sys.argv[1],'w'))
x0,y0=fin.min(0);x1,y1=fin.max(0)
k=float(sys.argv[2]) if len(sys.argv)>2 else 4.0
g,x,y=max((gap(X,Y,k),X,Y) for X in range(int(x0),int(x1),2) for Y in range(int(y0),int(y1),2));print('place',x,y,'marge',round(g,1));C['logo']=[x,y,k,a];json.dump(C,open(sys.argv[1],'w'))
