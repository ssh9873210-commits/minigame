"""달라진 곳 찾기(망글 숲 다리 그림) 생성: python3 tools/make_memory_forest.py <원본 그림> <출력 폴더>
a.png(원본), 10군데를 바꾼 b.png, 정답 좌표 zones.json 을 만듦."""
import sys, json
import numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]
from PIL import Image
from scipy import ndimage as nd
def inpaint(a, M, it=800):
    a=a.copy(); M=M.copy()
    # 초기값: 가까운 바깥 화소
    idx=nd.distance_transform_edt(M, return_distances=False, return_indices=True)
    a[M]=a[idx[0][M], idx[1][M]]
    for _ in range(it):
        s=(np.roll(a,1,0)+np.roll(a,-1,0)+np.roll(a,1,1)+np.roll(a,-1,1))/4
        a[M]=s[M]
    return a
def region_inpaint(a, box, M, it=800, noise=0):
    x0,y0,x1,y1=box; pad=4
    sub=a[y0-pad:y1+pad, x0-pad:x1+pad].copy()
    m=np.zeros(sub.shape[:2],bool); m[pad:-pad,pad:-pad]=M
    r=inpaint(sub,m,it)
    if noise:
        rs=np.random.RandomState(1); r[m]+=rs.normal(0,noise,(m.sum(),3))
    a[y0-pad:y1+pad, x0-pad:x1+pad]=r
def hsv(a):
    return np.array(Image.fromarray(np.clip(a,0,255).astype(np.uint8)).convert('HSV')).astype(float)
def rgb(h):
    return np.array(Image.fromarray(np.clip(h,0,255).astype(np.uint8),'HSV').convert('RGB')).astype(float)
Image.open(SRC).convert('RGB').save(OUT+'/a.png')
A=np.array(Image.open(OUT+'/a.png').convert('RGB')).astype(float)
a=A.copy(); W,H=1344,756
yy,xx=np.mgrid[0:H,0:W]
def ell(cx,cy,rx,ry): return ((xx-cx)/rx)**2+((yy-cy)/ry)**2<=1
def boxm(x0,y0,x1,y1): m=np.zeros((H,W),bool); m[y0:y1,x0:x1]=True; return m
def inp(M, noise=2, it=1500):
    ys,xs=np.where(M); x0,y0,x1,y1=xs.min()-6,ys.min()-6,xs.max()+7,ys.max()+7
    region_inpaint(a,(x0,y0,x1,y1),M[y0:y1,x0:x1],it,noise)
def hfill(M, noise=3):
    rs=np.random.RandomState(2)
    for y in np.unique(np.where(M)[0]):
        row=M[y]; xs=np.where(row)[0]
        runs=np.split(xs, np.where(np.diff(xs)>1)[0]+1)
        for r in runs:
            l,rr=r[0]-1,r[-1]+1
            L,R=a[y,l].copy(),a[y,rr].copy()
            for x in r:
                t=(x-l)/(rr-l); a[y,x]=L*(1-t)+R*t+rs.normal(0,noise,3)
    # 세로로 살짝 부드럽게
    sm=nd.uniform_filter(a,(3,1,1)); a[M]=a[M]*0.5+sm[M]*0.5
HSV=hsv(A)
Hh,S,V=HSV[...,0],HSV[...,1],HSV[...,2]
zones=[]
def Z(name,cx,cy,rx=34,ry=32): zones.append(dict(name=name,x=round(cx/W,4),y=round(cy/H,4),rx=round(rx/W,4),ry=round(ry/H,4)))

