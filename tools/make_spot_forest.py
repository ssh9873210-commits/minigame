"""틀린 그림 찾기(망글 숲 그림) 생성: python3 tools/make_spot_forest.py <원본 그림> <출력 폴더>
원본의 반짝이 표시를 지운 a.png 와 다른 곳 10군데를 넣은 b.png, 정답 좌표 zones.json 을 만듦."""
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

a=np.array(Image.open(SRC).convert('RGB')).astype(float)
x0,y0,x1,y1=1192,606,1256,672
c=a[y0:y1,x0:x1]
M=(c.min(2)>180)
lab,_=nd.label(M); cy,cx=637-y0,1222-x0; M=lab==lab[cy,cx]
M=nd.binary_dilation(M,iterations=3)
M[656-y0-4:656-y0+5,1224-x0-4:1224-x0+5]=True
region_inpaint(a,(x0,y0,x1,y1),M,1500,noise=3)
from PIL import ImageDraw
im=Image.fromarray(a.clip(0,255).astype(np.uint8)); d=ImageDraw.Draw(im)
d.line([(1219,614),(1229,630),(1237,648)],fill=(196,205,150),width=3)
d.line([(1217,614),(1227,630),(1235,648)],fill=(96,112,62),width=1)
d.line([(1221,614),(1231,630),(1239,648)],fill=(96,112,62),width=1)
im.save(OUT+'/a.png'); a=np.array(im).astype(float)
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

# 1 보라 나비(하늘) 사라짐
inp(ell(507,195,19,20), noise=1.5); Z('하늘의 보라 나비 사라짐',507,195)
# 2 새집 빨간 지붕 → 파랑
m=boxm(895,180,985,222)&((Hh<14)|(Hh>235))&(S>90)
m=nd.binary_dilation(m,iterations=1)&boxm(895,180,985,222)&(S>50)
h=HSV.copy(); h[...,0][m]=150; a[m]=rgb(h)[m]; Z('새집 지붕 빨강 → 파랑',940,200)
# 3 표지판 글씨 사라짐
m=boxm(449,351,518,379)&(V<150); m=nd.binary_dilation(m,iterations=2)&boxm(447,349,520,381)
hfill(m, 3); Z('표지판 "망글 숲" 글씨 사라짐',483,365,44,28)
# 4 오리 사라짐
d=np.abs(A-np.array([170,205,205])).sum(2)
m=ell(192,514,24,22)&(d>70); m=nd.binary_fill_holes(nd.binary_closing(m,iterations=2)); m=nd.binary_dilation(m,iterations=2)
hfill(m, 3); Z('냇물의 오리 사라짐',192,514)
# 5 큰 버섯 흰 점 사라짐
m=boxm(52,640,132,681)&(A[...,0]>215)&(A[...,1]>165)&(A[...,0]-A[...,1]<75)
m=nd.binary_dilation(m,iterations=3)&boxm(50,638,134,683)&(V>110)
inp(m, noise=2.5); Z('빨간 버섯 흰 점 사라짐',92,660,40,30)
# 6 맨 위 책 초록 → 빨강
m=boxm(300,630,375,665)&(Hh>60)&(Hh<120)&(S>45)
h=HSV.copy(); h[...,0][m]=(h[...,0][m]-90)%256; h[...,1][m]=np.minimum(255,h[...,1][m]*1.25); a[m]=rgb(h)[m]; Z('맨 위 책 초록 → 보라',335,642)
# 7 곰 스카프 초록 → 파랑
m=boxm(700,476,834,530)&(Hh>45)&(Hh<125)&(S>35)
h=HSV.copy(); h[...,0][m]=148; a[m]=rgb(h)[m]; Z('망글곰 스카프 초록 → 파랑',762,500,50,26)
# 8 여우 꼬리 끝 흰색 → 주황
m=boxm(980,455,1025,495)&(A.min(2)>150)&(S<90)
lab,n=nd.label(m); sz=nd.sum(m,lab,range(1,n+1)); m=lab==1+int(np.argmax(sz))
m=nd.binary_dilation(m,iterations=2)&(V>150)&(S<120)&boxm(980,455,1025,495)
a[m]=a[m]*0+np.array([236,128,70])*(A[m].mean(1,keepdims=True)/245); Z('여우 꼬리 끝 흰색 → 주황',1005,474,28,26)
# 9 오른쪽 보라 나비 → 노랑
R,G,Bc=A[...,0],A[...,1],A[...,2]
m=boxm(965,553,1012,592)&(Bc>G+4)&(V>150)
m=nd.binary_dilation(m,iterations=1)&boxm(965,553,1012,592)&(Bc>G-6)&(V>150)
lum=A[m].mean(1,keepdims=True)/210
a[m]=np.array([250,214,96])*lum; Z('풀밭 보라 나비 → 노랑',988,572,28,26)
# 10 위쪽 튤립 빨강 → 노랑
m=boxm(1148,628,1188,682)&((Hh<16)|(Hh>232))&(S>60)
m=nd.binary_dilation(m,iterations=1)&boxm(1148,628,1188,682)&(S>40)&((Hh<25)|(Hh>225))
h=HSV.copy(); h[...,0][m]=36; h[...,2][m]=np.minimum(255,h[...,2][m]*1.05); a[m]=rgb(h)[m]; Z('빨간 튤립 → 노랑',1167,655,26,32)

Image.fromarray(a.clip(0,255).astype(np.uint8)).save(OUT+'/b.png')
json.dump(zones,open(OUT+'/zones.json','w'),ensure_ascii=False,indent=1)
