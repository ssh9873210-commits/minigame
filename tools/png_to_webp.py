# 게임 그림 PNG → WebP (크기·모양은 그대로, 용량만 줄임). 질감용 grain.png 는 그대로 둠
import glob, os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img')
a = b = 0
for f in sorted(glob.glob(R + '/**/*.png', recursive=True)):
    if f.endswith('grain.png'): continue
    o = f[:-4] + '.webp'
    Image.open(f).convert('RGBA').save(o, 'WEBP', quality=88, alpha_quality=95, method=6)
    a += os.path.getsize(f); b += os.path.getsize(o); os.remove(f)
print(a // 1024, 'KB ->', b // 1024, 'KB')
