"""Find the rectangular pieces in a tileset showcase image (rows/columns separated by background).
Writes PREVIEW.png with numbered boxes and PREVIEW.png.json with [x0,y0,x1,y1] per piece.
Usage: python3 tools/find_panels.py SHEET.png PREVIEW.png LEFT_MARGIN TOP_MARGIN
  walls: python3 tools/find_panels.py assets/sprites/source/wall-tileset-showcase.png walls.png 152 70
  floor: python3 tools/find_panels.py assets/sprites/source/floor-tileset-showcase.png floor.png 0 0
Then: python3 tools/build_tiles.py <walls sheet> walls.png.json <floor sheet> floor.png.json assets/tiles
"""
import numpy as np, sys, json
from PIL import Image, ImageDraw
src,out,x0,y0=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
im=Image.open(src).convert('RGB'); A=np.asarray(im).astype(int); H,W,_=A.shape
bg=np.array([float(v) for v in sys.argv[5].split(',')]) if len(sys.argv)>5 else np.median(A[:,W-6:W-2].reshape(-1,3),0)
fg=np.sqrt(((A-bg)**2).sum(2))>24; fg[:, :x0]=False; fg[:y0]=False
def runs(v,thr,mingap):
    on=v>thr; out=[]; i=0; n=len(v)
    while i<n:
        if on[i]:
            j=i
            while j<n and (on[j] or (j+mingap<n and on[j:j+mingap].any())): j+=1
            out.append((i,j-1)); i=j
        else: i+=1
    return out
bands=[b for b in runs(fg.sum(1),6,3) if b[1]-b[0]>=10]
panels=[]
for (ya,yb) in bands:
    for (xa,xb) in runs(fg[ya:yb+1].sum(0),1,3):
        if xb-xa<10: continue
        sub=fg[ya:yb+1,xa:xb+1]; ys=np.nonzero(sub.any(1))[0]
        panels.append([int(xa),int(ya+ys[0]),int(xb),int(ya+ys[-1])])
print('bg',bg,'bands',bands,'panels',len(panels))
dr=ImageDraw.Draw(im)
for i,p in enumerate(panels):
    dr.rectangle(p,outline=(0,255,0)); dr.text((p[0]+3,p[1]+3),str(i),fill=(255,255,0))
im.save(out); json.dump(panels,open(out+'.json','w'))
