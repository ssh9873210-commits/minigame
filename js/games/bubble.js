// 🫧 버블 슈터: 구슬을 쏘아 같은 색 3개 이상을 붙이면 터짐. 매달릴 곳을 잃은 구슬은 떨어짐
// - 터진 구슬 1점, 떨어진 구슬 2점. 못 터뜨린 횟수가 MISS 번이 될 때마다 위에서 새 줄
// - 구슬이 아래 선을 넘으면 아래쪽 CLEAR 줄이 사라지고 LOSE 점을 잃고 잠깐 쉼
// - 처음 판·새 줄·나오는 구슬은 시드로 정해 모두 같고, 색만 학생마다 바꿔 보여 줌
import { rng } from '../rng.js';

export const COLS = 10, ROWS = 11, RH = 0.866, SX = 5, SY = 11.15; // 구슬 지름 = 1
const HUES = 5, MISS = 4, KEEP = 6, CLEAR = 5, LOSE = 15, REST = 2000, SPEED = 27;
const at = (seed, i) => rng((seed ^ Math.imul(i + 1, 0x9E3779B1)) >>> 0);
const wide = (s, r) => (r + s.par) % 2 ? COLS - 1 : COLS;
export const cx = (s, r, c) => c + 0.5 + ((r + s.par) % 2 ? 0.5 : 0), cy = (r) => 0.5 + r * RH;

function addRow(s, seed) {
  const r = at(seed, 5000 + s.rows++); s.par ^= 1; const n = wide(s, 0), row = [];
  for (let c = 0; c < n; c++) row.push(c && r() < 0.42 ? row[c - 1] : s.g[0] && r() < 0.25 && s.g[0][c] != null ? s.g[0][c] : Math.floor(r() * HUES));
  s.g.unshift(row);
}
function pick(s, seed) { const on = [...new Set(s.g.flat().filter((v) => v != null))].sort(); return on.length ? on[Math.floor(at(seed, s.n++)() * on.length)] : 0; }
export function newBoard(seed) { const s = { g: [], par: 0, rows: 0, n: 0, miss: 0, score: 0, cur: 0, next: 0 }; for (let i = 0; i < 7; i++) addRow(s, seed); s.cur = pick(s, seed); s.next = pick(s, seed); return s; }
const near = (s, r, c) => { const o = (r + s.par) % 2 ? 0 : -1; return [[r, c - 1], [r, c + 1], [r - 1, c + o], [r - 1, c + o + 1], [r + 1, c + o], [r + 1, c + o + 1]].filter(([y, x]) => y >= 0 && x >= 0 && x < wide(s, y)); };
const get = (s, r, c) => s.g[r]?.[c] ?? null;

