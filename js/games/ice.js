// ❄️ 빙판 탈출: 방향을 누르면 망글곰이 바위나 벽에 닿을 때까지 끝까지 미끄러짐
// - 9×9 판 한 판, 별 1개. 별을 먹으면 성공 (빨리 끝낸 순)
// - 판은 시드로 만들어 모든 학생이 같음. 만들 때 BFS 로 별까지 최소 이동 수를 확인해 난이도를 맞춤
// - 갇히면 '다시' 버튼으로 처음 자리로
// - LEVELS 에 줄을 더하면 여러 단계로도 쓸 수 있음
import { rng, randInt } from '../rng.js';

const LEVELS = [ // [크기, 별 수, 최소 이동 범위]
  [9, 1, 7, 10],
];
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// 한 번 미끄러지기: 지나간 칸 목록 반환 (첫 칸 제외)
function slide(lv, x, y, dx, dy) {
  const path = [];
  for (;;) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= lv.n || ny >= lv.n || lv.rock[ny * lv.n + nx]) break;
    x = nx; y = ny; path.push([x, y]);
  }
  return path;
}

// 모든 별을 먹는 최소 이동 수 (못 먹으면 -1)
function solve(lv) {
  const full = (1 << lv.stars.length) - 1, starAt = new Map(lv.stars.map(([x, y], i) => [y * lv.n + x, i]));
  const seen = new Set(), q = [[lv.sx, lv.sy, 0, 0]];
  seen.add(`${lv.sx},${lv.sy},0`);
  while (q.length) {
    const [x, y, m, d] = q.shift();
    for (const [dx, dy] of Object.values(DIRS)) {
      const p = slide(lv, x, y, dx, dy); if (!p.length) continue;
      let mm = m; for (const [px, py] of p) { const k = starAt.get(py * lv.n + px); if (k != null) mm |= 1 << k; }
      if (mm === full) return d + 1;
      const [ex, ey] = p[p.length - 1], key = `${ex},${ey},${mm}`;
      if (!seen.has(key)) { seen.add(key); q.push([ex, ey, mm, d + 1]); }
    }
  }
  return -1;
}

export function makeLevels(seed) {
  const r = rng(seed ^ 0x1ce);
  return LEVELS.map(([n, ns, lo, hi], li) => {
    for (let t = 0; ; t++) {
      const rock = new Array(n * n).fill(false);
      const dens = 0.16 + li * 0.012;
      for (let i = 0; i < n * n; i++) rock[i] = r() < dens;
      const free = []; rock.forEach((v, i) => { if (!v) free.push(i); });
      if (free.length < ns + 4) continue;
      const pick = () => free.splice(randInt(r, free.length), 1)[0];
      const s = pick(), stars = Array.from({ length: ns }, () => { const k = pick(); return [k % n, (k / n) | 0]; });
      const lv = { n, rock, sx: s % n, sy: (s / n) | 0, stars };
      // 시작하자마자 한 번에 먹히는 별은 피함
      if (Object.values(DIRS).some(([dx, dy]) => slide(lv, lv.sx, lv.sy, dx, dy).some(([x, y]) => ns === 1 && stars.some((st) => st[0] === x && st[1] === y)))) continue;
      const d = solve(lv);
      if (d >= lo && d <= hi) return { ...lv, best: d };
      if (t > 4000 && d > 0) return { ...lv, best: d }; // 안전장치
    }
  });
}

const STAR = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l5.1 10.6 11.6 1.6-8.4 8.1 2 11.5L20 29.3 9.7 34.8l2-11.5-8.4-8.1 11.6-1.6z" fill="#FFD45C" stroke="#C98A12" stroke-width="2.4" stroke-linejoin="round"/><path d="M14 15l3-.4" stroke="#FFF6CF" stroke-width="2.4" stroke-linecap="round"/></svg>';
const ARROW = { up: '▲', down: '▼', left: '◀', right: '▶' };

