from PIL import Image, ImageDraw
import math
S=2048; im=Image.new('RGB',(S,S)); px=ImageDraw.Draw(im)
for y in range(S):
    t=y/S; a,b=(249,169,180),(255,209,182); px.line([(0,y),(S,y)],fill=tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3)))
cx,cy,r=S/2,S*.585,S*.215; top=(cx,S*.2)
d=math.dist(top,(cx,cy)); th=math.acos(r/d); base=-math.pi/2
pts=[top]; n=120; a0=base+th; a1=base-th+2*math.pi
pts+=[(cx+r*math.cos(a0+(a1-a0)*i/n),cy+r*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
px.polygon(pts,fill=(212,63,98))
px.arc([cx-r*.6,cy-r*.6,cx+r*.6,cy+r*.6],95,175,fill='white',width=int(S*.026))
for s in (1024,512,192,180):
    if s==1024: im.resize((s,s),3).save('scripts/icon-1024.png')
    else: im.resize((s,s),3).save(f'public/icon-{s}.png')
