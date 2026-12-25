# v3.4 地図の読み取り：assets/ref/odani_map_ref.png から森・平地・道・建物を粗いマスに読み取り、区画と家の位置を合わせる（3つの手順をつなげたもの。/tmp/mapx で順に実行した）
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
ref=np.asarray(Image.open('/home/claude/azemori/assets/ref/odani_map_ref.png').convert('RGB')).astype(np.int32)
X0,Y0,KX,W,H=600,40,0.4,344,248
r,g,b=ref[...,0],ref[...,1],ref[...,2]
L=(r*3+g*6+b)//10; sat=np.maximum(np.maximum(r,g),b)-np.minimum(np.minimum(r,g),b)
road=(sat<28)&(L>120)&(L<235)
label=np.zeros(road.shape,bool)
# 文字・ピンの箱（切り抜き座標 = 元 − (600,40)）
B=[(0,75,85,118),(105,82,192,118),(195,52,232,106),(340,72,485,102),(535,138,605,168),(700,118,732,142),(125,180,228,218),(455,208,632,248),(330,305,492,358),(452,402,668,458),(238,398,402,442),(262,486,412,522),(348,578,472,612),(65,586,252,618),(578,455,625,565),(380,285,412,308)]
for x0,y0,x1,y1 in B: label[y0+40:y1+40, x0+600:x1+600]=True
road&=~label
forest=(L<95)&(g>=r)
# 粗い地図へ
def down(m):
  out=np.zeros((H,W))
  for py in range(H):
    for px in range(W):
      x0=int(X0+px/KX); y0=int(Y0+py/KX); x1=int(X0+(px+1)/KX); y1=int(Y0+(py+1)/KX)
      out[py,px]=m[y0:y1,x0:x1].mean()
  return out
valid=~(label&(L>150))
fr=down(forest&valid)/np.maximum(down(valid),1e-3); rd=down(road); lb=down(label)
cls=np.where(fr>0.5,0,1)  # 0 森 1 平地
# なめらかに（3x3 の多数決を2回）
for _ in range(2):
  s=ndi.uniform_filter(cls.astype(float),3); cls=np.where(s>0.5,1,0)
# 小さな島を消す
for v in (0,1):
  lab,n=ndi.label(cls==v); sizes=ndi.sum(np.ones_like(cls),lab,range(1,n+1))
  for i,sz in enumerate(sizes):
    if sz<14: cls[lab==i+1]=1-v
rm=rd>0.22
lab,n=ndi.label(rm,structure=np.ones((3,3)))
out=cls.copy()
for i in range(1,n+1):
  m=lab==i; ys,xs=np.where(m); sz=m.sum(); bw=xs.max()-xs.min()+1; bh=ys.max()-ys.min()+1
  if sz>=10 and max(bw,bh)>=6: out[m]=2          # 道
  elif sz>=2 and max(bw,bh)<=4: out[m]=3         # 建物
TOWNS=[]
for t in TOWNS:
  a=int((t[0]-X0)*KX); b2=int((t[1]-Y0)*KX); c=int((t[2]-X0)*KX); d=int((t[3]-Y0)*KX)
  sub=out[b2:d,a:c]; sub[sub==1]=4; sub[sub==0]=4
np.save('base.npy',out)
col=np.array([[47,90,52],[166,208,100],[243,238,224],[180,178,170],[214,210,198]])
Image.fromarray(col[out].astype(np.uint8)).resize((W*3,H*3),Image.NEAREST).save('base.png')
print(np.bincount(out.ravel()))
import numpy as np, re, json
from scipy import ndimage as ndi
X0,Y0,KX,W,H=600,40,0.4,344,248
base=np.load('base.npy')
src=open('/home/claude/azemori/src/map2d.js').read()
TOWNS=[[852,430,1030,532],[1205,460,1300,580]]
for t in TOWNS:
  A=int((t[0]-X0)*KX); B=int((t[1]-Y0)*KX); C=int((t[2]-X0)*KX); D=int((t[3]-Y0)*KX)
  sub=base[B:D,A:C]; sub[(sub==1)|(sub==0)|(sub==3)]=4
town=base==4
np.save('base2.npy',base)
print('town cells',town.sum())
toD=lambda x,y:(int(round((x-X0)*KX)),int(round((y-Y0)*KX)))
toO=lambda px,py:(round(px/KX+X0),round(py/KX+Y0))
m=re.search(r"const RECTS = \{(.*?)\};",src,re.S)
rects={int(p):list(map(int,v)) for p,*v in re.findall(r"(\d+): \[(\d+), (\d+), (\d+), (\d+)\]",m.group(1))}
used=np.zeros_like(base,bool); used[base==4]=True
new={}
order=sorted(rects,key=lambda p:-(rects[p][2]-rects[p][0])*(rects[p][3]-rects[p][1]))
for pid in order:
  x0,y0,x1,y1=rects[pid]; cx,cy=(x0+x1)/2,(y0+y1)/2; hw,hh=(x1-x0)*0.36,(y1-y0)*0.38; x0,y0,x1,y1=cx-hw,cy-hh,cx+hw,cy+hh
  a,b=toD(x0,y0); c,d=toD(x1,y1); w,h=c-a,d-b
  best=None
  for dy in range(-35,36):
    for dx in range(-35,36):
      A,B=a+dx,b+dy
      if A<1 or B<1 or A+w>=W-1 or B+h>=H-1: continue
      sub=base[B:B+h,A:A+w]; u=used[B-2:B+h+2,A-2:A+w+2]
      if u.any(): continue
      op=(sub==1).mean(); road=(sub==2).mean(); bl=(sub==3).mean()
      if op<0.78 or road>0.1 or bl>0.04: continue
      cost=dx*dx+dy*dy
      if best is None or cost<best[0]: best=(cost,A,B)
  if best is None: print('no fit',pid); new[pid]=rects[pid]; continue
  _,A,B=best; used[B:B+h,A:A+w]=True
  ox0,oy0=toO(A,B); ox1,oy1=toO(A+w,B+h); new[pid]=[ox0,oy0,ox1,oy1]
