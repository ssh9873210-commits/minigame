// 🧱 블록 땅따먹기: 조각을 모서리끼리만 닿게 놓아 땅 넓히기 (변이 맞닿으면 안 됨)
// - 점수 = 채운 칸 + 도토리 칸(+5). 되돌리기는 몇 번이고 가능하고, 가장 높았던 점수가 기록 (같으면 먼저 낸 사람이 앞섬)
// - 판(그루터기·도토리·시작 칸)과 조각은 모두 같고, 판은 학생마다 뒤집거나 돌림(8가지)
import { rng, shuffle } from '../rng.js';

export const N = 10, STUMPS = 9, NUTS = 8, NUT = 5;
const P = (s) => s.split('/').flatMap((l, y) => [...l].map((c, x) => c === '#' ? [x, y] : null).filter(Boolean));
const SMALL = ['#', '##', '###', '##/#.', '####', '##/##', '###/.#.', '###/#..', '##./.##'].map(P);
const FIVE = ['#####', '####/#...', '###/##.', '##/#./##', '##../.###', '####/.#..', '.#./###/.#.', '#../#../###', '###/.#./.#.', '#../##./.##', '##./.#./.##', '.##/##./.#.'].map(P);
/** 조각 돌리기(o & 3)·뒤집기(o & 4), 왼쪽 위로 붙임 */
export function orient(cells, o) {
  let c = cells.map(([x, y]) => o & 4 ? [-x, y] : [x, y]); for (let k = 0; k < (o & 3); k++) c = c.map(([x, y]) => [-y, x]);
  const mx = Math.min(...c.map((v) => v[0])), my = Math.min(...c.map((v) => v[1])); return c.map(([x, y]) => [x - mx, y - my]);
}
export const ways = (cells) => { const seen = new Set(), out = []; for (let o = 0; o < 8; o++) { const c = orient(cells, o), k = c.map(String).sort().join(); if (!seen.has(k)) { seen.add(k); out.push(o); } } return out; };
/** 판: 0 빈칸 · 1 그루터기 · 2 도토리 */
export function makeBoard(seed) {
  const r = rng(seed), pieces = [...SMALL, ...shuffle(r, [...FIVE]).slice(0, 7)].sort((a, b) => b.length - a.length);
  const start = [3 + Math.floor(r() * 4), 3 + Math.floor(r() * 4)], base = Array(N * N).fill(0), far = (a, b) => Math.max(Math.abs(a % N - b % N), Math.abs((a / N | 0) - (b / N | 0)));
  const s = start[1] * N + start[0], cells = shuffle(r, [...Array(N * N).keys()].filter((i) => far(i, s) > 1)), st = [], nu = [];
  for (const i of cells) if (st.length < STUMPS && st.every((j) => far(i, j) > 1)) { st.push(i); base[i] = 1; }
  for (const i of cells) if (nu.length < NUTS && !base[i] && far(i, s) > 2 && nu.every((j) => far(i, j) > 2)) { nu.push(i); base[i] = 2; }
  return { pieces, start: s, base };
}
/** mine: 놓은 칸 배열(true/false). 첫 조각은 시작 칸을 덮어야 함 */
export function fits(b, mine, first, cells, x, y) {
  let corner = false; const at = (a, c) => a >= 0 && c >= 0 && a < N && c < N && mine[c * N + a];
  for (const [dx, dy] of cells) {
    const a = x + dx, c = y + dy; if (a < 0 || c < 0 || a >= N || c >= N || mine[c * N + a] || b.base[c * N + a] === 1) return false;
    if (at(a - 1, c) || at(a + 1, c) || at(a, c - 1) || at(a, c + 1)) return false;
    if (first ? c * N + a === b.start : at(a - 1, c - 1) || at(a + 1, c - 1) || at(a - 1, c + 1) || at(a + 1, c + 1)) corner = true;
  }
  return corner;
}
export function spin(b, s) {
  const to = (i) => { let x = i % N, y = i / N | 0; if (s & 1) x = N - 1 - x; if (s & 2) y = N - 1 - y; return s & 4 ? x * N + y : y * N + x; };
  const base = []; b.base.forEach((v, i) => { base[to(i)] = v; }); return { pieces: b.pieces, base, start: to(b.start) };
}

