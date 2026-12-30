"""Places the voice-over clips (c1.mp3 … c9.mp3) of sun-west.html on the picture. python3 voice-sun-west.py <clips dir> out.wav"""
import subprocess, sys, wave, numpy as np
SR=48000; N=int(45.5*SR); out=np.zeros(N); TEMPO=1.05
# clip, start and end in the clip (s), time in the reel (s)
SEG=[(1,.12,1.9,.08),(1,2.28,3.0,1.95),(2,.1,.72,4.5),(2,1.08,2.1,5.15),(2,3.0,4.6,6.25),(2,5.17,6.15,7.85),(2,6.74,7.65,8.85),(3,0,2.6,9.9),(3,3.23,4.5,12.75),
 (4,.15,1.75,15.05),(5,.1,.86,18.75),(5,1.17,1.9,19.6),(5,2.2,2.78,20.75),(5,3.24,5.07,21.35),(6,.1,.74,24.8),(6,.94,2.2,25.5),(6,2.7,4.8,26.85),(6,4.9,5.97,28.95),
 (7,.13,1.85,30.6),(7,2.2,2.75,32.4),(7,3.17,3.8,33.2),(8,.11,1.68,35.35),(8,2.1,5.68,36.95),(9,.11,2.55,40.5),(9,2.9,3.65,43.0)]
end=0
for c,a,b,t in SEG:
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-t',str(b-a),'-i',f'{sys.argv[1]}/c{c}.mp3','-af',f'atempo={TEMPO}','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True)
    x=np.frombuffer(r.stdout,'<f4').astype(float).copy(); k=int(.012*SR); x[:k]*=np.linspace(0,1,k); x[-k:]*=np.linspace(1,0,k)
    if t<end: print('OVERLAP',c,a,t,round(end,2))
    i=int(t*SR); out[i:i+len(x)]+=x[:N-i]; end=t+len(x)/SR
with wave.open(sys.argv[2],'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out,-1,1)*32767).astype('<i2').tobytes())
