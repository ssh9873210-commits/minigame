// ❄️ 빙판 탈출: 방향을 누르면 망글곰이 장애물이나 벽에 닿을 때까지 끝까지 미끄러짐
// - 9×9 얼음판 한 판. 별 2개를 모두 먹고 맨 윗줄의 출구 오두막으로 들어가면 성공 (빨리 끝낸 순)
// - 별을 다 먹기 전에는 출구 문이 닫혀 있어 벽처럼 막힘
// - 판은 시드로 만들어 모든 학생이 같음. 만들 때 BFS 로 최소 이동 수를 확인해 난이도를 맞춤
// - 갇히면 '다시' 버튼으로 처음 자리로 (먹은 별·이동 수도 되돌림)
// - 그림: 선생님이 준 빙판 화면 그림에서 칸(얼음·바위·그루터기·얼음 도토리·울타리·별)을 잘라 씀,
//   망글곰은 4방향 그림(정면·오른쪽·왼쪽·뒷모습)을 이동 방향에 맞춰 바꿔 씀
import { rng, randInt } from '../rng.js';

const N = 9, STARS = 2, MIN_MOVES = 11, MAX_MOVES = 16, DENS = 0.18;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const IMG = (n) => `img/ice/${n}.webp`;
const OBST = ['rock1', 'rock2', 'rock3', 'stump1', 'stump2', 'stump3', 'cube1', 'cube2', 'cube3', 'cube4', 'fence1', 'fence2', 'fence3'];
const TILES = 10;

// 한 번 미끄러지기. 출구는 별을 다 먹었을 때만 들어갈 수 있음 (그 전엔 벽)
function slide(lv, x, y, dx, dy, mask) {
  const path = []; let m = mask, out = false;
  for (;;) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= N || ny >= N || lv.rock[ny * N + nx]) break;
    if (nx === lv.ex && ny === lv.ey) {
      if (m !== lv.full) break;
      x = nx; y = ny; path.push([x, y]); out = true; break;
    }
    x = nx; y = ny; path.push([x, y]);
    const k = lv.starAt.get(y * N + x); if (k != null) m |= 1 << k;
  }
  return { path, mask: m, out };
}

// 출구까지의 최소 이동 수 (못 가면 -1)
function solve(lv) {
  const seen = new Set([`${lv.sx},${lv.sy},0`]), q = [[lv.sx, lv.sy, 0, 0]];
  for (let h = 0; h < q.length; h++) {
    const [x, y, m, d] = q[h];
    for (const [dx, dy] of Object.values(DIRS)) {
      const s = slide(lv, x, y, dx, dy, m); if (!s.path.length) continue;
      if (s.out) return d + 1;
      const [ex, ey] = s.path[s.path.length - 1], key = `${ex},${ey},${s.mask}`;
      if (!seen.has(key)) { seen.add(key); q.push([ex, ey, s.mask, d + 1]); }
    }
  }
  return -1;
}

export function makeLevel(seed) {
  const r = rng(seed ^ 0x1ce);
  let fallback = null;
  for (let t = 0; t < 20000; t++) {
    const rock = Array.from({ length: N * N }, () => r() < DENS);
    const ex = randInt(r, N), ey = 0; rock[ex] = false;
    if (ex > 0) rock[ex - 1] = rock[ex - 1] && r() < 0.5;
    const free = []; rock.forEach((v, i) => { if (!v && i !== ex) free.push(i); });
    const pick = () => free.splice(randInt(r, free.length), 1)[0];
    const s = pick(), stars = Array.from({ length: STARS }, () => { const k = pick(); return [k % N, (k / N) | 0]; });
    if (s < N * 4) continue; // 시작은 아래쪽 절반에서
    const lv = { rock, ex, ey, sx: s % N, sy: (s / N) | 0, stars, full: (1 << STARS) - 1, starAt: new Map(stars.map(([x, y], i) => [y * N + x, i])) };
    const d = solve(lv);
    if (d >= MIN_MOVES && d <= MAX_MOVES) return { ...lv, best: d };
    if (d > 0 && (!fallback || d > fallback.best)) fallback = { ...lv, best: d };
  }
  return fallback;
}