const LINE = '#4A3222', COL = ['#E9765F', '#F2A33C', '#F6C85F', '#8DBB6A', '#5FA79A', '#6C9BD1', '#9C86CF', '#E08BB0'];
const R = (x, y, k, a) => `<rect x="${x + k}" y="${y + k}" width="${1 - 2 * k}" height="${1 - 2 * k}" ${a}/>`;
/** 조각 그림: 굵은 테두리 → 안쪽 색 → 윗면 빛 */
const draw = (cells, x, y, c) => cells.map(([a, b]) => R(x + a, y + b, 0.02, `fill="${LINE}" stroke="${LINE}" stroke-width=".08" stroke-linejoin="round"`)).join('')
  + cells.map(([a, b]) => { const has = (p, q) => cells.some((v) => v[0] === a + p && v[1] === b + q), l = has(-1, 0) ? 0 : 0.07, r = has(1, 0) ? 0 : 0.07, t = has(0, -1) ? 0 : 0.07, d = has(0, 1) ? 0 : 0.07; return `<rect x="${x + a + l - 0.005}" y="${y + b + t - 0.005}" width="${1.01 - l - r}" height="${1.01 - t - d}" fill="${c}"/>`; }).join('')
  + cells.map(([a, b]) => `<rect x="${x + a + 0.17}" y="${y + b + 0.15}" width=".66" height=".66" rx=".16" fill="#fff" opacity=".2"/>`).join('');
const NUTSVG = (x, y) => `<g transform="translate(${x + 0.5} ${y + 0.5}) scale(.03)" stroke="${LINE}" stroke-width="2.4" stroke-linejoin="round"><path d="M-8-1c0 8 4 12 8 14 4-2 8-6 8-14z" fill="#D8964F"/><path d="M-11-1c0-7 5-9 11-9s11 2 11 9z" fill="#8A5A33"/><path d="M0-10v-4" stroke-linecap="round"/></g>`;

