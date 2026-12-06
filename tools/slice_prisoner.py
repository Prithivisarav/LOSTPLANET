"""Slice the prisoner sprite sheet image into assets/sprites/prisoner.png.

The source art is a labelled showcase image (cells on a dark grid background), not a game-ready
sheet. This script cuts each cell, removes the background (sealing small outline gaps so the
dark visor is kept), strips run dust and wall pieces, scales to game size, and packs every
animation into one row of equal-size frames aligned on the feet and helmet.

Usage (needs Pillow + numpy):
    python3 tools/slice_prisoner.py SOURCE.png preview.png 0.5 assets/sprites/prisoner.png
If the source image changes layout, update the cell borders in ROWS below.
"""
import numpy as np, sys, pickle
from PIL import Image
from collections import deque
A=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int); out=sys.argv[2]
ROWS={
 'idle':(19,128,[302,389,489,594,692]),
 'run':(152,266,[302,398,504,605,711,830,946,1057,1160]),
 'jump':(293,426,[302,398,504,605,711,806]),
 'fall':(293,426,[830,929,1046,1178]),
 'dash':(462,589,[302,450,591,770]),
 'hurt':(616,755,[117,201,283,361]),
 'wall_slide':(616,755,[414,520,616,728]),
 'attack':(616,755,[780,948,1089,1208,1304]),
}
LARGEST_ONLY={'run','wall_slide'}
BG=np.array([16,26,36])
def shift_or(m,r):
    o=m.copy()
    for dy in range(-r,r+1):
        for dx in range(-r,r+1):
            if dx*dx+dy*dy>r*r: continue
            o|=np.roll(np.roll(m,dy,0),dx,1)
    return o
def flood(passable,seeds_edges=True):
    h,w=passable.shape; reach=np.zeros((h,w),bool); q=deque()
    for y in range(h):
        for x in (0,w-1): q.append((y,x))
    for x in range(w):
        for y in (0,h-1): q.append((y,x))
    while q:
        y,x=q.popleft()
        if reach[y,x] or not passable[y,x]: continue
        reach[y,x]=True
        for ny,nx in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
            if 0<=ny<h and 0<=nx<w and not reach[ny,nx] and passable[ny,nx]: q.append((ny,nx))
    return reach
def components(mask):
    h,w=mask.shape; lab=np.zeros((h,w),int); n=0; sizes=[0]
    for sy in range(h):
        for sx in range(w):
            if mask[sy,sx] and not lab[sy,sx]:
                n+=1; sizes.append(0); q=deque([(sy,sx)]); lab[sy,sx]=n
                while q:
                    y,x=q.popleft(); sizes[n]+=1
                    for ny in (y-1,y,y+1):
                        for nx in (x-1,x,x+1):
                            if 0<=ny<h and 0<=nx<w and mask[ny,nx] and not lab[ny,nx]: lab[ny,nx]=n; q.append((ny,nx))
    return lab,sizes
def cut(top,bot,x0,x1,name):
    raw=A[top+3:bot-2, x0+3:x1-2]
    P=5; c=np.empty((raw.shape[0]+2*P,raw.shape[1]+2*P,3),int); c[:]=BG; c[P:-P,P:-P]=raw
    r,g,b=c[...,0],c[...,1],c[...,2]
    d=np.sqrt(((c-BG)**2).sum(2))
    fam=(g-r>=6)&(g-r<=16)&(b-g>=5)&(b-g<=16)&(c.max(2)<62)      # bg + faint grid lines
    bg=(d<14)|fam
    if name=='run': bg|=(r>=b-2)&(r>55)                         # dust clouds
    if name=='wall_slide': bg|=((b-g)<22)&((g-r)>12)&(c.max(2)<140)   # teal wall pieces
    fg=~bg
    # closing: dilate fg by 3, then the outside reachable through non-dilated area is background
    dil=shift_or(fg,3)
    outside=flood(~dil)
    outside=shift_or(outside,3)&bg | outside   # erode back: grow outside 3px but only over bg pixels
    alpha=~outside
    if name in LARGEST_ONLY:
        lab,s=components(alpha)
        if len(s)>1:
            k=int(np.argmax(s[1:]))+1; alpha=lab==k
    c=c[P:-P,P:-P]; alpha=alpha[P:-P,P:-P]
    rgba=np.dstack([c,np.where(alpha,255,0)]).astype(np.uint8)
    return Image.fromarray(rgba)
frames={k:[cut(t,b,xs[i],xs[i+1],k) for i in range(len(xs)-1)] for k,(t,b,xs) in ROWS.items()}
pw=180;ph=145;n=max(len(v) for v in frames.values())
prev=Image.new('RGBA',(pw*n,ph*len(frames)),(255,0,255,255))
for ri,(k,fs) in enumerate(frames.items()):
    for i,f in enumerate(fs): prev.alpha_composite(f,(i*pw,ri*ph))
prev.save(out)
pickle.dump({k:[(f.tobytes(),f.size) for f in v] for k,v in frames.items()},open(out+'.pkl','wb'))

# ---------- pack into a uniform sprite sheet ----------
import json
SCALE=float(sys.argv[3]) if len(sys.argv)>3 else 0.5
sheet_out=sys.argv[4] if len(sys.argv)>4 else None
items=[]
for k,fs in frames.items():
    row=[]
    for f in fs:
        bb=f.getbbox(); f=f.crop(bb)
        f=f.resize((max(1,round(f.width*SCALE)),max(1,round(f.height*SCALE))),Image.LANCZOS)
        a=np.asarray(f)[...,3]
        top=a[:max(1,int(a.shape[0]*0.35))]
        xs=np.nonzero(top>128)[1]
        ax=float(np.median(xs)) if len(xs) else f.width/2     # anchor on helmet/shoulders
        row.append((f,ax))
    items.append((k,row))
L=max(ax for _,r in items for f,ax in r); R=max(f.width-ax for _,r in items for f,ax in r)
half=int(np.ceil(max(L,R)))+1; FW=half*2; FH=max(f.height for _,r in items for f,_ in r)+1
cols=max(len(r) for _,r in items)
sheet=Image.new('RGBA',(FW*cols,FH*len(items)),(0,0,0,0))
for ri,(k,r) in enumerate(items):
    for ci,(f,ax) in enumerate(r):
        sheet.alpha_composite(f,(int(round(ci*FW+half-ax)), ri*FH+FH-f.height))
if sheet_out:
    sheet.save(sheet_out)
    print(json.dumps({'frameWidth':FW,'frameHeight':FH,'rows':{k:[ri,len(r)] for ri,(k,r) in enumerate(items)}}))
