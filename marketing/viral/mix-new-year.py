"""Places the orchestra (Buzzy, ElevenLabs Music, 120 beats a minute) on new-year.html: its three great hits fall on 3, 11 and 19 s,
its crescendo ends at 27 s, where the theme starts again for the finale. python3 mix-new-year.py music.mp3 out.wav"""
import subprocess, sys, wave, numpy as np
SR=48000; D=31.0
x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',sys.argv[1],'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,'<f4').reshape(-1,2).astype(float)
out=np.zeros((int(SR*D),2)); X=.03  # crossfade before each downbeat
# start in the music, end in the music, place in the reel
for a,b,t in [(1,28,0),(20,22,27),(24,26,29)]:
    lead=X if t else 0; q=x[int((a-lead)*SR):int(b*SR)].copy(); n=int(X*SR)
    if t: q[:n]*=np.sin(np.linspace(0,np.pi/2,n))[:,None]
    q[-n:]*=np.cos(np.linspace(0,np.pi/2,n))[:,None]; i=int((t-lead)*SR); q=q[:len(out)-i]; out[i:i+len(q)]+=q
n=int(1.1*SR); out[-n:]*=np.cos(np.linspace(0,np.pi/2,n))[:,None]
with wave.open(sys.argv[2],'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out,-1,1)*32767).astype('<i2').tobytes())
