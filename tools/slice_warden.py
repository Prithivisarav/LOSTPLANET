"""Slice the Warden boss sheet (10 actions x 10 frames on a dark grid) into assets/sprites/bosses/warden.png.
Usage (needs Pillow + numpy): python3 tools/slice_warden.py SOURCE.png OUT.png PREVIEW.png
Rows of the output sheet keep the source order:
 0 idle 1 advance 2 run 3 charge 4 shock_slam 5 overhead_smash 6 sweep_strike 7 electrified_burst 8 die 9 angry"""
import sys, json
import numpy as np
from PIL import Image
from collections import deque
src,out,prev=sys.argv[1:4]
A=np.asarray(Image.open(src).convert('RGB')).astype(int)
COLS=[199,339,472,606,739,872,1005,1137,1270,1402,1531]
ROWS=[(74,156),(158,243),(245,329),(331,416),(423,502),(510,596),(603,689),(691,776),(783,862),(869,970)]
NAMES=['idle','advance','run','charge','shock_slam','overhead_smash','sweep_strike','electrified_burst','die','angry']
def dil(m,r):
    o=m.copy()
    for dy in range(-r,r+1):
        for dx in range(-r,r+1):
            if dx*dx+dy*dy<=r*r: o|=np.roll(np.roll(m,dy,0),dx,1)
    return o
def flood(passable):
    h,w=passable.shape; reach=np.zeros((h,w),bool); q=deque()
    for y in range(h): q.extend([(y,0),(y,w-1)])
    for x in range(w): q.extend([(0,x),(h-1,x)])
    while q:
        y,x=q.popleft()
        if not(0<=y<h and 0<=x<w) or reach[y,x] or not passable[y,x]: continue
        reach[y,x]=True; q.extend([(y+1,x),(y-1,x),(y,x+1),(y,x-1)])
    return reach
def comps(mask):
    h,w=mask.shape; lab=np.zeros((h,w),int); sizes=[0]
    for sy,sx in zip(*np.nonzero(mask)):
        if lab[sy,sx]: continue
        n=len(sizes); sizes.append(0); q=deque([(sy,sx)]); lab[sy,sx]=n
        while q:
            y,x=q.popleft(); sizes[n]+=1
            for ny in (y-1,y,y+1):
                for nx in (x-1,x,x+1):
                    if 0<=ny<h and 0<=nx<w and mask[ny,nx] and not lab[ny,nx]: lab[ny,nx]=n; q.append((ny,nx))
    return lab,sizes
def cut(r,c):
    y0,y1=ROWS[r]; x0,x1=COLS[c]+3,COLS[c+1]-3; y0+=6; y1-=3
    cell=A[y0:y1,x0:x1].copy()
    ring=np.concatenate([cell[:4].reshape(-1,3),cell[-4:].reshape(-1,3),cell[:,:4].reshape(-1,3),cell[:,-4:].reshape(-1,3)])
    bg=np.median(ring,0)
    cell[:20,:24]=bg                                   # hide the frame number
    P=5; c2=np.zeros((cell.shape[0]+2*P,cell.shape[1]+2*P,3),int); c2[:]=bg; c2[P:-P,P:-P]=cell
    d=np.sqrt(((c2-bg)**2).sum(2)); fg=(d>20)&(c2.max(2)>=27)   # near-black also counts as background
    outside=flood(~dil(fg,2)); outside=(dil(outside,2)&~fg)|outside
    alpha=~outside
    lab,sz=comps(alpha); keep=np.zeros_like(alpha)
    big=max(sz[1:]) if len(sz)>1 else 0
    for k in range(1,len(sz)):
        if sz[k]<max(25,big*0.004): continue
        ys,xs=np.nonzero(lab==k)
        if ys.max()-ys.min()<=3 and xs.max()-xs.min()>20: continue      # leftover grid-line fragment
        keep|=lab==k
    img=Image.fromarray(np.dstack([c2,np.where(keep,255,0)]).astype(np.uint8))
    return img.crop(img.getbbox()) if img.getbbox() else img
frames=[[cut(r,c) for c in range(10)] for r in range(10)]
def anchor(f):
    a=np.asarray(f)[...,3]; top=a[:max(1,int(a.shape[0]*0.45))]; xs=np.nonzero(top>128)[1]
    return float(np.median(xs)) if len(xs) else f.width/2
L=R=0; FH=0
for row in frames:
    for f in row: ax=anchor(f); L=max(L,ax); R=max(R,f.width-ax); FH=max(FH,f.height)
half=int(np.ceil(max(L,R)))+1; FW=half*2; FH+=1
sheet=Image.new('RGBA',(FW*10,FH*10),(0,0,0,0))
for r,row in enumerate(frames):
    for c,f in enumerate(row): sheet.alpha_composite(f,(int(round(c*FW+half-anchor(f))),r*FH+FH-f.height))
sheet.save(out)
bgv=Image.new('RGBA',sheet.size,(60,64,80,255)); bgv.alpha_composite(sheet); bgv.resize((sheet.width//2,sheet.height//2),Image.LANCZOS).save(prev)
idle_h=[f.height for f in frames[0]]
print(json.dumps({'frameWidth':FW,'frameHeight':FH,'rows':NAMES,'idleHeight':max(idle_h)}))
