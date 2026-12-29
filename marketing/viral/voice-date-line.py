"""Places the voice-over clips (c1.mp3 … c8.mp3) of date-line.html on the picture. python3 voice-date-line.py <clips dir> out.wav"""
import subprocess, sys, wave, numpy as np
SR=48000; N=int(43.5*SR); out=np.zeros(N); TEMPO=1.05
# clip, start and end in the clip (s), time in the reel (s)
SEG=[(1,.12,2.46,.05),(1,2.84,4.56,2.32),(2,.12,4.52,4.2),(3,.12,1.24,8.42),(3,1.6,3.0,9.5),(3,3.37,5.36,10.95),(3,5.74,6.28,13.25),(3,6.67,7.38,13.95),
 (4,.13,1.47,15.05),(4,1.99,3.73,16.35),(4,4.17,5.82,18.05),(5,1.02,2.67,19.66),(5,3.02,4.4,21.28),(5,4.73,5.15,23.2),(5,5.94,6.58,23.8),
 (6,.14,1.23,24.75),(7,.11,1.86,30.05),(7,2.27,3.13,31.9),(7,3.54,4.85,32.75),(7,5.23,6.63,34.4),(7,7.02,7.97,35.8),(7,8.35,9.1,36.75),(8,.15,2.47,38.35),(8,2.71,3.98,40.75)]
end=0
for c,a,b,t in SEG:
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-t',str(b-a),'-i',f'{sys.argv[1]}/c{c}.mp3','-af',f'atempo={TEMPO}','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True)
    x=np.frombuffer(r.stdout,'<f4').astype(float).copy(); k=int(.012*SR); x[:k]*=np.linspace(0,1,k); x[-k:]*=np.linspace(1,0,k)
    if t<end: print('OVERLAP',c,a,t,round(end,2))
    i=int(t*SR); out[i:i+len(x)]+=x[:N-i]; end=t+len(x)/SR
with wave.open(sys.argv[2],'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out,-1,1)*32767).astype('<i2').tobytes())
