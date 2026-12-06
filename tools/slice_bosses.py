"""Slice the chapter-boss showcase image into one sprite sheet per boss.

Source: assets/sprites/source/bosses-showcase.png (six bosses on black, labelled rows).
Finds each sprite as a connected blob, assigns it to its boss panel + animation row, splits rows
into frames, removes the black background, scales 2x (nearest, keeps pixels crisp) and packs each
boss into assets/sprites/bosses/<id>.png aligned on the feet. Frames that touch neighbours are
fixed by hand in OVR. After running, regenerate assets/animations/bosses.anim.js from meta.json.

Usage (needs Pillow + numpy):
    python3 tools/slice_bosses.py assets/sprites/source/bosses-showcase.png OUTDIR preview.png 2
"""
import numpy as np, sys, json, os
from PIL import Image, ImageDraw
from collections import deque
SRC=sys.argv[1]; OUTDIR=sys.argv[2]; PREVIEW=sys.argv[3]
A=np.asarray(Image.open(SRC).convert('RGB')).astype(int)
FG=A.max(2)>14
PANELS={ # id: (x0,x1,y0,y1,[(anim,rowY)])
 'stalker':(90,705,40,346,[('idle',76),('walk',134),('attack',194),('hurt',255),('death',312)]),
 'void_wraith':(90,705,386,695,[('idle',427),('float',485),('attack',550),('hurt',607),('death',661)]),
 'corrupted_knight':(80,732,729,1012,[('idle',765),('walk',822),('attack',877),('hurt',921),('death',970)]),
 'bone_crawler':(815,1532,40,362,[('idle',79),('walk',141),('attack',207),('hurt',272),('death',328)]),
 'abyss_worm':(815,1532,393,706,[('idle',425),('move',484),('attack',556),('hurt',618),('death',674)]),
 'devourer':(825,1532,731,1012,[('idle',770),('attack',837),('hurt',904),('death',964)]),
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

# ---------- manual fixes where frames touch each other or neighbouring rows ----------
A_ = 'auto'
OVR={
 'bone_crawler':{'hurt':[(A_,0),(A_,1),[1186,253,1284,314],[1338,256,1452,312]]},
 'abyss_worm':{'hurt':[(A_,0),(A_,1),(A_,2)],'attack':[[828,520,979,589],[1002,520,1179,596],[1192,520,1368,606],[1368,526,1472,602]],
               'die':[[826,649,1004,703],[1006,649,1179,703],[1196,649,1359,703],[1361,649,1406,703],[1406,649,1518,703]]},
 'devourer':{'idle':[(A_,0),(A_,1),(A_,2),[1332,731,1460,806]],
             'attack':[(A_,0),(A_,1),(A_,2),[1326,806,1529,894]]},
}
for b,anims in OVR.items():
    for a,lst in anims.items():
        auto=result[b][a if a in result[b] else 'death']
        key=a if a in result[b] else 'death'
        result[b][key]=[auto[x[1]] if isinstance(x,tuple) else x for x in lst]

# ---------- cut out, scale, pack ----------
SCALE=int(sys.argv[4]) if len(sys.argv)>4 else 2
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
    return img.resize((img.width*SCALE,img.height*SCALE),Image.NEAREST)
os.makedirs(os.path.join(OUTDIR,'bosses'),exist_ok=True)
meta={}
for b,anims in result.items():
    rows=[]
    for a,boxes in anims.items():
        fr=[]
        for bx in boxes:
            f=cutbox(bx); al=np.asarray(f)[...,3]
            top=al[:max(1,int(al.shape[0]*0.4))]; xs=np.nonzero(top>128)[1]
            fr.append((f,float(np.median(xs)) if len(xs) else f.width/2))
        rows.append((a,fr))
    L=max(ax for _,r in rows for f,ax in r); R=max(f.width-ax for _,r in rows for f,ax in r)
    half=int(np.ceil(max(L,R)))+1; FW=half*2; FH=max(f.height for _,r in rows for f,_ in r)+1
    cols=max(len(r) for _,r in rows)
    sheet=Image.new('RGBA',(FW*cols,FH*len(rows)),(0,0,0,0))
    for ri,(a,r) in enumerate(rows):
        for ci,(f,ax) in enumerate(r): sheet.alpha_composite(f,(int(round(ci*FW+half-ax)),ri*FH+FH-f.height))
    sheet.save(os.path.join(OUTDIR,'bosses',b+'.png'))
    meta[b]={'frameWidth':FW,'frameHeight':FH,'rows':{a:[ri,len(r)] for ri,(a,r) in enumerate(rows)}}
json.dump(meta,open(os.path.join(OUTDIR,'bosses','meta.json'),'w'),indent=1)
print(json.dumps(meta))
