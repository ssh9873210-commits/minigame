// '망글 모험가 곰' 캐릭터 (사용자가 준 컨셉 아트 그림을 그대로 사용). (x,y) = 발 아래 중앙
const SRC = {
  main: 'bear.png',      // 정면 (검·도토리 가방)
  yay: 'bear_yay.png',   // 승리 (별 지팡이)
  run: 'bear_run.png',   // 달리기 옆모습 (오른쪽을 봄)
  guard: 'bear_guard.png', // 방어·아야 (방패)
  sprout: 'sprout.png',  // 머리 위 새싹 (달리기·방어 그림엔 없어서 따로 얹음)
  // 계단 오르기 전용 (사용자 제공 그림): 서 있기·점프 좌우, 떨어지기
  st_r: 'stair_r.png', st_l: 'stair_l.png', jp_r: 'stair_jr.png', jp_l: 'stair_jl.png', fall: 'stair_fall.png',
  // 점프 스프라이트 시트 (오른쪽 방향): 1 준비 · 2 도약 · 3 최고점 · 4 내려옴 · 5 착지
  j1: 'jump1.png', j2: 'jump2.png', j3: 'jump3.png', j4: 'jump4.png', j5: 'jump5.png',
};
const JUMP_AX = { j1: 166.7, j2: 151.3, j3: 149.1, j4: 168.4, j5: 155.9 }, JUMP_K = 259 / 195; // 시트 그림은 조금 작게 그려져 있어 머리 크기를 맞춤
// 계단 그림 기준점: 머리 가운데 x (그림 픽셀). 모두 같은 배율로 그려서 크기가 튀지 않게 함
const ST_AX = { st_r: 189.5, st_l: 136.1, jp_r: 179.2, jp_l: 142.5, fall: 152.1 }, ST_H = 405;
const IMG = {};
for (const k in SRC) { SRC[k] = new URL('../img/' + SRC[k], import.meta.url).href; const im = new Image(); im.src = SRC[k]; IMG[k] = im; }
const ok = (im) => im && im.complete && im.naturalWidth > 0;

// 그림별 머리 위치 (그림 픽셀 좌표): cx 가운데, top 정수리, rim 철모 테두리 높이, rx 머리 반폭, tilt 기울기
const HEAD = {
  run: { cx: 106, top: 12, rim: 33, rx: 62, tilt: 0 },
  guard: { cx: 98, top: 8, rim: 31, rx: 62, tilt: 0.12 },
};

function drawSprout(ctx, hd, w = 38, sink = 2) {
  const sp = IMG.sprout; if (!ok(sp)) return;
  const h = w * sp.naturalHeight / sp.naturalWidth;
  ctx.drawImage(sp, hd.cx - w * 0.4, hd.top - h + sink, w, h);
}