export default function create(stage, ctx) {
  const levels = makeLevels(ctx.seed), totalStars = levels.reduce((s, l) => s + l.stars.length, 0);
  stage.classList.add('g-ice');
  stage.innerHTML = `<div class="ic-top"><span class="ic-lv"></span><button class="ic-reset" type="button">↺ 다시</button></div>
    <div class="ic-board"><div class="ic-grid"></div><div class="ic-layer"></div><img class="ic-bear" src="img/pair/b1.webp" alt="" draggable="false"></div>
    <div class="ic-pad">${Object.keys(ARROW).map((d) => `<button type="button" data-d="${d}" aria-label="${d}">${ARROW[d]}</button>`).join('')}</div>
    <div class="ic-msg" hidden></div>`;
  const $ = (s) => stage.querySelector(s);
  const board = $('.ic-board'), grid = $('.ic-grid'), layer = $('.ic-layer'), bear = $('.ic-bear'), lvEl = $('.ic-lv'), msg = $('.ic-msg');

  let li = 0, lv = null, x = 0, y = 0, got = [], moving = false, active = false, eaten = 0, cell = 40, moves = 0;

  function build() {
    lv = levels[li]; x = lv.sx; y = lv.sy; got = lv.stars.map(() => false); moves = 0;
    grid.style.setProperty('--n', lv.n);
    grid.innerHTML = lv.rock.map((v, i) => `<i class="${v ? 'rock' : ''}${(i % lv.n + ((i / lv.n) | 0)) % 2 ? ' alt' : ''}"></i>`).join('');
    layer.innerHTML = lv.stars.map(() => `<span class="ic-star">${STAR}</span>`).join('');
    lvEl.innerHTML = `단계 <b>${li + 1}</b> / ${levels.length}`; lvEl.hidden = levels.length < 2;
    bear.style.transition = 'none'; layout(); bear.offsetWidth; bear.style.transition = '';
    progress();
  }
  function progress() { ctx.setProgress(`⭐ ${eaten + got.filter(Boolean).length} / ${totalStars}`); }
  // 좌우 뒤집기는 같은 transform 안에서 (따로 scale 을 쓰면 위치까지 뒤집혀 벽을 뚫고 지나간 것처럼 보였음)
  function place(el, cx, cy) { el.style.transform = `translate(${cx * cell}px, ${cy * cell}px)${el.classList.contains('flip') ? ' scaleX(-1)' : ''}`; }
  function layout() {
    if (!lv) return;
    const W = stage.clientWidth, H = stage.clientHeight, land = W > H * 1.1;
    const top = $('.ic-top').offsetHeight + 12, pad = land ? 0 : $('.ic-pad').offsetHeight + 12;
    const side = Math.max(160, Math.min(W * (land ? 0.62 : 0.94), H - top - pad - 24));
    cell = Math.floor(side / lv.n);
    stage.style.setProperty('--cell', `${cell}px`);
    board.style.width = board.style.height = `${cell * lv.n + 24}px`; // 안쪽 여백 8×2 + 테두리 4×2
    stage.classList.toggle('land', land);
    lv.stars.forEach((s, i) => place(layer.children[i], s[0], s[1]));
    place(bear, x, y);
  }
  const ro = new ResizeObserver(layout); ro.observe(stage);

  function say(t, ms = 900) { msg.textContent = t; msg.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => (msg.hidden = true), ms); }

  function move(dir) {
    if (!active || moving) return;
    const [dx, dy] = DIRS[dir], path = slide(lv, x, y, dx, dy);
    if (!path.length) { bear.classList.remove('bump'); bear.offsetWidth; bear.classList.add('bump'); ctx.sfx.bad(); return; }
    moving = true; moves++;
    const dur = 70 * path.length + 80;
    bear.style.transitionDuration = `${dur}ms`;
    bear.classList.toggle('flip', dx < 0 ? true : dx > 0 ? false : bear.classList.contains('flip'));
    [x, y] = path[path.length - 1]; place(bear, x, y); ctx.sfx.pour();
    // 지나가는 순서대로 별 먹기
    path.forEach(([px, py], k) => {
      const si = lv.stars.findIndex((s, i) => !got[i] && s[0] === px && s[1] === py);
      if (si < 0) return;
      got[si] = true;
      setTimeout(() => { layer.children[si].classList.add('eat'); ctx.sfx.good(); progress(); }, 70 * (k + 1));
    });
    setTimeout(() => {
      moving = false;
      if (got.every(Boolean)) stageClear();
    }, dur + 20);
  }

  function stageClear() {
    eaten += lv.stars.length; active = false;
    if (li === levels.length - 1) { say('🎉 별을 먹었어요!', 3000); ctx.sfx.win(); ctx.finish({ score: totalStars, cleared: true }); return; }
    say(`⭐ ${li + 1}단계 통과!`); ctx.sfx.bells();
    setTimeout(() => { li++; build(); active = true; }, 900);
  }

  // 입력: 방향 버튼 · 방향키 · 판 위에서 밀기
  $('.ic-pad').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) move(b.dataset.d); });
  $('.ic-reset').addEventListener('click', () => { if (!active || moving) return; ctx.sfx.tap(); build(); });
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

  build();
  window.__ice = { levels, move, get pos() { return [li, x, y]; } };
  return {
    start() { active = true; },
    snapshot: () => ({ score: eaten + (lv ? got.filter(Boolean).length : 0), cleared: false }),
    stop() { active = false; },
    destroy() { ro.disconnect(); window.removeEventListener('keydown', onKey); clearTimeout(say.t); },
  };
}
