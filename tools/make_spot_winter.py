"""틀린 그림 찾기 C(겨울 얼음 놀이 그림) 생성: python3 tools/make_spot_winter.py <원본 그림> <출력 폴더>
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


def vfill(M, noise=2):
    """세로로 이어 메우기 (세로 나뭇결 판자 위의 그림 지우기)"""
    rs = np.random.RandomState(3)
    for x in np.unique(np.where(M)[1]):
        ys = np.where(M[:, x])[0]
        for r in np.split(ys, np.where(np.diff(ys) > 1)[0] + 1):
            t0, b0 = r[0] - 1, r[-1] + 1
            T, B = a[t0, x].copy(), a[b0, x].copy()
            for y in r: t = (y - t0) / (b0 - t0); a[y, x] = T * (1 - t) + B * t + rs.normal(0, noise, 3)
    sm = nd.uniform_filter(a, (1, 3, 1)); a[M] = a[M] * 0.5 + sm[M] * 0.5


HSV = hsv(A); Hh, S, V = HSV[..., 0], HSV[..., 1], HSV[..., 2]
red = (Hh < 14) | (Hh > 236)
zones = []
def Z(name, cx, cy, rx=34, ry=32): zones.append(dict(name=name, x=round(cx / W, 4), y=round(cy / H, 4), rx=round(rx / W, 4), ry=round(ry / H, 4)))
def soft(m, box, cond): return nd.binary_dilation(m, iterations=1) & box & cond


# 1 망글곰 빨간 목도리 → 파랑
b = boxm(405, 449, 640, 502); m = b & red & (S > 70)
m = soft(m, b, (S > 50) & ((Hh < 20) | (Hh > 230))); hue(m, 150); Z('망글곰 빨간 목도리 → 파랑', 520, 475, 80, 36)
# 2 고슴도치 파란 모자 → 빨강
b = boxm(240, 494, 320, 544); m = b & (Hh > 120) & (Hh < 175) & (S > 70)
m = soft(m, b, (Hh > 110) & (Hh < 185) & (S > 50)); hue(m, 250); Z('고슴도치 파란 모자 → 빨강', 280, 520, 40, 30)
# 3 토끼 분홍 모자 → 초록
b = boxm(716, 413, 799, 448); m = b & ((Hh > 225) | (Hh < 12)) & (S > 40)
m = soft(m, b, ((Hh > 215) | (Hh < 18)) & (S > 28)); hue(m, 80); Z('토끼 분홍 모자 → 초록', 757, 430, 42, 26)
# 4 수달 노란 목도리 → 파랑
b = boxm(882, 576, 1014, 672); m = b & (Hh > 24) & (Hh < 48) & (S > 90)
m = soft(m, b, (Hh > 20) & (Hh < 52) & (S > 60)); hue(m, 150); Z('수달 노란 목도리 → 파랑', 952, 622, 56, 44)
# 5 사슴 빨간 목도리 → 초록
b = boxm(1040, 328, 1090, 372); m = b & ((Hh < 10) | (Hh > 238)) & (S > 70)
m = soft(m, b, ((Hh < 14) | (Hh > 234)) & (S > 50)); hue(m, 85); Z('사슴 빨간 목도리 → 초록', 1064, 350, 30, 26)
# 6 큰 집의 둥근 시계 사라짐 (세로 판자 결로 메움)
m = ell(435, 148, 17, 17); vfill(m, 2.5); Z('큰 집 시계 사라짐', 435, 148, 28, 28)
# 7 하늘의 눈송이 무늬 사라짐
inp(ell(1038, 40, 17, 17), noise=1.2); Z('하늘의 눈송이 무늬 사라짐', 1038, 40, 28, 28)
# 8 망글곰 머리 위 새싹 초록 → 갈색(마른 잎)
b = boxm(518, 306, 583, 356); m = b & (Hh > 40) & (Hh < 115) & (S > 40)
m = soft(m, b, (Hh > 34) & (Hh < 122) & (S > 28)); hue(m, 18); Z('망글곰 머리 위 새싹 초록 → 갈색', 550, 328, 36, 28)
# 9 오른쪽 집 빨간 문 → 파랑
b = boxm(1086, 227, 1114, 274); m = b & ((Hh < 26) | (Hh > 236)) & (S > 70) & (V < 220)
hue(m, 150); Z('오른쪽 집 문 빨강 → 파랑', 1100, 250, 24, 30)
# 10 여우 흰 귀마개 → 분홍
b = ell(1089, 495, 16, 22) | ell(1185, 499, 19, 21); m = b & (A.min(2) > 175) & (S < 60) & ~((A[..., 2] > A[..., 0] + 6) & (V > 200))  # 뒤쪽 얼음(푸른 기)은 빼기
m = nd.binary_opening(m, iterations=1)
lum = A[m].mean(1, keepdims=True) / 238; a[m] = np.array([246, 160, 190]) * lum; Z('여우 흰 귀마개 → 분홍', 1137, 497, 70, 32)

Image.fromarray(A.clip(0, 255).astype(np.uint8)).save(OUT + '/a.png')
Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(OUT + '/b.png')
json.dump(zones, open(OUT + '/zones.json', 'w'), ensure_ascii=False, indent=1)
print(len(zones), 'zones')
