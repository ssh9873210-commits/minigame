// '망글 모험가 곰' 캐릭터 (사용자가 준 컨셉 아트 그림을 그대로 사용). (x,y) = 발 아래 중앙
const SRC = {
  main: new URL('../img/bear.png', import.meta.url).href,
  yay: new URL('../img/bear_yay.png', import.meta.url).href,
};
const IMG = {};
for (const k in SRC) { const im = new Image(); im.src = SRC[k]; IMG[k] = im; }
const ok = (im) => im.complete && im.naturalWidth > 0;

/**
 * pose: { face: 1|-1, squash: 1(정상) <1 납작 >1 늘어남, leg: -1~1 (걸음), arm: -1~1 (<0 점프),
 *         rot: 몸 회전(rad), mood: 'happy'|'oops'|'yay' }
 * 그림은 그대로 두고, 늘이기·기울이기·좌우 뒤집기로만 움직임을 줌
 */
export function drawBear(ctx, x, y, size, pose = {}) {
  const { face = 1, squash = 1, leg = 0, arm = 0, rot = 0, mood = 'happy' } = pose;
  const im = mood === 'yay' && ok(IMG.yay) ? IMG.yay : IMG.main;
  if (!ok(im)) return;
  const h = size * 1.2, w = h * im.naturalWidth / im.naturalHeight;
  const sy = squash * (1 + Math.max(0, -arm) * 0.05), sx = 1 / Math.sqrt(sy);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot + leg * 0.07); // 걸을 때 살짝 뒤뚱
  ctx.scale(sx * (face < 0 ? -1 : 1), sy);
  ctx.drawImage(im, -w / 2, -h, w, h);
  ctx.restore();
}

export function bearDataURL(size = 220, pose = {}) {
  return pose.mood === 'yay' ? SRC.yay : SRC.main;
}