# 1 하늘의 노랑 나비 사라짐
inp(ell(843,207,37,35), noise=1.5); Z('하늘의 노랑 나비 사라짐',842,207,40,40)
# 2 새집 지붕 빨강 → 파랑
m=boxm(232,226,300,262)&((Hh<16)|(Hh>232))&(S>80)
m=nd.binary_dilation(m,iterations=1)&boxm(232,226,300,262)&(S>45)
h=HSV.copy(); h[...,0][m]=150; a[m]=rgb(h)[m]; Z('새집 지붕 빨강 → 파랑',265,248,42,40)
# 3 파랑새 → 빨강새
m=boxm(1100,308,1172,372)&(Hh>125)&(Hh<175)&(S>50)
m=nd.binary_dilation(m,iterations=1)&boxm(1100,308,1172,372)&(Hh>115)&(Hh<185)&(S>30)
h=HSV.copy(); h[...,0][m]=250; a[m]=rgb(h)[m]; Z('표지판 위 파랑새 → 빨강',1135,340,40,40)
# 4 큰 버섯 빨강 → 보라
m=boxm(50,465,128,520)&ell(88,489,38,24)&((Hh<18)|(Hh>232))&(S>70)
m=nd.binary_dilation(m,iterations=1)&boxm(50,465,128,520)&(S>60)&((Hh<25)|(Hh>225))
lab,n=nd.label(m); sz=nd.sum(m,lab,range(1,n+1)); m=lab==1+int(np.argmax(sz))
m=nd.binary_dilation(m,iterations=1)&(S>40)&(V>115)&((Hh<25)|(Hh>225))&ell(88,489,38,24)
lab,n=nd.label(m); m=lab==lab[492,88]
h=HSV.copy(); h[...,0][m]=200; a[m]=rgb(h)[m]; Z('큰 버섯 빨강 → 보라',88,495,40,40)
# 5 물뿌리개 회색 → 빨강
m=boxm(146,540,212,595)&(S<45)&(V>95)&(V<235)
lab,n=nd.label(m); sz=nd.sum(m,lab,range(1,n+1)); m=lab==1+int(np.argmax(sz))
m=nd.binary_closing(m,iterations=1)&(S<60)&(V>80)
lum=A[m].mean(1,keepdims=True)/190; a[m]=np.array([226,92,80])*lum; Z('물뿌리개 회색 → 빨강',180,568,40,36)
# 6 분홍 나비 → 파랑
m=boxm(398,386,440,425)&((Hh>215)|(Hh<15))&(S>35)&(V>150)
m=nd.binary_dilation(m,iterations=1)&boxm(398,386,440,425)&(S>25)&(V>140)&((Hh>200)|(Hh<20))
h=HSV.copy(); h[...,0][m]=145; a[m]=rgb(h)[m]; Z('토끼 위 분홍 나비 → 파랑',418,405,34,34)
# 7 보온병 주황 → 파랑
m=boxm(280,615,312,672)&(Hh>8)&(Hh<40)&(S>118)&(V>120)
lab,n=nd.label(m); sz=nd.sum(m,lab,range(1,n+1)); m=lab==1+int(np.argmax(sz))
m=nd.binary_fill_holes(nd.binary_closing(m,iterations=2))&(S>100)
h=HSV.copy(); h[...,0][m]=145; a[m]=rgb(h)[m]; Z('보온병 주황 → 파랑',296,643,30,40)
# 8 오리 사라짐
d=np.abs(A-np.array([150,195,215])).sum(2)
m=ell(746,601,30,27)&(d>80); m=nd.binary_fill_holes(nd.binary_closing(m,iterations=2)); m=nd.binary_dilation(m,iterations=4)
# 왼쪽 물결을 옮겨 붙이고 가장자리는 부드럽게
soft=nd.gaussian_filter(m.astype(float),2.5)[...,None]; src=np.roll(A,60,axis=1)
a[:]=a*(1-soft)+src*soft; Z('냇물의 오리 사라짐',746,601,40,38)
# 9 사과 빨강 → 초록
m=boxm(1083,568,1168,628)&ell(1124,597,44,28)&((Hh<10)|(Hh>232))&(S>80)
m=nd.binary_dilation(m,iterations=1)&ell(1124,597,44,28)&(S>50)&(V>100)&((Hh<13)|(Hh>225))
m=nd.binary_fill_holes(nd.binary_closing(m,iterations=2))&ell(1124,597,44,28)&(V>90)&((Hh<16)|(Hh>215)|(S<90))
lab,n=nd.label(m); sz=nd.sum(m,lab,range(1,n+1)); m=np.isin(lab,[i+1 for i in range(n) if sz[i]>=40])
h=HSV.copy(); h[...,0][m]=60; a[m]=rgb(h)[m]; Z('바구니 사과 빨강 → 초록',1124,598,48,40)
# 10 표지판 밑 도토리 사라짐
m=boxm(1074,412,1108,460)&((V<190)|(Hh<30))&~((Hh>40)&(Hh<110)&(S>60))
m=nd.binary_fill_holes(nd.binary_closing(m,iterations=2)); m=nd.binary_dilation(m,iterations=2)&boxm(1072,414,1110,462)
inp(m, noise=3); Z('표지판 밑 도토리 사라짐',1091,438,34,38)

Image.fromarray(a.clip(0,255).astype(np.uint8)).save(OUT+'/b.png')
json.dump(zones,open(OUT+'/zones.json','w'),ensure_ascii=False,indent=1)
