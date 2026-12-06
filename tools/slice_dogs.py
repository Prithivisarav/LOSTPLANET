"""Slice the robot-dog showcase image into one sprite sheet per variant.

Source: assets/sprites/source/robot-dogs-showcase.png (four variants on black, labelled rows).
Same method as tools/slice_bosses.py: blobs -> variant panel + row -> frames, black removed,
scaled to 0.7 (smooth downscale) and packed into assets/sprites/dogs/<variant>.png aligned on the
legs. After running, update assets/animations/dogs.anim.js from meta.json.

Usage (needs Pillow + numpy):
    python3 tools/slice_dogs.py assets/sprites/source/robot-dogs-showcase.png OUTDIR preview.png 0.7
"""
import numpy as np, sys, json, os
from PIL import Image, ImageDraw
from collections import deque
SRC=sys.argv[1]; OUTDIR=sys.argv[2]; PREVIEW=sys.argv[3]
A=np.asarray(Image.open(SRC).convert('RGB')).astype(int)
FG=A.max(2)>14
PANELS={
 'basic':(100,748,52,500,[('idle',96),('walk',170),('run',245),('attack',324),('hurt',396),('death',462)]),
 'guard':(875,1532,48,500,[('idle',96),('walk',170),('run',246),('attack',326),('hurt',398),('death',463)]),
 'scout':(100,748,562,1012,[('idle',610),('walk',683),('run',755),('attack',825),('hurt',892),('death',958)]),
 'hound':(875,1532,558,1012,[('idle',610),('walk',684),('run',758),('attack',835),('hurt',898),('death',962)]),
}
def comps(mask,ox,oy):
    h,w=mask.shape; lab=np.zeros((h,w),int); out=[]
    for sy,sx in zip(*np.nonzero(mask)):
        if lab[sy,sx]: continue
        n=len(out)+1; q=deque([(sy,sx)]); lab[sy,sx]=n; ys=[];xs=[]
        while q:
            y,x=q.popleft(); ys.append(y); xs.append(x)
            for ny in (y-1,y,y+1):
                for nx in (x-1,x,x+1):
                    if 0<=ny<h and 0<=nx<w and mask[ny,nx] and not lab[ny,nx]: lab[ny,nx]=n; q.append((ny,nx))
        ys=np.array(ys);xs=np.array(xs)
        out.append(dict(n=len(ys),x0=xs.min()+ox,x1=xs.max()+ox,y0=ys.min()+oy,y1=ys.max()+oy,cy=ys.mean()+oy,cx=xs.mean()+ox))
    return out
result={}; prev=Image.open(SRC).convert('RGB'); d=ImageDraw.Draw(prev)
for pid,(x0,x1,y0,y1,rows) in PANELS.items():
    cs=[c for c in comps(FG[y0:y1,x0:x1],x0,y0) if c['n']>=3]
    rowsY=np.array([r for _,r in rows]); byrow={a:[] for a,_ in rows}
    for c in cs: byrow[rows[int(np.argmin(abs(rowsY-c['cy'])))][0]].append(c)
    result[pid]={}
    for anim,parts in byrow.items():
        big=sorted([c for c in parts if c['n']>=60],key=lambda c:c['x0'])
        frames=[]
        for c in big:
            if frames and c['x0']-frames[-1]['x1']<14: f=frames[-1]; f.update(x0=min(f['x0'],c['x0']),x1=max(f['x1'],c['x1']),y0=min(f['y0'],c['y0']),y1=max(f['y1'],c['y1']))
            else: frames.append(dict(x0=c['x0'],x1=c['x1'],y0=c['y0'],y1=c['y1']))
        for c in parts:   # attach small specks / particles to the nearest frame if close
            if c['n']>=60 or not frames: continue
            f=min(frames,key=lambda f:abs((f['x0']+f['x1'])/2-c['cx']))
            if c['x0']>=f['x0']-20 and c['x1']<=f['x1']+20:
                f.update(x0=min(f['x0'],c['x0']),x1=max(f['x1'],c['x1']),y0=min(f['y0'],c['y0']),y1=max(f['y1'],c['y1']))
        result[pid][anim]=[[int(f['x0']),int(f['y0']),int(f['x1']),int(f['y1'])] for f in frames]
        for f in frames: d.rectangle([f['x0'],f['y0'],f['x1'],f['y1']],outline=(0,255,0))
    print(pid,{a:len(v) for a,v in result[pid].items()})
