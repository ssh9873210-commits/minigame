"""버블 슈터 그림 만들기: 선생님이 준 화면 그림(tools/bubble_ref.webp)에서 구슬·화살표·점수판을 오려내고 배경을 깨끗이 지움.
결과: img/bubble/{bg,b0..b5,arrow,sign}.webp  (pip install opencv-python-headless pillow)"""
import os, math
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFilter
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = R + '/img/bubble/'; os.makedirs(OUT, exist_ok=True)
src = cv2.cvtColor(np.array(Image.open(R + '/tools/bubble_ref.webp').convert('RGB')), cv2.COLOR_RGB2BGR); H, W = src.shape[:2]
rng = np.random.default_rng(3)
save = lambda a, n, q=93: Image.fromarray(cv2.cvtColor(a, cv2.COLOR_BGRA2RGBA if a.shape[2] == 4 else cv2.COLOR_BGR2RGB)).save(OUT + n + '.webp', quality=q, method=6)

# ---------- 구슬 ----------
def circle(cx, cy, r=42.6, k=2):
    p = 46; c = cv2.getRectSubPix(src, (p * 2, p * 2), (cx, cy)); c = cv2.resize(c, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    c = np.clip(c.astype(np.float32) * 1.35 - cv2.GaussianBlur(c, (0, 0), 1.6).astype(np.float32) * .35, 0, 255).astype(np.uint8)
    y, x = np.mgrid[0:p * 2 * k, 0:p * 2 * k]; d = np.hypot(x - p * k + .5, y - p * k + .5); a = np.clip((r * k - d) + .5, 0, 1) * 255
    m = int((p - r - 1) * k); return np.dstack([c, a.astype(np.uint8)])[m:-m, m:-m]
BALL = {'b0': (410.5, 122), 'b1': (545.5, 200), 'b2': (185, 200), 'b3': (140.5, 122), 'b4': (140.5, 278)}
for n, (x, y) in BALL.items(): save(circle(x, y), n)
# 여섯째 구슬: 파란 구슬의 물방울을 지우고 짙은 남색으로, 눈송이 무늬
b = circle(*BALL['b3']); s = b.shape[0]; c = s / 2
m = np.zeros((s, s), np.uint8); cv2.ellipse(m, (int(c), int(c + 2)), (39, 50), 0, 0, 360, 255, -1); f = cv2.inpaint(b[:, :, :3], m, 6, cv2.INPAINT_TELEA); f = np.where(m[..., None] > 0, cv2.GaussianBlur(f, (0, 0), 7), f)
g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; t = np.clip((g - .28) / .62, 0, 1)[..., None]
dark, mid, lite = [np.array(v[::-1], np.float32) for v in ((44, 50, 74), (92, 104, 140), (226, 232, 246))]; f = np.where(t < .6, dark + (mid - dark) * (t / .6), mid + (lite - mid) * ((t - .6) / .4))
im = Image.fromarray(np.dstack([f[:, :, ::-1].astype(np.uint8), b[:, :, 3]])); q = 4; L = Image.new('RGBA', (s * q, s * q)); d = ImageDraw.Draw(L)
def flake(w, col):
    for i in range(6):
        a = i * math.pi / 3 + math.pi / 6; P = lambda r, o=0: (c * q + math.cos(a) * r * q - math.sin(a) * o * q, c * q + math.sin(a) * r * q + math.cos(a) * o * q)
        for u, v in ((P(0), P(36)), (P(20), P(30, 11)), (P(20), P(30, -11))):
            d.line([u, v], fill=col, width=int(w * q)); [d.ellipse([z[0] - w * q / 2, z[1] - w * q / 2, z[0] + w * q / 2, z[1] + w * q / 2], fill=col) for z in (u, v)]
flake(12, (40, 45, 68, 255)); flake(6.5, (240, 246, 255, 255)); im.alpha_composite(L.resize((s, s), Image.LANCZOS)); im.save(OUT + 'b5.webp', quality=93, method=6)

# ---------- 배경 ----------
CX, CY = 455.5, 1004  # 발사대 가운데
# 하늘: 구슬이 있던 위쪽은 아래쪽 하늘색으로 이어지는 바림으로 새로 칠함
end = np.median(src[566:580, 250:700].reshape(-1, 3), 0); top = np.array((233, 212, 172), np.float32); t = np.clip(np.arange(H) / 590, 0, 1)[:, None, None]; sky = top + (end - top) * t + cv2.GaussianBlur(rng.normal(0, 5, (H, W)).astype(np.float32), (0, 0), .8)[..., None]
up = np.zeros((H, W), np.float32); up[:562] = 1; up[562:610] = np.linspace(1, 0, 48)[:, None]; dots = np.zeros((H, W), np.uint8)
for x, y in ((402, 611), (408, 660), (415, 709), (422, 758), (428, 807), (435, 856)): cv2.circle(dots, (x, y), 14, 255, -1)
clean = cv2.inpaint(src, dots, 7, cv2.INPAINT_TELEA); clean[868:898, 398:490] = src[868:898, 230:322]; clean[842:868, 418:452] = src[842:868, 500:534]
bg = np.clip(clean * (1 - up[..., None]) + sky * up[..., None], 0, 255).astype(np.uint8)
post = np.vstack([src[560:860], src[560:860][::-1]])[:560]; bg[:560, :14] = post[:, :14]; bg[:560, 901:] = post[:, 901:]; bg[560:870, :14] = src[560:870, :14]; bg[560:870, 901:] = src[560:870, 901:]
for x, y, r in ((62, 330, 3), (180, 420, 2.4), (330, 250, 2.6), (520, 370, 2.2), (640, 180, 2.8), (760, 300, 2.4), (850, 440, 3), (440, 470, 2.2), (260, 130, 2.4)): cv2.circle(bg, (x, y), int(round(r)), (236, 250, 255), -1, cv2.LINE_AA)
beam = src[0:13, 690:760]; bg[0:13] = np.tile(np.hstack([beam, beam[:, ::-1]]), (1, 7, 1))[:, :W]  # 위쪽 들보
sprig = src[0:100, 0:42]; g = np.zeros((100, 42), np.uint8); cv2.ellipse(g, (12, 34), (30, 64), 0, 0, 360, 255, -1); hsv = cv2.cvtColor(sprig, cv2.COLOR_BGR2HSV); k = ((hsv[..., 0] < 48) & (hsv[..., 1] > 70) & (g > 0)).astype(np.uint8) * 255; k = cv2.morphologyEx(k, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); k = cv2.GaussianBlur(k, (0, 0), .7)[..., None] / 255.  # 모서리의 도토리와 잎
bg[0:100, 0:42] = bg[0:100, 0:42] * (1 - k) + sprig * k; bg[0:100, W - 42:] = bg[0:100, W - 42:] * (1 - k[:, ::-1]) + sprig[:, ::-1] * k[:, ::-1]
# 아래 나무틀 안: 크림색으로 지우기
rowc = np.median(src[:, 552:598], 1).astype(np.float32); rowc[895:] = cv2.GaussianBlur(rowc[895:].reshape(-1, 1, 3), (0, 0), 6).reshape(-1, 3); paper = rowc[:, None] + cv2.GaussianBlur(rng.normal(0, 4, (H, W)).astype(np.float32), (0, 0), .8)[..., None]
def cream(x0, y0, x1, y1, soft=5):
    global bg
    m = np.zeros((H, W), np.float32); m[y0:y1, x0:x1] = 1; m = cv2.GaussianBlur(m, (0, 0), soft / 2)[..., None]; m[:895] = 0; bg = np.clip(bg * (1 - m) + paper * m, 0, 255).astype(np.uint8)
arrowsrc = src.copy()
cream(600, 945, 866, 1088)
# 화살표 지우고 점선 잇기, 고리 위쪽은 아래쪽을 뒤집어 메우기
cream(400, 896, 488, 946, 2)
y, x = np.mgrid[0:H, 0:W]; d = np.hypot(x - CX, y - CY); fy = np.clip((2 * CY - y).astype(int), 0, H - 1); turn = cv2.warpAffine(src, cv2.getRotationMatrix2D((CX, CY), 90, 1), (W, H), flags=cv2.INTER_CUBIC)
zone = ((d < 66) & (np.abs(x - CX) < 27) & (y < CY - 34)).astype(np.float32); zone = cv2.GaussianBlur(zone, (0, 0), 1.2)[..., None] * (d < 66.5)[..., None]; bg = np.clip(bg * (1 - zone) + turn * zone, 0, 255).astype(np.uint8)
# 고리 안의 구슬 자리는 짙은 나무색, 다음 구슬 받침의 글씨·화살표 지우기
def disc(cx, cy, r, col):
    global bg
    dd = np.hypot(x - cx, y - cy); al = np.clip(r - dd + .5, 0, 1)[..., None]; sh = (1 - .16 * np.clip((cy - y) / r, -1, 1))[..., None]; bg = np.clip(bg * (1 - al) + np.array(col[::-1], np.float32) * sh * al, 0, 255).astype(np.uint8)
disc(CX, CY, 44.5, (120, 84, 56))
w = np.zeros((H, W), np.uint8); w[1049:1088, 214:354] = 255; w[(np.hypot(x - 284, y - 1015) < 50) & (y < 1050)] = 255; wa = cv2.GaussianBlur(w, (0, 0), 1.6)[..., None] / 255.; col = np.median(src[1038:1048, 212:246].reshape(-1, 3), 0); grain = np.repeat(cv2.GaussianBlur(rng.normal(0, 11, (H, 1)).astype(np.float32), (0, 0), 1.3), W, 1) + cv2.GaussianBlur(rng.normal(0, 5, (H, W)).astype(np.float32), (0, 0), 1)
bg = np.clip(bg * (1 - wa) + (col + grain[..., None]) * wa, 0, 255).astype(np.uint8); disc(284, 1014, 34, (112, 78, 52))
save(bg, 'bg')

# ---------- 화살표 (고리 가운데를 축으로 도는 그림) ----------
x0, y0, x1, y1 = 396, 874, 492, 962; c = arrowsrc[y0:y1, x0:x1]; poly = np.array([(439.5, 882.5), (481, 912), (453, 918), (460, 953), (442, 957), (436, 923), (406, 921)], np.float32)
K = 8; mm = np.zeros(((y1 - y0) * K, (x1 - x0) * K), np.uint8); cv2.fillPoly(mm, [((poly - (x0, y0)) * K).astype(np.int32)], 255); cv2.polylines(mm, [((poly - (x0, y0)) * K).astype(np.int32)], True, 255, K); mm = cv2.resize(mm, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
cv = np.zeros((280, 280, 4), np.uint8); ox, oy = int(140 - (CX - x0)), int(140 - (CY - y0)); cv[oy:oy + y1 - y0, ox:ox + x1 - x0] = np.dstack([c, mm])
ang = math.degrees(math.atan2(439.5 - CX, CY - 882.5)); cv = cv2.warpAffine(cv, cv2.getRotationMatrix2D((140, 140), ang, 1), (280, 280), flags=cv2.INTER_CUBIC); save(cv, 'arrow')
# ---------- 점수판 (오른쪽 간판의 오른쪽 반을 뒤집어 붙임) ----------
s = src[0:72, 559:657].copy(); m = np.zeros(s.shape[:2], np.uint8); m[12:54, 0:50] = 255; pc = np.median(s[14:18, 5:40].reshape(-1, 3), 0); s = np.where(cv2.GaussianBlur(m, (0, 0), 1)[..., None] > 127, np.clip(pc + rng.normal(0, 1.6, s.shape), 0, 255), s).astype(np.uint8)
al = np.where(s[..., 0].astype(int) > s[..., 2].astype(int) - 12, 0, 255).astype(np.uint8); al[:56] = np.where(np.arange(98) < 92, 255, al[:56]); al = cv2.GaussianBlur(al, (0, 0), .6)
s = np.dstack([s, al]); save(np.hstack([s[:, ::-1], s]), 'sign')
