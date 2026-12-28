// '망글 모험가 곰' 캐릭터 (사용자가 준 컨셉 아트 그림을 그대로 사용). (x,y) = 발 아래 중앙
const SRC = {
  main: 'bear.webp',      // 정면 (검·도토리 가방)
  yay: 'bear_yay.webp',   // 승리 (별 지팡이)
  sol: 'soldier.webp', sol_down: 'soldier_down.webp', // 포화 속으로: 군인 곰 (서 있기 · 맞고 쓰러짐)
  // 계단 오르기 전용 (사용자 제공 그림): 서 있기·점프 좌우, 떨어지기
  st_r: 'stair_r.webp', st_l: 'stair_l.webp', jp_r: 'stair_jr.webp', jp_l: 'stair_jl.webp', fall: 'stair_fall.webp',
  // 점프 스프라이트 시트 (오른쪽 방향): 1 준비 · 2 도약 · 3 최고점 · 4 내려옴 · 5 착지
  j1: 'jump1.webp', j2: 'jump2.webp', j3: 'jump3.webp', j4: 'jump4.webp', j5: 'jump5.webp',
};
const JUMP_AX = { j1: 166.7, j2: 151.3, j3: 149.1, j4: 168.4, j5: 155.9 }, JUMP_K = 259 / 195; // 시트 그림은 조금 작게 그려져 있어 머리 크기를 맞춤
// 계단 그림 기준점: 머리 가운데 x (그림 픽셀). 모두 같은 배율로 그려서 크기가 튀지 않게 함
const ST_AX = { st_r: 189.5, st_l: 136.1, jp_r: 179.2, jp_l: 142.5, fall: 152.1 }, ST_H = 405;
const IMG = {};
// 그림은 처음 쓸 때 받음 (입장 화면에서 안 쓰는 게임 그림까지 받지 않게)
for (const k in SRC) { SRC[k] = new URL('../img/' + SRC[k], import.meta.url).href; let im = null; Object.defineProperty(IMG, k, { get() { if (!im) { im = new Image(); im.src = SRC[k]; } return im; } }); }
/** 게임에서 쓸 그림 미리 받기 */
export function loadBears(re) { for (const k in SRC) if (re.test(k)) IMG[k]; }
const ok = (im) => im && im.complete && im.naturalWidth > 0;

/**
 * pose: { face: 1|-1 (1=오른쪽), squash, rot, mood: 'happy'|'oops'|'yay', look: 'front'(기본) | 'stairs'(계단 오르기) | 'army'(포화 속으로) }
 * 그림은 그대로 두고, 고르기·늘이기·기울이기·좌우 뒤집기로만 움직임을 줌
 */
export function drawBear(ctx, x, y, size, pose = {}) {
  const { face = 1, squash = 1, rot = 0, mood = 'happy', look = 'front' } = pose;
  if (look === 'stairs') return drawStairs(ctx, x, y, size, pose);
  if (look === 'army') return drawSoldier(ctx, x, y, size, pose);
  const im = mood === 'yay' && ok(IMG.yay) ? IMG.yay : IMG.main;
  if (!ok(im)) return;
  const h = size * 1.2, k = h / im.naturalHeight, w = im.naturalWidth * k;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale((face < 0 ? -1 : 1) / Math.sqrt(squash), squash);
  ctx.drawImage(im, -w / 2, -h, w, h);
  ctx.restore();
}

/** 포화 속으로: 군인 곰. 평소 서 있기, 맞으면 쓰러진 그림. 원본 그림은 왼쪽을 봄 → 오른쪽이면 뒤집음 */
const SOL_AX = { sol: 178, sol_down: 190 };
function drawSoldier(ctx, x, y, size, { face = 1, squash = 1, rot = 0, mood = 'happy' }) {
  const key = mood === 'oops' ? 'sol_down' : 'sol', im = IMG[key]; if (!ok(im)) return;
  const k = size * 1.2 / 548; // 서 있는 그림 높이를 기준으로 두 그림을 같은 배율로
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale((face > 0 ? -1 : 1) / Math.sqrt(squash), squash);
  ctx.drawImage(im, -SOL_AX[key] * k, -im.naturalHeight * k, im.naturalWidth * k, im.naturalHeight * k);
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
