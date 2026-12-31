import sys,numpy as np,cv2,onnxruntime as ort
S=ort.InferenceSession('isnet.onnx')
def mask(bgr):
    im=cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB);x=cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA).astype('float32')/255-.5
    y=S.run(None,{S.get_inputs()[0].name:x.transpose(2,0,1)[None]})[0][0,0];y=(y-y.min())/(y.max()-y.min())
    return cv2.resize(y,(bgr.shape[1],bgr.shape[0]),interpolation=cv2.INTER_CUBIC).clip(0,1)
def cutout(src,dst,w=1600):
    b=cv2.imread(src);s=2400/b.shape[1]
    if s<1:b=cv2.resize(b,None,fx=s,fy=s,interpolation=cv2.INTER_AREA)
    m=mask(b)
    # second pass, close on the aircraft
    ys,xs=np.where(m>.5);p=int(.05*(xs.max()-xs.min()));x0,x1,y0,y1=max(0,xs.min()-p),min(b.shape[1],xs.max()+p),max(0,ys.min()-p),min(b.shape[0],ys.max()+p)
    b=b[y0:y1,x0:x1];m=mask(b);m=np.clip((m-.12)/.76,0,1)
    # colour of the edges taken from inside the aircraft, against a halo of sky
    k=(m>.95).astype('uint8');inp=cv2.inpaint(cv2.resize(b,None,fx=.5,fy=.5),1-cv2.resize(k,None,fx=.5,fy=.5,interpolation=cv2.INTER_NEAREST),3,cv2.INPAINT_TELEA) if 0 else None
    n,l,st,_=cv2.connectedComponentsWithStats((m>.3).astype('uint8'));big=1+st[1:,4].argmax();m=m*cv2.dilate((l==big).astype('uint8'),np.ones((5,5)))
    out=np.dstack([b,(m*255).astype('uint8')]);s=w/out.shape[1];out=cv2.resize(out,None,fx=s,fy=s,interpolation=cv2.INTER_AREA) if s<1 else out
    cv2.imwrite(dst,out);return out.shape
if __name__=='__main__':print(cutout(*sys.argv[1:3]))
