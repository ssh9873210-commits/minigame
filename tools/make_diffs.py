"""틀린그림/달라진그림 이미지 생성 스크립트.
python3 tools/make_diffs.py <원본1> <원본2>  ->  assets/ 에 이미지와 정답 좌표(js) 생성"""
import sys, json, colorsys
import numpy as np
from PIL import Image

def hue_op(arr, box, src, dst, min_s=0.25, min_v=0.2):
    x0, y0, x1, y1 = box
    reg = arr[y0:y1, x0:x1].astype(np.float32) / 255
    r, g, b = reg[..., 0], reg[..., 1], reg[..., 2]
    mx, mn = reg.max(-1), reg.min(-1)
    d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = np.where(mx > 0, (mx - mn) / (mx + 1e-6), 0)
    v = mx
    lo, hi = src
    inr = (h >= lo) & (h <= hi) if lo <= hi else ((h >= lo) | (h <= hi))
    m = inr & (s >= min_s) & (v >= min_v)
    if dst == 'gray':
        nh, ns = h, s * 0.08
    else:
        nh, ns = np.full_like(h, dst[0]), np.clip(s * dst[1], 0, 1)
    nv = np.clip(v * (dst[2] if dst != 'gray' else 1.05), 0, 1)
    # hsv -> rgb
    hh = (nh / 60) % 6
    c = nv * ns
    xx = c * (1 - abs(hh % 2 - 1))
    z = np.zeros_like(c)
    idx = hh.astype(int)
    rr = np.select([idx == 0, idx == 1, idx == 2, idx == 3, idx == 4, idx == 5], [c, xx, z, z, xx, c])
    gg = np.select([idx == 0, idx == 1, idx == 2, idx == 3, idx == 4, idx == 5], [xx, c, c, xx, z, z])
    bb = np.select([idx == 0, idx == 1, idx == 2, idx == 3, idx == 4, idx == 5], [z, z, xx, c, c, xx])
    mm = nv - c
    out = np.stack([rr + mm, gg + mm, bb + mm], -1)
    reg[m] = out[m]
    arr[y0:y1, x0:x1] = (reg * 255).clip(0, 255).astype(np.uint8)

def flip_op(arr, box):
    x0, y0, x1, y1 = box
    arr[y0:y1, x0:x1] = arr[y0:y1, x0:x1][:, ::-1].copy()

def clone_op(arr, box, src):
    # src(좌상단)에서 같은 크기를 복사해 box 자리에 부드럽게 덮기 (물체 지우기/추가)
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    patch = arr[src[1]:src[1] + h, src[0]:src[0] + w].astype(np.float32)
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    a = np.clip((1.0 - d) / 0.35, 0, 1)[..., None]
    reg = arr[y0:y1, x0:x1].astype(np.float32)
    arr[y0:y1, x0:x1] = (reg * (1 - a) + patch * a).astype(np.uint8)

def build(src, out_name, ops):
    im = Image.open(src).convert('RGB')
    W, H = im.size
    arr = np.array(im)
    zones = []
    for op in ops:
        box = op['box']
        if op['type'] == 'hue':
            for b in op.get('parts', [box]):
                hue_op(arr, b, op['src'], op['dst'], op.get('min_s', 0.25), op.get('min_v', 0.2))
        elif op['type'] == 'flip':
            flip_op(arr, box)
        elif op['type'] == 'clone':
            clone_op(arr, box, op['src'])
        x0, y0, x1, y1 = box
        zones.append({'name': op['name'], 'x': round((x0 + x1) / 2 / W, 4), 'y': round((y0 + y1) / 2 / H, 4),
                      'rx': round(max((x1 - x0) / 2 / W + 0.008, 0.022), 4), 'ry': round(max((y1 - y0) / 2 / H + 0.012, 0.039), 4)})
    im.save(f'assets/{out_name}_a.webp', quality=88)
    Image.fromarray(arr).save(f'assets/{out_name}_b.webp', quality=88)
    return {'w': W, 'h': H, 'a': f'assets/{out_name}_a.webp', 'b': f'assets/{out_name}_b.webp', 'zones': zones}

