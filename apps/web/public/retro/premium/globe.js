// The Earth at night for the 2026 retrospective (WebGL2): NASA day and night images, a dawn on the horizon, stars.
// const g = Globe(canvas); await g.ready; g.draw({ lon, lat, R, cx, cy, sun }); g.project(g.vec(lon, lat)) → [x, y, in front]
function Globe(cv) {
  const gl = cv.getContext("webgl2", { preserveDrawingBuffer: !/[?&]play\b/.test(location.search), antialias: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("no WebGL2");
  const VS = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
  const FS = `#version 300 es
precision highp float;out vec4 o;uniform vec2 c,S;uniform float R,air,stars,sat;uniform mat3 M;uniform vec3 sun;uniform sampler2D day,night,sky,topo,water;
const float P=3.14159265;
vec2 ll(vec3 w){return vec2(atan(w.y,w.x)/(2.*P)+.5,.5-asin(clamp(w.z,-1.,1.))/P);}
vec4 tx(sampler2D s,vec2 u){float a=fract(u.x),b=fract(u.x+.5)-.5;float x=fwidth(a)<=fwidth(b)+1e-5?a:b;return texture(s,vec2(x,u.y));}
float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec2 f=vec2(gl_FragCoord.x,S.y-gl_FragCoord.y);vec2 p=vec2(f.x-c.x,c.y-f.y)/R;float r=length(p);
 vec3 sv=M*normalize(vec3((f.x-S.x*.5)/S.y,(S.y*.5-f.y)/S.y,-1.1));vec3 st=tx(sky,ll(sv)).rgb;
 vec3 col=pow(st,vec3(1.25))*.9*stars+vec3(.012,.02,.045);
 vec3 L=transpose(M)*sun;
 float side=clamp(dot(normalize(vec3(p,.25)),L)*.5+.55,0.,1.);
 float sd=dot(normalize(vec3(p,.0001)),L);float hz=smoothstep(.0,1.,sd*.5+.5);
 col+=mix(vec3(.12,.34,.95),vec3(1.,.55,.28),smoothstep(.55,1.,sd))*(exp(-max(r-1.,0.)*26.*air)*(.16+1.1*pow(hz,3.))+exp(-max(r-1.,0.)*5.*air)*.34*pow(hz,5.));
 float z=sqrt(max(0.,1.-r*r));vec3 v=vec3(p,z),w=M*v;vec2 u=ll(w);
 float e=1./1024.;float h=tx(topo,u).r,hx=tx(topo,u+vec2(e,0.)).r,hy=tx(topo,u-vec2(0.,e)).r;
 vec3 E=normalize(vec3(-w.y,w.x,1e-4)),N=cross(w,E);vec3 nn=normalize(w-1.6*((hx-h)*E+(hy-h)*N));
 float d=dot(w,sun),db=max(dot(nn,sun),0.);float D=smoothstep(-.1,.2,d);
 vec3 a=pow(tx(day,u).rgb,vec3(1.35))*vec3(1.75,1.7,1.6);float wa=step(.5,tx(water,u).r);a+=wa*vec3(.03,.13,.3);vec3 ni=pow(tx(night,u).rgb,vec3(1.25))*vec3(3.6,2.9,2.);
 float lu=dot(a,vec3(.3,.5,.2));vec3 nl=mix(vec3(.030,.046,.085)+lu*vec3(.05,.065,.10),vec3(.006,.013,.034)+lu*vec3(.0,.01,.03),wa);
 float li=max(0.,ni.r-.55*ni.b)*.9;vec3 g=mix(ni*vec3(1.15,.98,.72)*smoothstep(.06,.95,li)*(1.-wa*.6)+nl,a*(.12+1.05*db),D);
 vec3 H=normalize(L+vec3(0.,0.,1.));g+=wa*vec3(1.,.85,.6)*pow(max(dot(v,H),0.),40.)*.3*D;
 g+=vec3(1.,.42,.15)*exp(-pow((d-.02)/.07,2.))*.07;

 float fr=pow(1.-z,3.);float sl=smoothstep(-.32,.12,d);g+=mix(vec3(.16,.42,.95),vec3(1.,.62,.34),sl*(1.-smoothstep(.1,.45,d)))*fr*(.3+1.25*sl);
 g=mix(vec3(dot(g,vec3(.3,.5,.2)))*vec3(.92,1.,1.16),g,sat);
 col=mix(col,g,smoothstep(1.,1.-1.6/R,r));
 o=vec4(pow(clamp(col,0.,1.),vec3(.92)),1.);}`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(pr, "a"), 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n), rad = Math.PI / 180;
  const ready = Promise.all(["day", "night", "sky", "topo", "water"].map(async (n, i) => {
    const im = new Image(); im.src = `premium/${n}.webp`; await im.decode();
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(U(n), i);
  }));
  const vec = (lon, lat) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];
  let K = null;
  const names = {}; const loc = (n) => (names[n] ??= U(n));
  return {
    ready, vec,
    /** coordinates in the 1080 × 1920 frame; the canvas may be smaller (q = its width / 1080) */
    draw({ lon, lat, R, cx, cy, sun, air = 1, stars = 1, sat = 1 }) {
      const q = cv.width / 1080, f = vec(lon, lat), r = [-Math.sin(lon * rad), Math.cos(lon * rad), 0], u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
      K = { f, r, u, R, cx, cy }; this.K = K; gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(loc("c"), cx * q, cy * q); gl.uniform2f(loc("S"), cv.width, cv.height); gl.uniform1f(loc("R"), R * q); gl.uniform1f(loc("air"), air); gl.uniform1f(loc("stars"), stars); gl.uniform1f(loc("sat"), sat); gl.uniformMatrix3fv(loc("M"), false, [...r, ...u, ...f]);
      gl.uniform3fv(loc("sun"), [0, 1, 2].map((i) => sun[0] * r[i] + sun[1] * u[i] + sun[2] * f[i])); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    project(p, h = 1) { const x = (K.r[0] * p[0] + K.r[1] * p[1] + K.r[2] * p[2]) * h, y = (K.u[0] * p[0] + K.u[1] * p[1] + K.u[2] * p[2]) * h, z = (K.f[0] * p[0] + K.f[1] * p[1] + K.f[2] * p[2]) * h; return [K.cx + x * K.R, K.cy - y * K.R, z > 0 || x * x + y * y > 1]; },
  };
}