// 출구 오두막 (눈 덮인 지붕 · 나무 문). 문이 열리면 안쪽이 따뜻하게 빛남
const HUT = `<svg viewBox="0 0 100 120" aria-hidden="true">
  <defs><radialGradient id="icGlow" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#FFF4C8"/><stop offset="1" stop-color="#F6C25A"/></radialGradient></defs>
  <rect x="16" y="46" width="68" height="70" rx="3" fill="#C08A55" stroke="#5B3A22" stroke-width="3"/>
  <path d="M22 50h56M22 60h56" stroke="#9A6A3E" stroke-width="2" opacity=".6"/>
  <rect class="hole" x="30" y="58" width="40" height="58" rx="18" ry="18" fill="#4A3020"/>
  <rect class="glow" x="30" y="58" width="40" height="58" rx="18" ry="18" fill="url(#icGlow)"/>
  <g class="door"><rect x="30" y="58" width="40" height="58" rx="18" ry="18" fill="#B57A45" stroke="#5B3A22" stroke-width="3"/>
    <path d="M43 62v52M57 62v52" stroke="#8A5730" stroke-width="2.5"/><circle cx="62" cy="90" r="2.6" fill="#F3C350"/></g>
  <path d="M4 52 L50 12 L96 52" fill="#A06C3E" stroke="#5B3A22" stroke-width="4" stroke-linejoin="round"/>
  <path d="M2 50 Q8 40 18 42 L50 12 L82 42 Q94 40 98 50 Q92 56 84 50 Q78 58 68 50 Q58 58 48 50 Q38 58 30 50 Q20 58 14 50 Q6 57 2 50Z" fill="#fff" stroke="#BFD6E6" stroke-width="2"/>
  <path d="M50 8 L40 20 Q50 14 60 20Z" fill="#fff"/>
</svg>`;
const LOCK = '<span class="ic-lock">⭐ <b>0</b>/2</span>';