RED = (330, 20)
# 난이도 '어려움': 작은 물건 위주의 미묘한 변화
OPS1 = [
    dict(name='창밖 눈송이 하나 사라짐', type='clone', box=(285, 219, 329, 263), src=(240, 300)),
    dict(name='노란 장식볼 → 주황', type='hue', box=(420, 245, 482, 308), src=(35, 65), dst=(24, 1.1, 1.0)),
    dict(name='바닥 노란 장식볼 → 은색', type='hue', box=(35, 968, 112, 1045), src=(30, 65), dst='gray', min_s=0.4),
    dict(name='선물상자 금색 리본 → 은색', type='hue', box=(528, 862, 606, 925), src=(30, 65), dst='gray', min_s=0.3),
    dict(name='전구 줄 초록 전구 → 빨강', type='hue', box=(862, 95, 918, 150), src=(70, 170), dst=(2, 1.0, 1.05)),
    dict(name='지붕 초록 스프링클 → 분홍', type='hue', box=(1450, 254, 1490, 292), src=(70, 170), dst=(345, 0.7, 1.15)),
    dict(name='작은 친구 나비넥타이 → 파랑', type='hue', box=(1190, 398, 1232, 430), src=(330, 20), dst=(215, 0.9, 1.0)),
    dict(name='곰 옷의 트리 무늬 → 노랑', type='hue', box=(1490, 915, 1532, 965), src=(80, 170), dst=(50, 1.1, 1.15)),
    dict(name='주황 젤리 → 초록', type='hue', box=(1165, 515, 1212, 560), src=(0, 30), dst=(110, 0.8, 0.85)),
    dict(name='지붕 분홍 스프링클 → 하늘색', type='hue', box=(1361, 291, 1409, 319), src=(320, 20), dst=(195, 1.2, 1.0), min_s=0.12),
]
OPS2 = [
    dict(name='우산 색', type='hue', box=(245, 662, 372, 828), src=(190, 260), dst=(300, 1.0, 1.0)),
    dict(name='분홍 친구 색', type='hue', box=(593, 712, 707, 808), src=(320, 20), dst=(150, 1.0, 1.0), min_s=0.15),
    dict(name='전봇대 노란 줄무늬', type='hue', box=(52, 532, 92, 682), src=(30, 75), dst=(0, 1.0, 1.0)),
    dict(name='풀잎 색', type='hue', box=(722, 618, 812, 782), src=(70, 170), dst=(30, 1.2, 1.1), min_s=0.2),
    dict(name='재봉틀 색', type='hue', box=(1030, 300, 1405, 615), src=(0, 30), dst=(140, 0.8, 0.8)),
    dict(name='곰 고깔모자 색', type='hue', box=(1645, 100, 1820, 262), src=(190, 240), dst=(350, 1.0, 1.0), min_s=0.15),
    dict(name='별 조각 분홍', type='hue', box=(1450, 610, 1732, 836), src=(320, 15), dst=(200, 1.0, 1.0), min_s=0.15),
    dict(name='흰 친구 모자', type='hue', box=(1408, 398, 1480, 522), src=(320, 15), dst=(50, 1.0, 1.0), min_s=0.15),
    dict(name='트리 천 조각 색', type='hue', box=(1150, 160, 1478, 365), src=(150, 200), dst=(340, 0.9, 1.15), min_s=0.2),
    dict(name='분홍 셔츠 천', type='hue', box=(955, 0, 1245, 185), src=(320, 20), dst=(55, 2.5, 1.0), min_s=0.1),
]

if __name__ == '__main__':
    d1 = build(sys.argv[1], 'spot', OPS1)
    d2 = build(sys.argv[2], 'memory', OPS2)
    with open('js/puzzles.js', 'w') as f:
        f.write('// tools/make_diffs.py 로 생성됨\n')
        f.write('export const SPOT = ' + json.dumps(d1, ensure_ascii=False, indent=1) + ';\n')
        f.write('export const MEMORY = ' + json.dumps(d2, ensure_ascii=False, indent=1) + ';\n')