export default function create(stage, ctx) {
  const KEY = ctx.storeKey ? ctx.storeKey + '_blk' : null; let sv = null;
  try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  if (!sv) sv = { spin: Math.floor(Math.random() * 8), put: [], best: 0, at: 0 };
  const save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  const b = spin(makeBoard(ctx.seed), sv.spin), all = b.pieces.map((c) => ways(c)), ori = b.pieces.map(() => 0), color = (i) => COL[i % COL.length];
  let mine = [], can = [], sel = -1, active = false, ghost = null, drag = null;

  stage.classList.add('g-blk');
  stage.innerHTML = `<div class="bk-board"><svg viewBox="-.12 -.12 ${N + 0.24} ${N + 0.24}"><g class="bk-base"></g><g class="bk-put"></g><g class="bk-ghost"></g></svg></div>
    <div class="bk-side"><div class="bk-info"><span>지금 <b class="now">0</b>점</span><span class="best">최고 <b>0</b>점</span></div><div class="bk-tray"></div>
    <div class="bk-btns"><button type="button" class="btn small gold" data-a="turn">⟳ 돌리기</button><button type="button" class="btn small gold" data-a="flip">⇄ 뒤집기</button><button type="button" class="btn small" data-a="undo">↩ 빼기</button></div><div class="bk-tip"></div></div>`;
  const $ = (x) => stage.querySelector(x), svg = $('.bk-board svg'), tray = $('.bk-tray'), tip = $('.bk-tip');
  const score = () => mine.reduce((a, v, i) => a + (v ? 1 + (b.base[i] === 2 ? NUT : 0) : 0), 0);
  const placeable = (i) => all[i].some((o) => { const c = orient(b.pieces[i], o); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(b, mine, !sv.put.length, c, x, y)) return true; return false; });
  $('.bk-base').innerHTML = `<rect x="-.1" y="-.1" width="${N + 0.2}" height="${N + 0.2}" rx=".2" fill="${LINE}"/>` + b.base.map((v, i) => { const x = i % N, y = i / N | 0;
    return R(x, y, 0.03, `rx=".1" fill="${v === 2 ? '#FBE6B4' : (x + y) % 2 ? '#CFE0B4' : '#D9E8C1'}"`) + (v === 1 ? `<g transform="translate(${x + 0.5} ${y + 0.5})" stroke="${LINE}" stroke-width=".07"><circle r=".37" fill="#A8744A"/><circle r=".25" fill="#E3BD8B" stroke-width=".04"/><circle r=".12" fill="none" stroke-width=".04"/></g>` : v === 2 ? NUTSVG(x, y) : i === b.start ? `<path transform="translate(${x + 0.5} ${y + 0.52}) scale(.42)" d="M0-1l.29.62.68.08-.5.46.13.67L0 .5l-.6.33.13-.67-.5-.46.68-.08z" fill="#F6C85F" stroke="${LINE}" stroke-width=".14" stroke-linejoin="round"/>` : ''); }).join('');

  function update() {
    mine = Array(N * N).fill(false); for (const p of sv.put) for (const [a, c] of orient(b.pieces[p.i], p.o)) mine[(p.y + c) * N + p.x + a] = true;
    const used = new Set(sv.put.map((p) => p.i)); can = b.pieces.map((c, i) => !used.has(i) && placeable(i));
    if (sel >= 0 && !can[sel]) sel = -1; if (sel < 0) sel = can.indexOf(true);
    const at = (x, y) => x >= 0 && y >= 0 && x < N && y < N && mine[y * N + x]; let dots = '';
    if (sv.put.length) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!at(x, y) && b.base[y * N + x] !== 1 && !at(x - 1, y) && !at(x + 1, y) && !at(x, y - 1) && !at(x, y + 1) && (at(x - 1, y - 1) || at(x + 1, y - 1) || at(x - 1, y + 1) || at(x + 1, y + 1))) dots += `<circle cx="${x + 0.5}" cy="${y + 0.5}" r=".13" fill="#C2493E" stroke="#fff" stroke-width=".05"/>`; // 이어 놓을 수 있는 모서리
    $('.bk-put').innerHTML = sv.put.map((p) => draw(orient(b.pieces[p.i], p.o), p.x, p.y, color(p.i))).join('') + sv.put.flatMap((p) => orient(b.pieces[p.i], p.o).filter(([a, c]) => b.base[(p.y + c) * N + p.x + a] === 2).map(([a, c]) => NUTSVG(p.x + a, p.y + c))).join('') + dots;
    const n = score(); $('.now').textContent = n; $('.best b').textContent = sv.best; ctx.setProgress(`🧱 ${sv.best}점`); drawTray(); setGhost(null);
    tip.textContent = !sv.put.length ? '⭐ 별이 있는 칸을 덮으며 시작해요' : can.includes(true) ? '빨간 점에 모서리가 닿게 놓아요' : '더 놓을 곳이 없어요. 조각을 빼고 다시 놓아 봐요!';
    tip.classList.toggle('end', !can.includes(true));
  }
  function drawTray() {
    const used = new Set(sv.put.map((p) => p.i));
    tray.innerHTML = b.pieces.map((c, i) => { const o = orient(c, ori[i]), w = Math.max(...o.map((v) => v[0])) + 1, h = Math.max(...o.map((v) => v[1])) + 1, m = Math.max(4, w, h);
      return `<div class="bk-pc${i === sel ? ' sel' : ''}${used.has(i) ? ' used' : can[i] ? '' : ' no'}" data-i="${i}"><svg viewBox="${(w - m) / 2 - 0.15} ${(h - m) / 2 - 0.15} ${m + 0.3} ${m + 0.3}">${draw(o, 0, 0, color(i))}</svg></div>`; }).join('');
  }
  /** 손가락 위치에서 가장 가까운 놓을 자리 (한 칸 안에서 저절로 맞춰 줌) */
  function aim(e) {
    if (sel < 0) return null; const r = svg.getBoundingClientRect(), k = (N + 0.24) / r.width, px = (e.clientX - r.left) * k - 0.12, py = (e.clientY - r.top) * k - 0.12;
    if (px < -0.7 || py < -0.7 || px > N + 0.7 || py > N + 0.7) return null;
    const c = orient(b.pieces[sel], ori[sel]), w = Math.max(...c.map((v) => v[0])) + 1, h = Math.max(...c.map((v) => v[1])) + 1, fx = px - w / 2, fy = py - h / 2; let best = null, bd = 1.3;
    for (let y = Math.floor(fy) - 1; y <= fy + 2; y++) for (let x = Math.floor(fx) - 1; x <= fx + 2; x++) { const d = Math.hypot(x - fx, y - fy); if (d < bd && fits(b, mine, !sv.put.length, c, x, y)) { bd = d; best = { x, y, c, ok: true }; } }
    return best || { x: Math.max(0, Math.min(N - w, Math.round(fx))), y: Math.max(0, Math.min(N - h, Math.round(fy))), c, ok: false };
  }
  function setGhost(g) { ghost = g; $('.bk-ghost').innerHTML = !g ? '' : g.ok ? `<g opacity=".78">${draw(g.c, g.x, g.y, color(sel))}</g>` : g.c.map(([a, c]) => R(g.x + a, g.y + c, 0.08, 'rx=".12" fill="#C2493E" opacity=".45"')).join(''); }
  const result = () => ({ score: sv.best, cleared: sv.put.length === b.pieces.length, at: sv.at });
  function place(g) {
    if (!active || !g) return; if (!g.ok) { ctx.sfx.bad(); setGhost(null); return; }
    sv.put.push({ i: sel, o: ori[sel], x: g.x, y: g.y }); const was = score(); update(); const n = score();
    if (n > sv.best) { sv.best = n; sv.at = Math.round(ctx.elapsed()); $('.best b').textContent = n; ctx.setProgress(`🧱 ${n}점`); }
    save(); if (n - was > g.c.length) ctx.sfx.good(); else ctx.sfx.pop();
    if (sv.put.length === b.pieces.length) { active = false; ctx.finish(result()); }
  }
  function act(a) {
    if (!active) return;
    if (a === 'undo') { if (sv.put.length) { const p = sv.put.pop(); sel = p.i; ori[p.i] = p.o; save(); update(); ctx.sfx.tap(); } return; }
    if (sel < 0) return; ori[sel] = a === 'turn' ? (ori[sel] & 4) | ((ori[sel] + 1) & 3) : [4, 7, 6, 5, 0, 3, 2, 1][ori[sel]]; ctx.sfx.tap(); drawTray(); setGhost(null);
  }
  $('.bk-btns').onclick = (e) => { const t = e.target.closest('[data-a]'); if (t) act(t.dataset.a); };
  // 판을 눌러 놓기 · 조각을 끌어다 놓기 (조각을 다시 톡 누르면 돌리기)
  stage.addEventListener('pointerdown', (e) => {
    if (!active || drag) return; const pc = e.target.closest('.bk-pc');
    if (pc) { const i = Number(pc.dataset.i); if (!can[i]) { if (!pc.classList.contains('used')) ctx.sfx.bad(); return; } e.preventDefault(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, again: sel === i, tray: true, moved: false }; if (sel !== i) { sel = i; drawTray(); ctx.sfx.tap(); } } else if (svg.contains(e.target)) { e.preventDefault(); drag = { id: e.pointerId, moved: true }; setGhost(aim(e)); }
    if (drag) { try { stage.setPointerCapture(e.pointerId); } catch {} }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!active) return; if (drag && e.pointerId === drag.id) { if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true; if (drag.moved) setGhost(aim(e)); } else if (!drag && e.pointerType === 'mouse') setGhost(svg.contains(e.target) ? aim(e) : null);
  });
  stage.addEventListener('pointerup', (e) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (d.moved) { const g = aim(e); if (g) place(g); else setGhost(null); } else if (d.again) act('turn'); });
  stage.addEventListener('pointercancel', () => { drag = null; setGhost(null); });
  const onKey = (e) => { const a = { r: 'turn', f: 'flip', z: 'undo', ㄱ: 'turn', ㄹ: 'flip', ㅋ: 'undo' }[e.key]; if (a && !e.repeat) act(a); };
  window.addEventListener('keydown', onKey);
  update();
  window.__blk = { b, sv, ori, all, fits: (i, o, x, y) => fits(b, mine, !sv.put.length, orient(b.pieces[i], o), x, y), get can() { return can; }, get sel() { return sel; } };
  return {
    start() { active = true; save(); if (sv.put.length === b.pieces.length) ctx.finish(result()); },
    snapshot: result,
    stop() { active = false; drag = null; setGhost(null); },
    destroy() { window.removeEventListener('keydown', onKey); },
  };
}