/** 각도 a 로 쏠 때 지나는 길과 붙을 자리 */
export function trace(s, a) {
  let x = SX, y = SY, vx = Math.cos(a), len = 0; const vy = -Math.sin(a), path = [[x, y]], D = 0.04;
  for (let k = 0; k < 1500; k++) {
    x += vx * D; y += vy * D; len += D; if (x < 0.5) { x = 1 - x; vx = -vx; path.push([0.5, y]); } else if (x > COLS - 0.5) { x = 2 * COLS - 1 - x; vx = -vx; path.push([COLS - 0.5, y]); }
    let hit = y <= 0.5; const r0 = Math.round((y - 0.5) / RH);
    for (let r = Math.max(0, r0 - 1); r <= r0 + 1 && !hit; r++) for (let c = Math.max(0, Math.floor(x) - 2); c <= Math.floor(x) + 1; c++) if (get(s, r, c) != null && Math.hypot(cx(s, r, c) - x, cy(r) - y) < 0.84) { hit = true; break; }
    if (!hit) continue;
    let best = null, bd = 9; for (let r = Math.max(0, r0 - 1); r <= r0 + 1; r++) for (let c = 0; c < wide(s, r); c++) if (get(s, r, c) == null) { const d = Math.hypot(cx(s, r, c) - x, cy(r) - y); if (d < bd && (r === 0 || near(s, r, c).some(([p, q]) => get(s, p, q) != null))) { bd = d; best = [r, c]; } }
    path.push([x, y]); return { path, len, cell: best };
  }
  return { path, len, cell: null };
}
/** 붙인 뒤 처리 → { pop, fall: [[r, c, 색]…], row: 새 줄 수, over } */
export function land(s, cell, seed) {
  const [r, c] = cell, v = s.cur; while (s.g.length <= r) s.g.push(Array(wide(s, s.g.length)).fill(null)); s.g[r][c] = v;
  const seen = new Set([r * 20 + c]), q = [[r, c]]; for (let i = 0; i < q.length; i++) for (const [y, x] of near(s, ...q[i])) if (get(s, y, x) === v && !seen.has(y * 20 + x)) { seen.add(y * 20 + x); q.push([y, x]); }
  const pop = q.length >= 3 ? q.map(([y, x]) => [y, x, v]) : [], fall = []; pop.forEach(([y, x]) => { s.g[y][x] = null; });
  if (pop.length) {
    const ok = new Set(), k = []; s.g[0].forEach((b, x) => { if (b != null) { ok.add(x); k.push([0, x]); } });
    for (let i = 0; i < k.length; i++) for (const [y, x] of near(s, ...k[i])) if (get(s, y, x) != null && !ok.has(y * 20 + x)) { ok.add(y * 20 + x); k.push([y, x]); }
    s.g.forEach((row, y) => row.forEach((b, x) => { if (b != null && !ok.has(y * 20 + x)) { fall.push([y, x, b]); row[x] = null; } }));
  }
  s.score += pop.length + fall.length * 2; const trim = () => { while (s.g.length && s.g[s.g.length - 1].every((b) => b == null)) s.g.pop(); }; trim();
  let row = 0; if (!pop.length && ++s.miss >= MISS) { s.miss = 0; addRow(s, seed); row++; }
  while (s.g.length < KEEP) { addRow(s, seed); row++; }
  let over = null; if (s.g.length > ROWS) { over = []; for (let y = s.g.length - CLEAR; y < s.g.length; y++) s.g[y].forEach((b, x) => { if (b != null) over.push([y, x, b]); }); s.g.length -= CLEAR; trim(); s.score = Math.max(0, s.score - LOSE); s.miss = 0; }
  s.cur = s.next; s.next = pick(s, seed); return { pop, fall, row, over };
}

const LINE = '#4A3222', COL = [['#EE8577', '#C95A4E'], ['#F8D06B', '#D9A034'], ['#8CC97F', '#5C9A54'], ['#85BDE4', '#4F8CBB'], ['#C6A1DC', '#936DB0']];
const img = (n) => { const im = new Image(); im.src = new URL(`../../img/${n}.png`, import.meta.url).href; return im; };
const LO = 0.17, HI = Math.PI - 0.17;

