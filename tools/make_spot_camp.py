"""틀린 그림 찾기 B(망글 숲 캠프 그림) 생성: python3 tools/make_spot_camp.py <원본 그림> <출력 폴더>
원본을 a.png 로, 다른 곳 10군데를 넣은 그림을 b.png 로, 정답 좌표를 zones.json 으로 만듦."""
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC, OUT = sys.argv[1], sys.argv[2]
A = np.array(Image.open(SRC).convert('RGB')).astype(float)
H, W = A.shape[:2]
a = A.copy()
yy, xx = np.mgrid[0:H, 0:W]


def ell(cx, cy, rx, ry): return ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1
def boxm(x0, y0, x1, y1): m = np.zeros((H, W), bool); m[y0:y1, x0:x1] = True; return m


def inpaint(sub, M, it):
    sub = sub.copy()
    idx = nd.distance_transform_edt(M, return_distances=False, return_indices=True)
    sub[M] = sub[idx[0][M], idx[1][M]]
    for _ in range(it):
        s = (np.roll(sub, 1, 0) + np.roll(sub, -1, 0) + np.roll(sub, 1, 1) + np.roll(sub, -1, 1)) / 4
        sub[M] = s[M]
    return sub


def inp(M, noise=2, it=1500):
    """가려 지우기: 둘레 색으로 메움 (+ 살짝 거친 느낌)"""
    ys, xs = np.where(M); x0, y0, x1, y1 = xs.min() - 6, ys.min() - 6, xs.max() + 7, ys.max() + 7
    r = inpaint(a[y0:y1, x0:x1], M[y0:y1, x0:x1], it)
    if noise: r[M[y0:y1, x0:x1]] += np.random.RandomState(1).normal(0, noise, (M[y0:y1, x0:x1].sum(), 3))
    a[y0:y1, x0:x1] = r


def hfill(M, noise=3):
    """가로로 이어 메우기 (나뭇결 같은 곳의 글자 지우기)"""
    rs = np.random.RandomState(2)
    for y in np.unique(np.where(M)[0]):
        xs = np.where(M[y])[0]
        for r in np.split(xs, np.where(np.diff(xs) > 1)[0] + 1):
            l, rr = r[0] - 1, r[-1] + 1
            L, R = a[y, l].copy(), a[y, rr].copy()
            for x in r: t = (x - l) / (rr - l); a[y, x] = L * (1 - t) + R * t + rs.normal(0, noise, 3)
    sm = nd.uniform_filter(a, (3, 1, 1)); a[M] = a[M] * 0.5 + sm[M] * 0.5


def hsv(x): return np.array(Image.fromarray(np.clip(x, 0, 255).astype(np.uint8)).convert('HSV')).astype(float)
def rgb(h): return np.array(Image.fromarray(np.clip(h, 0, 255).astype(np.uint8), 'HSV').convert('RGB')).astype(float)


def hue(M, to):
    """색깔만 바꾸기 (밝기·명암은 그대로). to: PIL 색상값 0~255"""
    h = hsv(a); h[..., 0][M] = to; a[M] = rgb(h)[M]


HSV = hsv(A); Hh, S, V = HSV[..., 0], HSV[..., 1], HSV[..., 2]
red = (Hh < 14) | (Hh > 236)
zones = []
def Z(name, cx, cy, rx=34, ry=32): zones.append(dict(name=name, x=round(cx / W, 4), y=round(cy / H, 4), rx=round(rx / W, 4), ry=round(ry / H, 4)))
def soft(m, box, cond): return nd.binary_dilation(m, iterations=1) & box & cond


# 1 달 옆(오른쪽 위) 반짝이 별 사라짐
inp(ell(742, 68, 17, 19), noise=1.2); Z('하늘의 반짝이 별 사라짐', 742, 68, 30, 32)
# 2 텐트 빨간 줄무늬 → 파랑
b = boxm(852, 205, 1232, 428); m = b & red & (S > 60)
m = soft(m, b, (S > 40) & ((Hh < 22) | (Hh > 228))); hue(m, 150); Z('텐트 빨간 줄무늬 → 파랑', 1040, 320, 120, 90)
# 3 망글곰 망토 초록 → 파랑
b = boxm(412, 392, 578, 506); m = b & (Hh > 50) & (Hh < 120) & (S > 40)
hue(m, 152); Z('망글곰 망토 초록 → 파랑', 470, 440, 60, 50)
# 4 고슴도치 스카프 노랑 → 빨강
b = boxm(760, 492, 826, 536); m = b & (Hh > 22) & (Hh < 48) & (S > 110) & (V > 150)
m = soft(m, b, (Hh > 18) & (Hh < 52) & (S > 80)); hue(m, 250); Z('고슴도치 스카프 노랑 → 빨강', 793, 512, 34, 28)
# 5 보온병 주황 → 초록
b = boxm(1006, 612, 1046, 667) & ~boxm(1036, 663, 1046, 667); m = b & (Hh > 6) & (Hh < 28) & (S > 95)
h = hsv(a); h[..., 0][m] = 78; h[..., 1][m] *= 0.72; a[m] = rgb(h)[m]; Z('보온병 주황 → 초록', 1024, 643, 28, 44)
# 6 나무 그루터기 옆 버섯 빨강 → 보라
b = (ell(107, 580, 25, 16) | ell(146, 602, 13, 10) | ell(97, 610, 10, 7)) & (xx < 158); m = b & red & (S > 70)
m = soft(m, b, (S > 55) & ((Hh < 20) | (Hh > 230))); hue(m, 200); Z('빨간 버섯 → 보라', 118, 592, 50, 34)
# 7 표지판 "CAMP" 글자·화살표 사라짐
b = boxm(242, 433, 322, 463); m = b & (V < 120)
m = nd.binary_dilation(m, iterations=2) & boxm(241, 432, 323, 464); hfill(m, 3); Z('표지판 "CAMP" 글자 사라짐', 280, 445, 50, 28)
# 8 가방 옆 침낭 주황 → 파랑 (침낭 모양을 직접 그린 영역 안만: 바로 아래 여우는 그대로)
from PIL import ImageDraw
pm = Image.new('L', (W, H), 0)
ImageDraw.Draw(pm).polygon([(1198, 528), (1226, 530), (1252, 538), (1270, 558), (1271, 586), (1256, 594), (1232, 593), (1225, 590), (1217, 582), (1208, 573), (1200, 567), (1197, 548)], fill=255)
b = np.array(pm) > 0; m = b & (Hh > 2) & (Hh < 34) & (S > 45)
hue(m, 150); Z('침낭 주황 → 파랑', 1234, 560, 38, 36)
# 9 왼쪽 아래 흰 데이지 → 분홍
b = boxm(60, 648, 120, 706); m = b & (A.min(2) > 175) & (S < 60)
lum = A[m].mean(1, keepdims=True) / 235; a[m] = np.array([246, 150, 186]) * lum; Z('흰 데이지 → 분홍', 90, 676, 32, 32)
# 10 초승달 사라짐 (빛무리는 하늘색으로 메움)
b = ell(515, 105, 50, 48); m = b & (V > 150)
m = nd.binary_dilation(m, iterations=6) & ell(515, 105, 58, 56); inp(m, noise=1.2, it=2500); Z('초승달 사라짐', 515, 105, 50, 48)

Image.fromarray(A.clip(0, 255).astype(np.uint8)).save(OUT + '/a.png')
Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(OUT + '/b.png')
json.dump(zones, open(OUT + '/zones.json', 'w'), ensure_ascii=False, indent=1)
print(len(zones), 'zones')
