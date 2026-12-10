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

def build(src, out_name, ops):
    im = Image.open(src).convert('RGB')
    W, H = im.size
    arr = np.array(im)
    zones = []
    for op in ops:
        box = op['box']
        if op['type'] == 'hue':
            hue_op(arr, box, op['src'], op['dst'], op.get('min_s', 0.25), op.get('min_v', 0.2))
        elif op['type'] == 'flip':
            flip_op(arr, box)
        x0, y0, x1, y1 = box
        zones.append({'name': op['name'], 'x': round((x0 + x1) / 2 / W, 4), 'y': round((y0 + y1) / 2 / H, 4),
                      'rx': round((x1 - x0) / 2 / W + 0.012, 4), 'ry': round((y1 - y0) / 2 / H + 0.02, 4)})
    im.save(f'assets/{out_name}_a.webp', quality=88)
    Image.fromarray(arr).save(f'assets/{out_name}_b.webp', quality=88)
    return {'w': W, 'h': H, 'a': f'assets/{out_name}_a.webp', 'b': f'assets/{out_name}_b.webp', 'zones': zones}

RED = (330, 20)
OPS1 = [
    dict(name='트리 맨 위 빨간 장식볼', type='hue', box=(470, 148, 548, 222), src=RED, dst=(215, 0.9, 1.0)),
    dict(name='전구 줄 노란 전구', type='hue', box=(92, 98, 150, 152), src=(30, 70), dst=(320, 0.8, 1.0)),
    dict(name='지팡이 사탕 방향', type='flip', box=(336, 414, 388, 490)),
    dict(name='양말 장식 색', type='hue', box=(698, 642, 768, 738), src=RED, dst=(210, 0.9, 1.0)),
    dict(name='꼭대기 별 색', type='hue', box=(452, 22, 558, 112), src=(30, 62), dst='gray', min_s=0.5),
    dict(name='막대사탕 줄무늬', type='hue', box=(1058, 118, 1332, 305), src=RED, dst=(130, 0.8, 0.85)),
    dict(name='곰 옷 색', type='hue', box=(1405, 885, 1640, 965), src=RED, dst=(210, 0.9, 1.0)),
    dict(name='곰 고깔모자 색', type='hue', box=(1500, 632, 1582, 762), src=(80, 200), dst=(280, 1.0, 1.0)),
    dict(name='작은 친구 산타모자', type='hue', box=(1112, 322, 1170, 372), src=RED, dst=(130, 0.8, 0.85)),
    dict(name='오른쪽 쿠키 트리 공', type='hue', box=(1915, 620, 1965, 665), src=(320, 15), dst=(50, 1.0, 1.0)),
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
