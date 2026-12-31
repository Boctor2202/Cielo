"""Geardown's own 2026 reel: the page of the pilots' retrospective (apps/web/public/retro/2026.html), with other scenes.
   python3 build.py data.json → film.html. data.json holds totals only and is not committed."""
import json,sys,os
H=os.path.dirname(os.path.abspath(__file__));P=os.path.join(H,'../../apps/web/public/retro/')
s=open(P+'2026.html').read();d=json.load(open(sys.argv[1]))
d.update(lang='en',name='',landings=0,crew=0,type='A320',weeks=52,busiest=None,busiestLegs=[],asOf='30 December')
a=s.index("let D=SAMPLE;");b=s.index("\n",a);s=s[:a]+"const D="+json.dumps(d,separators=(',',':'))+";"+s[b:]
a=s.index("const st0=");b=s.index("// ---- one continuous camera");s=s[:a]+open(H+'/scenes.js').read()+s[b:]
s=s.replace("premium/",os.path.relpath(P,H)+"/premium/");g=open(P+'premium/globe.js').read().replace("premium/",os.path.relpath(P,H)+"/premium/")
i=s.index('<script src="'+os.path.relpath(P,H)+'/premium/globe.js"></script>');s=s.replace('<script src="'+os.path.relpath(P,H)+'/premium/globe.js"></script>','<script>'+g+'</script>')
s=s[:s.index("/* ?play: plays by itself")]+"</script></body></html>"
open(H+'/film.html','w').write(s)