export default function create(stage, ctx) {
  const lv = makeLevel(ctx.seed);
  const r = rng(ctx.seed ^ 0x51ab); // 칸 그림 고르기 (모두 같게)
  stage.classList.add('g-ice');
  const tiles = Array.from({ length: N * N }, (_, i) => (lv.rock[i] ? `<i class="ob" style="background-image:url(${IMG(OBST[randInt(r, OBST.length)])})"></i>` : `<i style="background-image:url(${IMG('tile' + (1 + randInt(r, TILES)))})"></i>`)).join('');
  stage.innerHTML = `<div class="ic-top"><span class="ic-moves">이동 <b>0</b></span><button class="ic-reset" type="button">↺ 다시</button></div>
    <div class="ic-board"><div class="ic-grid">${tiles}</div>
      <div class="ic-layer">${lv.stars.map(() => `<span class="ic-star"><img src="${IMG('star')}" alt="" draggable="false"></span>`).join('')}
        <span class="ic-exit">${HUT}${LOCK}</span>
        <img class="ic-bear" src="${IMG('bear_down')}" alt="" draggable="false"></div>
      <i class="ic-snow s1"></i><i class="ic-snow s2"></i></div>
    <div class="ic-pad">${['up', 'left', 'down', 'right'].map((d) => `<button type="button" data-d="${d}" aria-label="${d}">${{ up: '▲', down: '▼', left: '◀', right: '▶' }[d]}</button>`).join('')}</div>
    <div class="ic-msg" hidden></div>`;
  const $ = (s) => stage.querySelector(s);
  const board = $('.ic-board'), layer = $('.ic-layer'), bear = $('.ic-bear'), exitEl = $('.ic-exit'), msg = $('.ic-msg'), movesEl = $('.ic-moves b');
  const starEls = [...layer.querySelectorAll('.ic-star')];
  // 망글곰 4방향 그림 미리 불러오기
  ['up', 'left', 'right'].forEach((d) => { new Image().src = IMG('bear_' + d); });

  let x, y, mask, moves, moving = false, active = false, done = false, cell = 48;
  const count = (m) => (m & 1) + ((m >> 1) & 1);

  function reset() {
    x = lv.sx; y = lv.sy; mask = 0; moves = 0;
    starEls.forEach((el) => el.classList.remove('eat'));
    face('down'); bear.style.transition = 'none'; place(bear, x, y); bear.offsetWidth; bear.style.transition = '';
    update();
  }
  function update() {
    movesEl.textContent = moves;
    const n = count(mask);
    exitEl.classList.toggle('open', mask === lv.full);
    exitEl.querySelector('.ic-lock b').textContent = n;
    ctx.setProgress(mask === lv.full ? '🚪 출구로!' : `⭐ ${n} / ${STARS}`);
  }
  function face(d) { bear.src = IMG('bear_' + d); }
  function place(el, cx, cy) { el.style.transform = `translate(${cx * cell}px, ${cy * cell}px)`; }
  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight, land = W > H * 1.1;
    stage.classList.toggle('land', land);
    const top = $('.ic-top').offsetHeight + 14, pad = land ? 0 : $('.ic-pad').offsetHeight + 14;
    const side = Math.max(180, Math.min(W * (land ? 0.6 : 0.94) - 36, H - top - pad - 90));
    cell = Math.floor(side / N);
    stage.style.setProperty('--cell', `${cell}px`);
    lv.stars.forEach((s, i) => place(starEls[i], s[0], s[1]));
    place(exitEl, lv.ex, lv.ey);
    place(bear, x, y);
  }
  const ro = new ResizeObserver(layout); ro.observe(stage);

  function say(t, ms = 1000) { msg.textContent = t; msg.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => (msg.hidden = true), ms); }

  function move(dir) {
    if (!active || moving || done) return;
    const [dx, dy] = DIRS[dir];
    face(dir);
    const s = slide(lv, x, y, dx, dy, mask);
    if (!s.path.length) {
      bear.classList.remove('bump'); bear.offsetWidth; bear.classList.add('bump');
      // 별이 모자란데 출구로 가려 하면 알려 줌
      if (x + dx === lv.ex && y + dy === lv.ey) say(`별 ${STARS}개를 먼저 모아요!`);
      ctx.sfx.bad(); return;
    }
    moving = true; moves++;
    const dur = 75 * s.path.length + 90;
    bear.style.transitionDuration = `${dur}ms`;
    [x, y] = s.path[s.path.length - 1]; place(bear, x, y); ctx.sfx.pour();
    s.path.forEach(([px, py], k) => {
      const si = lv.starAt.get(py * N + px);
      if (si == null || mask & (1 << si)) return;
      setTimeout(() => { starEls[si].classList.add('eat'); ctx.sfx.good(); }, 75 * (k + 1));
    });
    const opened = mask !== lv.full && s.mask === lv.full; mask = s.mask;
    setTimeout(() => {
      moving = false; update();
      if (s.out) { done = true; active = false; bear.classList.add('in'); say('🎉 탈출 성공!', 3000); ctx.sfx.win(); ctx.finish({ score: STARS + 1, cleared: true }); }
      else if (opened) { say('🚪 출구가 열렸어요!'); ctx.sfx.bells(); }
    }, dur + 20);
    movesEl.textContent = moves;
  }

  // 입력: 방향 버튼 · 방향키 · 판 위에서 밀기
  $('.ic-pad').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) move(b.dataset.d); });
  $('.ic-reset').addEventListener('click', () => { if (!active || moving) return; ctx.sfx.tap(); reset(); });
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
  const onKey = (e) => { const d = KEYS[e.key]; if (d) { e.preventDefault(); move(d); } };
  window.addEventListener('keydown', onKey);
  let sw = null;
  board.addEventListener('pointerdown', (e) => { sw = [e.clientX, e.clientY]; });
  board.addEventListener('pointerup', (e) => {
    if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; sw = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });

  reset(); layout();
  window.__ice = { lv, move, get pos() { return [x, y, mask, moves]; } };
  return {
    start() { active = true; },
    snapshot: () => ({ score: count(mask), cleared: false }),
    stop() { active = false; },
    destroy() { ro.disconnect(); window.removeEventListener('keydown', onKey); clearTimeout(say.t); },
  };
}
