// The view ahead above a sea of clouds (WebGL2): twilight sky, stars, sun, clouds lit by a grazing sun.
// const s = Sky(canvas); s.draw({ t, el, rel, fov, pitch, roll }): el = degrees of the sun above the visible horizon, rel = degrees right of the nose
function Sky(cv) {
  const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false });
  const FS = `#version 300 es
precision highp float;out vec4 o;uniform vec2 S;uniform float t,el,rel,fov,pitch,roll;uniform sampler2D nz;
const float D=.01745329;
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(nz,(i+f+.5)/256.).r;}
float H(vec2 p){float a=.5,s=0.,w=1.;for(int i=0;i<5;i++){float n=n2(p);n=i<2?n:1.-abs(2.*n-1.);s+=a*n;p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.46;}return s;}
float H3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){float n=n2(p);n=i<2?n:1.-abs(2.*n-1.);s+=a*n;p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.46;}return s;}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 sun;float up,dy;
vec3 sky(vec3 d){float y=max(d.y,0.),az=dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(sun.x,0.,sun.z)));float near=pow(max(az*.5+.5,0.),5.);
 vec3 c=mix(vec3(.012,.02,.055),vec3(.11,.27,.58),dy);c=mix(c,mix(vec3(.05,.07,.17),vec3(.42,.6,.84),dy),exp(-y*4.2));
 float g=smoothstep(-9.,-.5,el);
 c+=vec3(.95,.24,.05)*g*exp(-y*mix(16.,9.,near))*(.14+.8*near)*(1.-.5*dy);
 c+=vec3(1.,.62,.2)*g*exp(-y*30.)*near*(.62-.25*dy);
 c+=vec3(.55,.13,.42)*g*exp(-pow((y-.2)/.13,2.))*near*.33*(1.-dy);
 return c;}
void main(){vec2 p=(gl_FragCoord.xy-S*.5)/S.y;float cr=cos(roll*D),sr=sin(roll*D);p=mat2(cr,sr,-sr,cr)*p;float k=2.*tan(fov*D*.5);
 vec3 d=normalize(vec3(p.x*k,p.y*k,1.));float a=pitch*D;d=vec3(d.x,d.y*cos(a)+d.z*sin(a),d.z*cos(a)-d.y*sin(a));
 sun=normalize(vec3(sin(rel*D)*cos(el*D),sin(el*D),cos(rel*D)*cos(el*D)));dy=smoothstep(-1.,24.,el);up=smoothstep(-.5,.3,el);
 vec3 c=sky(d);float cs=clamp(dot(d,sun),-1.,1.),ang=acos(cs)/D;
 // stars
 vec2 q=vec2(atan(d.x,d.z),asin(d.y))*210.;vec2 iq=floor(q);float h=hash(iq);vec2 so=vec2(hash(iq+7.),hash(iq+19.))*.7+.15;
 c+=vec3(.85,.92,1.)*step(.955,h)*smoothstep(.11,.0,length(fract(q)-so))*(.5+.5*sin(t*3.+h*600.))*smoothstep(4.,-3.,el)*smoothstep(.02,.22,d.y)*1.2;
 // high thin cirrus catching the light
 if(d.y>.015){vec2 u=d.xz/d.y;float ci=n2(u*vec2(1.1,.35)+t*.02)*.6+n2(u*vec2(3.3,.9)+9.)*.4;c+=smoothstep(.5,.95,ci)*mix(vec3(.7,.18,.12),vec3(.95,.72,.55),dy)*smoothstep(-6.,1.,el)*.33*smoothstep(.015,.1,d.y)*smoothstep(.8,.2,d.y);}
 vec3 sc=mix(vec3(1.,.42,.1),vec3(1.,.86,.62),smoothstep(-.3,7.,el));
 float cl=0.;
 if(d.y<.012){ // the clouds: a height field, marched
  float z0=t*1.35;vec3 r=vec3(0.,1.05,0.);float am=.62;float s=d.y<-.001?max(0.,(am-r.y)/d.y):40.;float hit=-1.,ph=0.,ps=s;
  float smax=min(60.,d.y<-.001?(-.12-r.y)/d.y:60.);float st=max((min(smax,60.)-s)/44.,.015);
  for(int i=0;i<46;i++){vec3 x=r+d*s;float f=x.y-(H3(vec2(x.x,x.z+z0)*.42)-.32)*1.02;if(f<0.){hit=s;break;}ps=s;s+=max(st*.55,f*.55);if(s>60.)break;}
  if(hit<0.&&d.y<-.004)hit=min((.05-r.y)/d.y,60.);
  if(hit>0.){for(int i=0;i<4;i++){float mi=.5*(ps+hit);vec3 x=r+d*mi;if(x.y-(H3(vec2(x.x,x.z+z0)*.42)-.32)*1.02<0.)hit=mi;else ps=mi;}
   vec3 x=r+d*hit;vec2 u=vec2(x.x,x.z+z0)*.42;float e=.018+hit*.0022,h0=H(u),hx=H(u+vec2(e,0.)),hz=H(u+vec2(0.,e));
   vec3 n=normalize(vec3((h0-hx)/e*.42,1.,(h0-hz)/e*.42));
   vec3 L=normalize(sun+vec3(0.,.13,0.));float df=max(dot(n,L)*.75+.25,0.);
   float sh=1.;for(int i=1;i<6;i++){float w=float(i)*.11;float hh=H3(u+L.xz*w)-h0-L.y*w*1.3;sh=min(sh,1.-clamp(hh*3.2,0.,.8));}
   float crest=smoothstep(.34,.72,h0);
   vec3 am2=mix(vec3(.018,.028,.07),vec3(.2,.29,.45),dy)*(.45+.85*crest)+vec3(.13,.05,.09)*smoothstep(-8.,0.,el)*(.4+crest);
   float az=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(sun.x,0.,sun.z))),0.);
   vec3 cc=am2+sc*df*sh*(.95*up+.2*smoothstep(-6.,0.,el))*(.35+.8*crest);
   cc+=sc*pow(az,26.)*crest*sh*up*.55;
   float fg=1.-exp(-pow(hit/27.,1.6));c=mix(cc,sky(normalize(vec3(d.x,.004,d.z)))*.93,clamp(fg,0.,1.));cl=1.;}}
 // the sun
 float vis=smoothstep(-.012,.006,d.y+.002);
 float disc=smoothstep(1.02,.86,ang)*vis*smoothstep(-1.1,-.8,el);
 c+=sc*(exp(-ang*.8)*.9+exp(-ang*.2)*.2)*smoothstep(-2.2,.6,el)*(cl>.5?.6:1.);
 c+=sc*exp(-abs(d.y-sun.y)*170.)*exp(-ang*.11)*.4*up;
 c=mix(c,mix(vec3(9.,5.2,1.9),vec3(9.,8.4,7.),dy),disc);
 // light rays
 vec2 v=vec2(d.x-sun.x,d.y-sun.y);float an=atan(v.y,v.x);c+=sc*pow(max(0.,n2(vec2(an*5.+20.,t*.25))*.6+n2(vec2(an*11.+40.,t*.4))*.4),3.)*exp(-ang*.12)*.32*up;
 c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.96));
 vec2 w=gl_FragCoord.xy/S-.5;c*=1.-.55*dot(w,w);c+=(hash(gl_FragCoord.xy+fract(t)*91.)-.5)/110.;o=vec4(c,1.);}`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(pr, "a"), 2, gl.FLOAT, false, 0, 0);
  // the noise: same on every page that renders
  let s = 12345; const px = new Uint8Array(65536).map(() => ((s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, px); for (const [k, v] of [["MIN_FILTER", gl.LINEAR], ["MAG_FILTER", gl.LINEAR], ["WRAP_S", gl.REPEAT], ["WRAP_T", gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], v);
  const U = {}; for (const n of ["S", "t", "el", "rel", "fov", "pitch", "roll"]) U[n] = gl.getUniformLocation(pr, n);
  return { draw(p) { gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.S, cv.width, cv.height); for (const n of ["t", "el", "rel", "fov", "pitch", "roll"]) gl.uniform1f(U[n], p[n] ?? 0); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}
