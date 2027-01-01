import sys,glob,json,re
# usage: python3 data.py <Manrope variable .ttf> > ../../packages/core/src/badgeData.ts  (needs fontTools; land.json comes from land.cjs)
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
f=instantiateVariableFont(TTFont(sys.argv[1]),{'wght':800})
u=f['head'].unitsPerEm;gs=f.getGlyphSet();cm=f.getBestCmap();G={}
for c in '0123456789.k×':
    p=SVGPathPen(gs,ntos=lambda v:('%.1f'%v).rstrip('0').rstrip('.'));gs[cm[ord(c)]].draw(TransformPen(p,(100/u,0,0,-100/u,0,0)));G[c]=[round(f['hmtx'][cm[ord(c)]][0]*100/u,1),p.getCommands()]
land=json.load(open('land.json'))
def rdp(P,e):
    if len(P)<3:return P
    (a,b),(c,d)=P[0],P[-1];L=((c-a)**2+(d-b)**2)**.5;m=0;q=0
    for i in range(1,len(P)-1):
        x,y=P[i];D=abs((c-a)*(b-y)-(a-x)*(d-b))/L if L else ((x-a)**2+(y-b)**2)**.5
        if D>m:m,q=D,i
    return [P[0],P[-1]] if m<=e else rdp(P[:q+1],e)[:-1]+rdp(P[q:],e)
def simp(d,e=1.1):
    o=''
    for r in re.findall(r'M([^MZ]+)Z?',d):
        n=[float(x) for x in re.findall(r'-?\d*\.?\d+',r)];P=list(zip(n[::2],n[1::2]))
        if len(P)<3:continue
        A=abs(sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(len(P))))/2
        if A<5:continue
        h=len(P)//2;Q=rdp(P[:h+1],e)[:-1]+rdp(P[h:]+[P[0]],e)[:-1]
        if len(Q)<3:continue
        o+='M'+'L'.join('%g %g'%(round(x,1),round(y,1)) for x,y in Q)+'Z'
    return o
L={k:simp(v) for k,v in land.items()};print({k:(len(land[k]),len(v)) for k,v in L.items()},file=sys.stderr)
print('/** The continents seen from space (orthographic, radius 100, centred on 0 0), simplified for the badges. Made by marketing/badges/data.py. */\nexport const LAND = {')
for k,v in L.items():print(f'  {k}: "{v}",')
print('} as const;\n\n/** Manrope 800, 100 units per em: [advance, outline]. Drawn as paths, so a badge needs no font (app, share images). */\nexport const FIGURES: Record<string, [number, string]> = {')
for k,v in G.items():print(f'  "{k}": [{v[0]}, "{v[1]}"],')
print('};')
