# '니편내편' 그림: 선생님이 준 그림(tools/side_ref.webp)에서 동물 4마리·화살표 단추·점수판을 오려 img/side/ 에 저장
import os
import cv2
import numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
O = os.path.join(R, 'img', 'side'); os.makedirs(O, exist_ok=True)
A = np.array(Image.open(os.path.join(R, 'tools', 'side_ref.webp')).convert('RGB'))

def cut(cx, cy, r, thr, scale=1.6):
    """동그라미 안에서 진한 테두리로 둘러싸인 가장 큰 덩어리만 남김 (잎·하트 같은 꾸밈은 빠짐)"""
    k = 3  # 크게 키워서 가장자리를 매끈하게
    c = A[cy - r:cy + r, cx - r:cx + r]; big = cv2.resize(c, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    lum = big.astype(int) @ np.array([3, 6, 1]) // 10
    n = big.shape[0]; yy, xx = np.mgrid[:n, :n]; inside = (xx - n / 2) ** 2 + (yy - n / 2) ** 2 < (r * k * .93) ** 2
    free = ((lum >= thr) | ~inside).astype(np.uint8)
    _, lab = cv2.connectedComponents(free, connectivity=4); fg = (lab != lab[0, 0]).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    m, lab, st, _ = cv2.connectedComponentsWithStats(fg); fg = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    fg = cv2.dilate(fg, np.ones((3, 3), np.uint8))
    a = cv2.GaussianBlur(fg * 255.0, (0, 0), 1.6)
    # 가장자리에 남은 바탕빛은 안쪽 선 색으로 바꿈
    core = cv2.erode(fg, np.ones((7, 7), np.uint8)); rgb = big.copy()
    _, idx = cv2.distanceTransformWithLabels((1 - core).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(core); lut = np.zeros((idx.max() + 1, 3), np.uint8); lut[idx[ys, xs]] = big[ys, xs]
    rgb = np.where((core == 1)[..., None], big, lut[idx])
    ys, xs = np.nonzero(a > 8); im = Image.fromarray(np.dstack([rgb, a.astype(np.uint8)]))
    im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)); s = scale / k
    return im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)

def save(im, n): im.save(f'{O}/{n}.webp', 'WEBP', quality=90, alpha_quality=95, method=6); print(n, im.size, os.path.getsize(f'{O}/{n}.webp') // 1024, 'KB')
def outline(im, w=9):
    """맨 앞 동물: 흰 테두리를 두른 그림"""
    p = w + 5; b = Image.new('RGBA', (im.width + p * 2, im.height + p * 2)); b.paste(im, (p, p)); a = np.array(b.split()[3])
    e = cv2.dilate(a, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (w * 2 + 1,) * 2)); e = cv2.GaussianBlur(e, (0, 0), 1)
    f = Image.fromarray(np.dstack([np.full(a.shape + (3,), 255, np.uint8), e])); f.alpha_composite(b); return f
for n, (x, y, thr) in enumerate([(165, 491, 120), (163, 762, 140), (701, 491, 130), (701, 762, 150)]):
    im = cut(x, y, 122, thr); save(im, f'c{n}'); save(outline(im), f'f{n}')

def disc(box, n):
    x0, y0, x1, y1 = box; c = Image.fromarray(A[y0:y1, x0:x1]); k = 4
    m = Image.new('L', (c.width * k, c.height * k)); a = np.array(m); cv2.ellipse(a, (a.shape[1] // 2, a.shape[0] // 2), (a.shape[1] // 2 - 6, a.shape[0] // 2 - 6), 0, 0, 360, 255, -1)
    c.putalpha(Image.fromarray(a).resize(c.size, Image.LANCZOS)); save(c, n)
disc((44, 940, 217, 1116), 'al'); disc((647, 940, 820, 1116), 'ar')

# 점수판: 숫자를 지우고 나뭇결로 메움, 말풍선 꼬리는 잘라 냄
x0, y0, x1, y1 = 545, 28, 836, 190; c = A[y0:y1, x0:x1].copy()
d = np.zeros(c.shape[:2], np.uint8); d[68:132, 24:266] = 1
for y in range(68, 132):  # 숫자 양옆 나무색을 이어 줌
    l, r = c[y, 14:24].mean(0), c[y, 266:276].mean(0); t = np.linspace(0, 1, 242)[:, None]; c[y, 24:266] = l * (1 - t) + r * t
c[66:134, 22:268] = cv2.GaussianBlur(c[66:134, 22:268], (0, 0), 1.2)
g = np.random.default_rng(1)
for _ in range(9):
    y = int(g.integers(72, 128)); x = int(g.integers(26, 190)); cv2.line(c, (x, y), (x + int(g.integers(30, 74)), y + int(g.integers(-1, 2))), (150, 98, 58), 1, cv2.LINE_AA)
fg = np.zeros((c.shape[0] * 4, c.shape[1] * 4), np.uint8)
for a, b, w, h, q in [(4, 37, 287, 146, 14), (49, 4, 238, 60, 10)]:  # 판 · 위쪽 이름판
    a, b, w, h, q = [v * 4 for v in (a, b, w, h, q)]
    cv2.rectangle(fg, (a + q, b), (w - q, h), 255, -1); cv2.rectangle(fg, (a, b + q), (w, h - q), 255, -1)
    for X in (a + q, w - q):
        for Y in (b + q, h - q): cv2.circle(fg, (X, Y), q, 255, -1)
fg = cv2.resize(fg, (c.shape[1], c.shape[0]), interpolation=cv2.INTER_AREA)
im = Image.fromarray(np.dstack([c, fg])); save(im, 'sign')