// 철모 (포화 속으로): 국방색 둥근 철모 + 얼룩무늬 + 나뭇잎 위장
function drawHelmet(ctx, hd, askew = 0) {
  const { cx, rim, rx } = hd, ry = rx * 0.78;
  ctx.save(); ctx.translate(cx, rim); ctx.rotate(hd.tilt + askew);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = '#4a3320'; ctx.lineWidth = 3.2;
  // 돔
  ctx.fillStyle = '#7f9150';
  ctx.beginPath(); ctx.moveTo(-rx * 0.96, 0); ctx.bezierCurveTo(-rx * 0.96, -ry * 1.25, rx * 0.96, -ry * 1.25, rx * 0.96, 0); ctx.closePath(); ctx.fill();
  // 얼룩무늬
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#62733a';
  for (const [x, y, a, b] of [[-0.5, -0.45, 0.2, 0.13], [0.15, -0.72, 0.24, 0.12], [0.55, -0.32, 0.17, 0.12], [-0.1, -0.25, 0.14, 0.09]]) { ctx.beginPath(); ctx.ellipse(x * rx, y * ry, a * rx, b * ry * 1.3, 0.4, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(-rx * 0.42, -ry * 0.68, rx * 0.2, ry * 0.12, -0.5, 0, 7); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-rx * 0.96, 0); ctx.bezierCurveTo(-rx * 0.96, -ry * 1.25, rx * 0.96, -ry * 1.25, rx * 0.96, 0); ctx.stroke();
  // 챙
  ctx.fillStyle = '#6a7c40';
  ctx.beginPath(); ctx.roundRect(-rx * 1.08, -ry * 0.06, rx * 2.16, ry * 0.26, ry * 0.13); ctx.fill(); ctx.stroke();
  // 위장 나뭇잎 (곰 스카프와 같은 잎)
  for (const [x, a] of [[-0.55, -0.9], [0.62, 0.7]]) {
    ctx.save(); ctx.translate(x * rx, -ry * 0.62); ctx.rotate(a);
    ctx.fillStyle = '#8cc063'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(rx * 0.14, -rx * 0.14, 0, -rx * 0.32); ctx.quadraticCurveTo(-rx * 0.14, -rx * 0.14, 0, 0); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * pose: { face: 1|-1 (1=오른쪽), squash: 1(정상) <1 납작 >1 늘어남, rot: 몸 회전(rad), mood: 'happy'|'oops'|'yay',
 *         look: 'front'(기본) | 'run'(계단 오르기) | 'army'(포화 속으로, 철모) }
 * 그림은 그대로 두고, 늘이기·기울이기·좌우 뒤집기로만 움직임을 줌
 */
export function drawBear(ctx, x, y, size, pose = {}) {
  const { face = 1, squash = 1, rot = 0, mood = 'happy', look = 'front' } = pose;
  if (look === 'stairs') return drawStairs(ctx, x, y, size, pose);
  let key = look === 'front' ? 'main' : 'run';
  if (mood === 'yay') key = 'yay';
  else if (mood === 'oops' && look !== 'front') key = 'guard';
  let im = IMG[key]; if (!ok(im)) { key = 'main'; im = IMG.main; }
  if (!ok(im)) return;
  const h = size * 1.2, k = h / im.naturalHeight, w = im.naturalWidth * k;
  const sx = 1 / Math.sqrt(squash);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sx * (face < 0 ? -1 : 1), squash);
  ctx.translate(-w / 2, -h); ctx.scale(k, k);
  const hd = HEAD[key];
  if (hd && look !== 'army') drawSprout(ctx, hd);           // 새싹은 머리 뒤에서 솟아나게
  ctx.drawImage(im, 0, 0);
  if (hd && look === 'army') { drawSprout(ctx, { ...hd, top: hd.rim - hd.rx * 0.7 }, 36, 7); drawHelmet(ctx, hd, key === 'guard' ? 0.22 : 0); }
  ctx.restore();
}

/** 계단 오르기: state 'stand' | 'j1'~'j5'(점프 시트) | 'fall', face 1=오른쪽 -1=왼쪽. 그림을 고르기만 하고 거의 그대로 그림 */
function drawStairs(ctx, x, y, size, { face = 1, squash = 1, rot = 0, state = 'stand' }) {
  const side = face < 0 ? 'l' : 'r';
  const sheet = /^j[1-5]$/.test(state);
  let key = sheet ? state : state === 'fall' ? 'fall' : (state === 'jump' ? 'jp_' : 'st_') + side;
  let im = IMG[key]; if (!ok(im)) return;
  const k = size * 1.2 / ST_H * (sheet ? JUMP_K : 1), flip = (sheet || key === 'fall') && face < 0;
  const ax = sheet ? JUMP_AX[key] : ST_AX[key];
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale((flip ? -1 : 1) / Math.sqrt(squash), squash);
  ctx.drawImage(im, -ax * k, -im.naturalHeight * k, im.naturalWidth * k, im.naturalHeight * k);
  ctx.restore();
}

export function bearDataURL(size = 220, pose = {}) {
  return pose.mood === 'yay' ? SRC.yay : SRC.main;
}
