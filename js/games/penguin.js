// 🐧 펭귄 얼음판: 이웃한 얼음 칸으로 한 칸씩. 떠난 칸은 가라앉음. 갇히기 전에 물고기를 많이 모으기
// - 제한 시간 동안 같은 판을 몇 번이고 다시 할 수 있고, 가장 많이 모은 기록이 점수 (같으면 그 기록을 먼저 낸 사람이 앞섬)
// - 막다른 구석일수록 물고기가 많아서, 욕심내면 갇힘. 판은 모두 같고 학생마다 뒤집어 보여 줌(4가지)
import { rng, shuffle } from '../rng.js';

export const ROWS = 11, COLS = 17, HOLES = 55, PAIRS = 10; // 육각 칸: 짝수 줄 17칸, 홀수 줄 16칸(반 칸 밀림) · 빈 바다 칸 수, 그중 두 칸짜리 수
const id = (r, c) => r * COLS + c, wide = (r) => COLS - (r % 2);
const inside = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < wide(r);
export function around(i) {
  const r = i / COLS | 0, c = i % COLS, o = r % 2; // 홀수 줄은 오른쪽으로 반 칸
  return [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]].filter(([a, b]) => inside(a, b)).map(([a, b]) => id(a, b));
}
/** 같은 시드 → 같은 판. fish[칸] = 물고기 수(1~3), 빈 바다 -1, 출발 칸 0 */
export function makeIce(seed) {
  const r = rng(seed), all = []; for (let a = 0; a < ROWS; a++) for (let b = 0; b < wide(a); b++) all.push(id(a, b));
  for (;;) {
    const fish = Array(ROWS * COLS).fill(-1); all.forEach((i) => { fish[i] = 1; });
    // 빈 바다: 한 칸씩 띄엄띄엄, 가끔 두 칸짜리. 세 칸 이상 붙지 않게
    let left = HOLES, pairs = PAIRS;
    for (const i of shuffle(r, [...all])) {
      if (!left) break; const near = around(i).filter((j) => fish[j] < 0);
      if (!near.length) { fish[i] = -1; left--; }
      else if (near.length === 1 && pairs && r() < 0.25 && !around(near[0]).some((j) => fish[j] < 0)) { fish[i] = -1; left--; pairs--; }
    }
    if (left) continue;
    const live = all.filter((i) => fish[i] > 0), deg = (i) => around(i).filter((j) => fish[j] >= 0).length;
    const off = (i) => Math.abs((i / COLS | 0) - 5) + Math.abs(i % COLS - 8);
    const seen = new Set([live[0]]), q = [live[0]]; for (const i of q) for (const j of around(i)) if (fish[j] >= 0 && !seen.has(j)) { seen.add(j); q.push(j); }
    if (seen.size !== live.length) continue; // 모두 이어진 판만
    const start = live.filter((i) => deg(i) >= 3).sort((a, b) => off(a) - off(b))[0]; if (start == null) continue;
    // 길이 적은 구석일수록 물고기가 많게
    const rank = live.filter((i) => i !== start).map((i) => [deg(i) + r() * 3.4, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    rank.forEach((i, k) => { fish[i] = k < 32 ? 3 : k < 74 ? 2 : 1; }); fish[start] = 0;
    return { fish, start, total: fish.reduce((a, b) => a + Math.max(0, b), 0) };
  }
}

const LINE = '#4A3222';
const FISH = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-9 0c3-6 12-7 17 0-5 7-14 6-17 0l-6 5V-5z" fill="${c}" stroke="${LINE}" stroke-width="2" stroke-linejoin="round"/><circle cx="3.5" cy="-1.4" r="1.3" fill="${LINE}"/></g>`;
const PENGUIN = `<ellipse cx="0" cy="27" rx="17" ry="4" fill="rgba(74,50,34,.22)"/><g stroke="${LINE}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
  <path d="M-9 25q-6 4-8 0 1-4 7-4zM9 25q6 4 8 0-1-4-7-4z" fill="#F2A33C"/><path d="M-15 2q-8 6-7 14 6 0 9-7zM15 2q8 6 7 14-6 0-9-7z" fill="#4F6B8C"/>
  <path d="M0-26c13 0 17 10 17 25 0 17-5 25-17 25s-17-8-17-25c0-15 4-25 17-25z" fill="#5E7FA6"/><path d="M0-10c4-6 12-5 12 3 0 4-1 6-1 11 0 11-4 17-11 17S-11 15-11 4c0-5-1-7-1-11 0-8 8-9 12-3z" fill="#FFFDF6" stroke-width="1.6"/>
  <path d="M-4-4h8L0 1z" fill="#F2A33C" stroke-width="1.8"/><path d="M-13 6q13 7 26 0v5q-13 7-26 0z" fill="#D9584F"/><path d="M6 11l1 10h6l-2-12z" fill="#D9584F"/></g>
  <circle cx="-6" cy="-7" r="2" fill="${LINE}"/><circle cx="6" cy="-7" r="2" fill="${LINE}"/><circle cx="-9" cy="-2" r="2.4" fill="#F5A9A0"/><circle cx="9" cy="-2" r="2.4" fill="#F5A9A0"/><path d="M-1-26q-3-6 2-8M1-26q3-4 6-4" fill="none" stroke="${LINE}" stroke-width="2.4" stroke-linecap="round"/>`;

export default function create(stage, ctx) {
  const ice = makeIce(ctx.seed), KEY = ctx.storeKey ? ctx.storeKey + '_peng' : null, U = 60, V = U * 0.866; // U: 칸 폭, V: 줄 간격
  let sv = null; try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  if (!sv || sv.path[0] !== ice.start) sv = { flip: Math.floor(Math.random() * 4), best: 0, at: 0, path: [ice.start] };
  const save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  const WX = COLS * U, HY = (ROWS - 1) * V + U * 1.155;
  const tall = matchMedia('(orientation: portrait)'); let rot = tall.matches; // 세로 화면에서는 판도 세로로
  const pos = (i) => { const r = i / COLS | 0; let x = (i % COLS + 0.5 + (r % 2) * 0.5) * U, y = r * V + U * 0.577; if (sv.flip & 1) x = WX - x; if (sv.flip & 2) y = HY - y; return rot ? [y, x] : [x, y]; };
  const hex = (k) => [...Array(6).keys()].map((q) => { const a = (rot ? 0 : Math.PI / 6) + q * Math.PI / 3; return `${(Math.cos(a) * U * k).toFixed(1)},${(Math.sin(a) * U * k).toFixed(1)}`; }).join(' ');
  let active = false, stuck = false, tid = 0;

  stage.classList.add('g-peng');
  stage.innerHTML = `<div class="pg-side"><div class="pg-box now">이번 판 <b>0</b></div><div class="pg-box best">최고 기록 <b>0</b></div><button type="button" class="btn small gold pg-again">↩ 처음부터</button></div>
    <div class="pg-board"><svg></svg><div class="pg-msg"></div></div>`;
  const $ = (x) => stage.querySelector(x), msg = $('.pg-msg'); let me, tiles;
  function build() {
    const svg = $('svg'), [w, h] = rot ? [HY, WX] : [WX, HY]; svg.setAttribute('viewBox', `-6 -14 ${w + 12} ${h + 30}`);
    svg.innerHTML = `${ice.fish.map((n, i) => { if (n < 0) return ''; const [x, y] = pos(i);
      const f = n === 1 ? FISH(1, 1, 1.05, '#F6C85F') : n === 2 ? FISH(-1, -8, 0.95, '#F2A33C') + FISH(3, 9, 0.95, '#F2A33C') : n === 3 ? FISH(1, -14, 0.85, '#E9765F') + FISH(-3, 0, 0.85, '#E9765F') + FISH(4, 13, 0.85, '#E9765F') : '';
      return `<g class="pg-tile" data-i="${i}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g class="pg-in"><polygon points="${hex(0.53)}" transform="translate(0 6)" fill="#8FC3DD" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/><polygon class="top" points="${hex(0.53)}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/><g class="pg-fish">${f}</g></g></g>`; }).join('')}<g class="pg-me"><g class="pg-bob">${PENGUIN}</g></g>`;
    me = $('.pg-me'); tiles = new Map([...stage.querySelectorAll('.pg-tile')].map((g) => [Number(g.dataset.i), g]));
  }
  build();
  const cur = () => sv.path[sv.path.length - 1], sum = () => sv.path.reduce((a, i) => a + ice.fish[i], 0);
  const next = () => around(cur()).filter((i) => ice.fish[i] >= 0 && !sv.path.includes(i));

  function draw() {
    const c = cur(), can = next(), [x, y] = pos(c), n = sum(); me.style.transform = `translate(${x}px, ${y - 8}px)`;
    tiles.forEach((g, i) => { const k = sv.path.indexOf(i); g.classList.toggle('sunk', k >= 0 && i !== c); g.classList.toggle('eaten', k >= 0); g.classList.toggle('can', can.includes(i)); });
    $('.now b').textContent = n; $('.best b').textContent = sv.best; ctx.setProgress(`🐟 ${sv.best}`);
    stuck = !can.length; msg.classList.toggle('on', stuck);
    if (stuck) msg.innerHTML = `<b>${n === ice.total ? '모두 모았어요! 🎉' : '갇혔어요!'}</b><span>물고기 ${n}마리</span><button type="button" class="btn small gold">↩ 다시 도전</button>`, msg.querySelector('button').onclick = again;
  }
  const result = () => ({ score: sv.best, cleared: sv.best === ice.total, at: sv.at });
  function go(i) {
    if (!active || stuck || !next().includes(i)) return;
    sv.path.push(i); const n = sum(), was = sv.best; if (n > was) { sv.best = n; sv.at = Math.round(ctx.elapsed()); } save(); draw(); ctx.sfx.tap();
    if (n === ice.total) { active = false; ctx.sfx.good(); ctx.finish(result()); return; }
    if (stuck) { if (n > was) ctx.sfx.good(); else ctx.sfx.bad(); }
  }
  function again() {
    if (!active || sv.path.length < 2) return; sv.path = [ice.start]; save(); stage.classList.add('reset'); draw(); ctx.sfx.pop();
    clearTimeout(tid); tid = setTimeout(() => stage.classList.remove('reset'), 60);
  }
  $('.pg-again').onclick = again;
  $('svg').addEventListener('pointerdown', (e) => { // 누른 곳에서 가장 가까운 갈 수 있는 칸 (작은 화면에서 조금 빗나가도 되게)
    e.preventDefault(); const m = $('svg').getScreenCTM(); if (!m) return; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const [d, i] = next().map((j) => { const [x, y] = pos(j); return [Math.hypot(x - p.x, y - p.y), j]; }).sort((a, b) => a[0] - b[0])[0] || [1e9]; if (d < U * 0.8) go(i);
  });
  const onTurn = () => { rot = tall.matches; build(); draw(); }; tall.addEventListener('change', onTurn);
  stage.classList.add('reset'); draw(); tid = setTimeout(() => stage.classList.remove('reset'), 60);
  window.__peng = { ice, sv, next, around };
  return {
    start() { active = true; save(); if (sv.best === ice.total) ctx.finish(result()); },
    snapshot: result,
    stop() { active = false; },
    destroy() { clearTimeout(tid); tall.removeEventListener('change', onTurn); },
  };
}