prev.save(PREVIEW); json.dump(result,open(os.path.join(OUTDIR,'boxes.json'),'w'))


# ---------- manual fix: the Hound's last attack frame sits low and was counted as a hurt frame ----------
h=result['hound']; h['attack']=h['attack'][:3]+[h['hurt'][3]]; h['hurt']=h['hurt'][:3]
# ---------- cut out, scale, pack ----------
SCALE=float(sys.argv[4]) if len(sys.argv)>4 else 0.7
def shift_or(m,r):
    o=m.copy()
    for dy in range(-r,r+1):
        for dx in range(-r,r+1):
            if dx*dx+dy*dy<=r*r: o|=np.roll(np.roll(m,dy,0),dx,1)
    return o
def flood_out(passable):
    h,w=passable.shape; reach=np.zeros((h,w),bool); q=deque()
    for y in range(h): q.extend([(y,0),(y,w-1)])
    for x in range(w): q.extend([(0,x),(h-1,x)])
    while q:
        y,x=q.popleft()
        if not(0<=y<h and 0<=x<w) or reach[y,x] or not passable[y,x]: continue
        reach[y,x]=True; q.extend([(y+1,x),(y-1,x),(y,x+1),(y,x-1)])
    return reach
def cutbox(b):
    x0,y0,x1,y1=b; P=4
    c=np.zeros((y1-y0+1+2*P,x1-x0+1+2*P,3),int); c[P:-P,P:-P]=A[y0:y1+1,x0:x1+1]
    fg=c.max(2)>14
    out=flood_out(~shift_or(fg,2)); out=(shift_or(out,2)&~fg)|out
    alpha=~out
    img=Image.fromarray(np.dstack([c,np.where(alpha,255,0)]).astype(np.uint8))
    img=img.crop(img.getbbox())
    return img.resize((max(1,round(img.width*SCALE)),max(1,round(img.height*SCALE))),Image.LANCZOS if SCALE<1 else Image.NEAREST)
os.makedirs(os.path.join(OUTDIR,'dogs'),exist_ok=True)
meta={}
for b,anims in result.items():
    rows=[]
    for a,boxes in anims.items():
        fr=[]
        for bx in boxes:
            f=cutbox(bx); al=np.asarray(f)[...,3]
            low=al[int(al.shape[0]*0.5):]; xs=np.nonzero(low>128)[1]   # anchor on the legs
            fr.append((f,float(np.median(xs)) if len(xs) else f.width/2))
        rows.append((a,fr))
    L=max(ax for _,r in rows for f,ax in r); R=max(f.width-ax for _,r in rows for f,ax in r)
    half=int(np.ceil(max(L,R)))+1; FW=half*2; FH=max(f.height for _,r in rows for f,_ in r)+1
    cols=max(len(r) for _,r in rows)
    sheet=Image.new('RGBA',(FW*cols,FH*len(rows)),(0,0,0,0))
    for ri,(a,r) in enumerate(rows):
        for ci,(f,ax) in enumerate(r): sheet.alpha_composite(f,(int(round(ci*FW+half-ax)),ri*FH+FH-f.height))
    sheet.save(os.path.join(OUTDIR,'dogs',b+'.png'))
    meta[b]={'frameWidth':FW,'frameHeight':FH,'rows':{a:[ri,len(r)] for ri,(a,r) in enumerate(rows)}}
json.dump(meta,open(os.path.join(OUTDIR,'dogs','meta.json'),'w'),indent=1)
print(json.dumps(meta))