export default function create(stage, ctx) {
  const KEY = ctx.storeKey ? ctx.storeKey + '_bub' : null; let sv = null;
  try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  if (!sv) { const h = [0, 1, 2, 3, 4]; for (let i = 4; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [h[i], h[j]] = [h[j], h[i]]; } sv = { s: newBoard(ctx.seed), hue: h, at: 0, until: 0 }; }
  const s = sv.s, save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} }, bear = img('stair_r');
  let active = false, dead = false, raf = 0, last = 0, U = 20, OX = 0, OY = 0, W = 1, V = 1, aim = Math.PI / 2, show = false, fly = null, slide = 0, bits = [], pops = [], balls = [], pid = null, keys = {}, shake = 0;

  stage.classList.add('g-bub'); stage.innerHTML = '<canvas class="game"></canvas>';
  const cv = stage.firstChild, g = cv.getContext('2d'), info = () => ctx.setProgress(`🫧 ${s.score}점`), rest = () => ctx.elapsed() < sv.until;

  // ---------- 쏘기 ----------
  function shoot() { if (!active || fly || rest()) return; const t = trace(s, aim); if (!t.cell) return; fly = { ...t, d: 0, v: s.cur }; ctx.sfx.tap(); }
  function swap() { if (!active || fly) return; [s.cur, s.next] = [s.next, s.cur]; ctx.sfx.tap(); save(); }
  function arrive() {
    const r = land(s, fly.cell, ctx.seed); fly = null; const before = r.row; // 새 줄이 생기기 전 자리에서 터지게
    const P = (y, x) => { const p = (s.par + before) % 2; return [x + 0.5 + ((y + p) % 2 ? 0.5 : 0), cy(y)]; };
    r.pop.forEach(([y, x, b], i) => { const [a, c] = P(y, x); bits.push({ x: a, y: c, v: b, t: -i * 0.025, pop: true }); });
    r.fall.forEach(([y, x, b], i) => { const [a, c] = P(y, x); bits.push({ x: a, y: c, v: b, t: -0.12, vx: (i % 3 - 1) * 1.6, vy: -2 }); });
    if (r.pop.length) { const n = r.pop.length + r.fall.length * 2, [a, c] = P(r.pop[0][0], r.pop[0][1]); pops.push({ x: a, y: c, t: 0, txt: `+${n}`, big: n >= 10 }); sv.at = Math.round(ctx.elapsed()); if (r.fall.length > 3) ctx.sfx.win?.(); else ctx.sfx.pop(); }
    if (r.row) slide = r.row * RH;
    if (r.over) { r.over.forEach(([y, x, b], i) => bits.push({ x: cx(s, y, x), y: cy(y), v: b, t: 0, vx: (i % 5 - 2) * 1.5, vy: -3 })); shake = 0.5; sv.until = ctx.elapsed() + REST; sv.at = Math.round(ctx.elapsed()); pops.push({ x: 5, y: 7.5, t: -0.2, txt: `넘쳤어요! -${LOSE}`, big: true, bad: true }); ctx.sfx.fall(); }
    info(); save();
  }
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - OX) / U, (e.clientY - r.top - OY) / U]; };
  /** 조준 — 발사대보다 아래를 가리키면 false */
  function look(e) { const [x, y] = pos(e); if (y > SY - 0.35) return false; aim = Math.max(LO, Math.min(HI, Math.atan2(SY - y, x - SX))); return true; }
  stage.addEventListener('pointerdown', (e) => { e.preventDefault(); if (pid != null) return; const [x, y] = pos(e); if (y > SY - 0.75 && Math.abs(x - SX) < 4) { swap(); return; } pid = e.pointerId; try { stage.setPointerCapture(pid); } catch {} show = look(e); });
  stage.addEventListener('pointermove', (e) => { if (pid != null ? e.pointerId === pid : e.pointerType === 'mouse') show = look(e); });
  stage.addEventListener('pointerup', (e) => { if (e.pointerId !== pid) return; pid = null; if (look(e)) shoot(); if (e.pointerType !== 'mouse') show = false; }); // 아래로 끌어 놓으면 취소
  stage.addEventListener('pointercancel', () => { pid = null; show = false; });
  const onKey = (e) => { const d = e.type === 'keydown'; if (['ArrowLeft', 'ArrowRight'].includes(e.key)) { keys[e.key] = d; show = true; } else if (d && !e.repeat && (e.code === 'Space' || e.key === 'ArrowUp')) { show = true; shoot(); } else if (d && !e.repeat && e.key === 'ArrowDown') swap(); else return; e.preventDefault(); };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);

  // ---------- 그리기 ----------
  function sprite([a, b], k) { // 색마다 다른 무늬 (색을 구별하기 어려운 학생도 알 수 있게)
    const c = document.createElement('canvas'), n = c.width = c.height = 96, x = c.getContext('2d'), R = 44; x.translate(n / 2, n / 2);
    const gr = x.createRadialGradient(-13, -16, 4, 0, 0, R); gr.addColorStop(0, '#fff'); gr.addColorStop(0.28, a); gr.addColorStop(1, b); x.fillStyle = gr; x.strokeStyle = LINE; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill(); x.stroke();
    x.fillStyle = 'rgba(255,253,246,.92)'; x.beginPath();
    if (k === 0) { x.moveTo(0, 20); x.bezierCurveTo(-34, -2, -18, -24, 0, -8); x.bezierCurveTo(18, -24, 34, -2, 0, 20); }
    else if (k === 1) for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 21, t = i * Math.PI / 5 - Math.PI / 2; x.lineTo(Math.cos(t) * r, Math.sin(t) * r); }
    else if (k === 2) { x.moveTo(0, -21); x.lineTo(19, 15); x.lineTo(-19, 15); }
    else if (k === 3) { x.moveTo(0, -23); x.bezierCurveTo(6, -10, 17, 0, 17, 8); x.arc(0, 8, 17, 0, Math.PI); x.bezierCurveTo(-17, 0, -6, -10, 0, -23); }
    else { x.arc(0, 0, 19, 0.6, 5.3); x.arc(9, -1, 14, 5.0, 1.0, true); }
    x.closePath(); x.fill(); x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(-19, -26, 10, 5, -0.6, 0, 7); x.fill(); return c;
  }
  balls = COL.map(sprite);
  function layout() {
    W = stage.clientWidth; V = stage.clientHeight; const d = Math.min(2, window.devicePixelRatio || 1); cv.width = W * d; cv.height = V * d; cv.style.width = W + 'px'; cv.style.height = V + 'px'; g.setTransform(d, 0, 0, d, 0, 0);
    U = Math.min((W - 14) / COLS, (V - 14) / 12.1); OX = (W - U * COLS) / 2; OY = (V - U * 12.1) / 2;
  }
  const X = (x) => OX + x * U, Y = (y) => OY + y * U;
  const ball = (v, x, y, k = 1) => { const n = U * 1.02 * k; g.drawImage(balls[sv.hue[v]], X(x) - n / 2, Y(y) - n / 2, n, n); };
  function text(t, x, y, n, c = LINE, o = 0) { g.font = `${n}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (o) { g.lineWidth = o; g.strokeStyle = '#fff'; g.strokeText(t, x, y); } g.fillStyle = c; g.fillText(t, x, y); }
  function draw(ts) {
    g.fillStyle = '#6E9A72'; g.fillRect(0, 0, W, V); g.fillStyle = 'rgba(255,255,255,.1)'; for (let i = 0; i < 60; i++) { g.beginPath(); g.arc((i * 137.5) % W, (i * 91.7) % V, 2 + i % 3, 0, 7); g.fill(); }
    g.save(); if (shake > 0) g.translate(Math.sin(ts / 17) * shake * 14, 0);
    const lw = Math.max(3, U * 0.12), L = cy(ROWS - 1) + 0.58; g.fillStyle = '#FFF6DF'; g.strokeStyle = LINE; g.lineWidth = lw; g.beginPath(); g.roundRect(OX - 3, OY - 3, U * COLS + 6, U * 12.1 + 6, 12); g.fill(); g.save(); g.clip();
    g.fillStyle = '#DDEBF2'; g.fillRect(OX - 3, OY - 3, U * COLS + 6, U * L + 3); const hot = s.g.length >= ROWS - 1; g.strokeStyle = hot ? (Math.floor(ts / 250) % 2 ? '#D9483B' : '#F0A79E') : '#C9A98A'; g.lineWidth = hot ? 4 : 2.5; g.setLineDash([U * 0.3, U * 0.22]); g.beginPath(); g.moveTo(OX, Y(L)); g.lineTo(OX + U * COLS, Y(L)); g.stroke(); g.setLineDash([]);
    s.g.forEach((row, r) => row.forEach((v, c) => { if (v != null) ball(v, cx(s, r, c), cy(r) - slide); }));
    const pause = active && rest();
    if (show && active && !fly && !pause) { // 점선 안내: 벽에 한 번 튕긴 조금 뒤까지만
      const p = trace(s, aim).path; let left = 8.5, off = (ts / 1000 * 1.6) % 0.55; g.fillStyle = 'rgba(74,50,34,.6)';
      for (let i = 1; i < p.length && left > 0; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], n = Math.hypot(bx - ax, by - ay); let d = off; for (; d < n && d < left; d += 0.55) { const k = d / n, m = i === 1 && d < 0.6; if (!m) { g.beginPath(); g.arc(X(ax + (bx - ax) * k), Y(ay + (by - ay) * k), U * 0.085, 0, 7); g.fill(); } } off = d - n; left -= n; }
    }
    // 발사대 · 다음 구슬 · 새 줄까지
    g.save(); g.translate(X(SX), Y(SY)); g.rotate(Math.PI / 2 - aim); g.fillStyle = '#B98A62'; g.strokeStyle = LINE; g.lineWidth = lw * 0.8; g.beginPath(); g.moveTo(-U * 0.3, -U * 1.02); g.lineTo(0, -U * 1.3); g.lineTo(U * 0.3, -U * 1.02); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.fillStyle = '#F6C85F'; g.beginPath(); g.arc(X(SX), Y(SY), U * 0.72, 0, 7); g.fill(); g.stroke(); if (!fly) ball(s.cur, SX, SY); else ball(s.next, SX, SY, 0.8);
    if (!fly) ball(s.next, 3.1, SY + 0.12, 0.74); text('바꾸기 ⇄', X(3.1), Y(SY + 0.74), Math.max(11, U * 0.36));
    if (bear.naturalWidth) { const h = U * 1.75, w = h * bear.naturalWidth / bear.naturalHeight; g.drawImage(bear, X(1.15) - w / 2, Y(12.05) - h, w, h); }
    text('새 줄까지', X(8.1), Y(SY - 0.2), Math.max(12, U * 0.42)); for (let i = 0; i < MISS; i++) { g.beginPath(); g.arc(X(7.2 + i * 0.6), Y(SY + 0.38), U * 0.2, 0, 7); g.fillStyle = i < MISS - s.miss ? '#8CC97F' : '#E3D6BF'; g.fill(); g.lineWidth = Math.max(1.5, U * 0.06); g.strokeStyle = LINE; g.stroke(); }
    if (fly) { let d = fly.d, i = 1; for (; i < fly.path.length - 1; i++) { const n = Math.hypot(fly.path[i][0] - fly.path[i - 1][0], fly.path[i][1] - fly.path[i - 1][1]); if (d < n) break; d -= n; } const [ax, ay] = fly.path[i - 1], [bx, by] = fly.path[i], k = Math.min(1, d / (Math.hypot(bx - ax, by - ay) || 1)); ball(fly.v, ax + (bx - ax) * k, ay + (by - ay) * k); }
    for (const b of bits) { if (b.pop) { const t = Math.max(0, b.t) / 0.22; g.globalAlpha = Math.max(0, 1 - t); ball(b.v, b.x, b.y, 1 + t * 0.6); g.globalAlpha = 1; } else ball(b.v, b.x, b.y); }
    if (pause) { g.fillStyle = 'rgba(74,50,34,.35)'; g.fillRect(OX - 3, OY - 3, U * COLS + 6, U * 12.1 + 6); }
    for (const p of pops) if (p.t >= 0) { g.globalAlpha = Math.min(1, Math.max(0, (p.bad ? 1.6 : 1) - p.t) * 2); text(p.txt, Math.max(X(1), Math.min(X(9), X(p.x))), Y(Math.max(1, p.y - p.t)), Math.max(p.big ? 26 : 20, U * (p.big ? 1.15 : 0.8)), p.bad ? '#C2493E' : '#3F7A45', 6); } g.globalAlpha = 1;
    g.restore(); g.strokeStyle = LINE; g.lineWidth = lw; g.beginPath(); g.roundRect(OX - 3, OY - 3, U * COLS + 6, U * 12.1 + 6, 12); g.stroke(); g.restore();
  }
  function loop(ts) {
    if (dead) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
    if (active) { if (keys.ArrowLeft) aim = Math.min(HI, aim + dt * 1.3); if (keys.ArrowRight) aim = Math.max(LO, aim - dt * 1.3); if (fly && (fly.d += SPEED * dt) >= fly.len) arrive(); }
    slide = Math.max(0, slide - dt * 6); shake = Math.max(0, shake - dt); for (const b of bits) { b.t += dt; if (!b.pop && b.t > 0) { b.vy += 34 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } } bits = bits.filter((b) => b.pop ? b.t < 0.22 : b.y < 14); for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < (p.bad ? 1.6 : 1)); draw(ts);
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); info(); layout(); raf = requestAnimationFrame(loop);
  window.__bub = { s, sv, trace: (a) => trace(s, a), busy: () => !!fly || rest(), at: (a, d = 5) => { const r = cv.getBoundingClientRect(); return [r.left + X(SX + Math.cos(a) * d), r.top + Y(SY - Math.sin(a) * d)]; }, box: () => [X(0), Y(0), X(COLS), Y(12.1)] };
  return {
    start() { active = true; save(); },
    snapshot: () => ({ score: s.score, cleared: false, at: sv.at }),
    stop() { active = false; show = false; save(); },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); },
  };
}