print(json.dumps(new))
json.dump(new,open('rects.json','w'))
import numpy as np, re, json
from scipy import ndimage as ndi
X0,Y0,KX,W,H=600,40,0.4,344,248
base=np.load('base2.npy')
R={int(k):v for k,v in json.load(open('rects.json')).items()}
toD=lambda x,y:(int(round((x-X0)*KX)),int(round((y-Y0)*KX)))
toO=lambda px,py:[round(px/KX+X0),round(py/KX+Y0)]
used=np.zeros_like(base,bool)
for v in R.values():
  a,b=toD(v[0],v[1]); c,d=toD(v[2],v[3]); used[b-1:d+1,a-1:c+1]=True
# 11 を探し直す（半径を広げる）
v=R[11]; a,b=toD(v[0],v[1]); c,d=toD(v[2],v[3]); w,h=c-a,d-b; best=None
for dy in range(-60,61):
  for dx in range(-60,61):
    A,B=a+dx,b+dy
    if A<1 or B<1 or A+w>=W-1 or B+h>=H-1: continue
    sub=base[B:B+h,A:A+w]
    if used[B-2:B+h+2,A-2:A+w+2].any(): continue
    if (sub==1).mean()<0.75 or (sub==2).mean()>0.1 or (sub==4).any(): continue
    cst=dx*dx+dy*dy
    if best is None or cst<best[0]: best=(cst,A,B)
_,A,B=best; R[11]=toO(A,B)+toO(A+w,B+h); used[B-1:B+h+1,A-1:A+w+1]=True
print('11 ->',R[11])
src=open('/home/claude/azemori/src/map2d.js').read()
m=re.search(r"const OWNER_HOME = \{(.*?)\};",src); homes={int(k):[int(x),int(y)] for k,x,y in re.findall(r"(\d+): \[(\d+), (\d+)\]",m.group(1))}
taken=np.zeros_like(base,bool)
def snap(px,py,ok,rad=30):
  best=None
  for dy in range(-rad,rad+1):
    for dx in range(-rad,rad+1):
      X,Y=px+dx,py+dy
      if X<3 or Y<3 or X>=W-3 or Y>=H-3: continue
      if not ok(X,Y): continue
      c=dx*dx+dy*dy
      if best is None or c<best[0]: best=(c,X,Y)
  return best
H2={}
for pid in range(1,13):
  v=R[pid]; cx,cy=toD((v[0]+v[2])/2,(v[1]+v[3])/2)
  okb=lambda X,Y:(base[Y,X]==3 or (base[Y,X]==1 and (base[Y-2:Y+3,X-2:X+3]==2).any())) and not used[Y-3:Y+4,X-3:X+4].any() and not taken[Y-4:Y+5,X-4:X+5].any()
  b=snap(cx,cy,okb,40)
  if not b: print('home?',pid); b=(0,cx,cy-8)
  _,X,Y=b; taken[Y,X]=True; H2[pid]=toO(X,Y)
m=re.search(r"const P0 = \{(.*?)\};",src,re.S)
P={}
for k,x,y,rest in re.findall(r"(\w+): \[(\d+), (\d+)((?:, [^\]]*)?)\]",m.group(1)):
  P[k]=[int(x),int(y),rest]
for k in ['barn','senpai','houses1','youngh','pass','stream','shrine','houses0','houses2','shop','home','pond']:
  x,y,rest=P[k]; px,py=toD(x,y)
  if k=='pond': ok=lambda X,Y: base[Y,X]==1 and not used[Y-4:Y+5,X-5:X+6].any() and not taken[Y-3:Y+4,X-3:X+4].any()
  elif k=='home': ok=lambda X,Y: base[Y,X]==4 and not taken[Y-3:Y+4,X-3:X+4].any()
  else: ok=lambda X,Y: base[Y,X] in (1,3,4) and (base[Y-2:Y+3,X-2:X+3]==2).any() and not used[Y-3:Y+4,X-4:X+5].any() and not taken[Y-3:Y+4,X-3:X+4].any()
  b=snap(px,py,ok,30)
  if b: _,X,Y=b; taken[Y,X]=True; P[k][0:2]=toO(X,Y)
  else: print('place?',k)
# 区画のところは平地（区画の絵で上書きする）
# RLE
flat=base.ravel(); runs=[]; cur=flat[0]; n=0
for v in flat:
  if v==cur and n<35*36-1: n+=1
  else: runs.append((cur,n)); cur=v; n=1
runs.append((cur,n))
def b36(n): s='0123456789abcdefghijklmnopqrstuvwxyz'; return s[n//36]+s[n%36]
rle=''.join('FOWBT'[c]+b36(n) for c,n in runs)
json.dump({'rects':R,'homes':H2,'places':{k:v[:2] for k,v in P.items()},'rle':rle},open('final.json','w'))
print(len(rle)); print(R); print(H2); print({k:v[:2] for k,v in P.items()})
