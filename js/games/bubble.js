// 🫧 버블 슈터: 구슬을 쏘아 같은 색 3개 이상을 붙이면 터짐. 매달릴 곳을 잃은 구슬은 떨어짐
// - 터진 구슬 1점, 떨어진 구슬 2점. 못 터뜨린 횟수가 MISS 번이 될 때마다 위에서 새 줄
// - 구슬이 아래 선을 넘으면 아래쪽 CLEAR 줄이 사라지고 LOSE 점을 잃고 잠깐 쉼
// - 처음 판·새 줄·나오는 구슬은 시드로 정해 모두 같고, 색만 학생마다 바꿔 보여 줌
import { pixelRatio, watchSize } from '../perf.js';
import { rng } from '../rng.js';

export const COLS = 10, ROWS = 11, RH = 0.866, SX = 5, SY = 11.15; // 구슬 지름 = 1
const HUES = 6, MISS = 4, KEEP = 6, CLEAR = 5, LOSE = 15, REST = 2000, SPEED = 27;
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

const LINE = '#4A3222', GUIDE = 6; // 점선 안내를 보여 주는 발사 횟수
// 그림: 선생님이 준 화면 그림에서 오려 만듦 (tools/make_bubble_art.py)
const img = (n) => { const im = new Image(); im.src = new URL(`../../img/bubble/${n}.webp`, import.meta.url).href; return im; };
const ART = { bg: img('bg'), arrow: img('arrow'), sign: img('sign') }, BALL = [0, 1, 2, 3, 4, 5].map((i) => img('b' + i));
const LO = 0.17, HI = Math.PI - 0.17;

export default function create(stage, ctx) {
  const KEY = ctx.storeKey ? ctx.storeKey + '_bub' : null; let sv = null;
  try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  if (!sv || sv.hue.length !== HUES) { const h = [0, 1, 2, 3, 4, 5]; for (let i = HUES - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [h[i], h[j]] = [h[j], h[i]]; } sv = { s: newBoard(ctx.seed), hue: h, at: 0, until: 0, shots: 0 }; }
  const s = sv.s, save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  let active = false, dead = false, raf = 0, last = 0, U = 20, OX = 0, OY = 0, W = 1, V = 1, aim = Math.PI / 2, show = false, fly = null, slide = 0, bits = [], pops = [], sign = { x: 0, y: 0, w: 1 }, pid = null, keys = {}, shake = 0, dirty = true, back = null;

  stage.classList.add('g-bub'); stage.innerHTML = '<canvas class="game"></canvas>';
  const cv = stage.firstChild, g = cv.getContext('2d'), info = () => ctx.setProgress(`🫧 ${s.score}점`), rest = () => ctx.elapsed() < sv.until;

  // ---------- 쏘기 ----------
  function shoot() { if (!active || fly || rest()) return; const t = trace(s, aim); if (!t.cell) return; fly = { ...t, d: 0, v: s.cur }; ctx.sfx.tap(); }
  function arrive() {
    const r = land(s, fly.cell, ctx.seed); fly = null; sv.shots = (sv.shots || 0) + 1; const before = r.row; // 새 줄이 생기기 전 자리에서 터지게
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
  stage.addEventListener('pointerdown', (e) => { e.preventDefault(); if (pid != null) return; pid = e.pointerId; try { stage.setPointerCapture(pid); } catch {} show = look(e); });
  stage.addEventListener('pointermove', (e) => { if (pid != null ? e.pointerId === pid : e.pointerType === 'mouse') show = look(e); });
  stage.addEventListener('pointerup', (e) => { if (e.pointerId !== pid) return; pid = null; if (look(e)) shoot(); if (e.pointerType !== 'mouse') show = false; }); // 아래로 끌어 놓으면 취소
  stage.addEventListener('pointercancel', () => { pid = null; show = false; });
  const onKey = (e) => { const d = e.type === 'keydown'; if (['ArrowLeft', 'ArrowRight'].includes(e.key)) { keys[e.key] = d; show = true; } else if (d && !e.repeat && (e.code === 'Space' || e.key === 'ArrowUp')) { show = true; shoot(); } else return; e.preventDefault(); };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);

  // ---------- 그리기 ----------
  function layout() {
    W = stage.clientWidth; V = stage.clientHeight; const d = pixelRatio(); cv.width = W * d; cv.height = V * d; cv.style.width = W + 'px'; cv.style.height = V + 'px'; g.setTransform(d, 0, 0, d, 0, 0); back = null; dirty = true;
    // 점수판: 위에 자리가 있으면 판 위에, 넓은 화면이면 판 왼쪽 위에 매달아서
    const a = (W - 8) / 10.27, top = Math.min(a, (V - 8) / 13.3), side = Math.min(a, (V - 8) / 12.24), over = top > side * 0.97 || W - side * 10.27 < 220;
    U = over ? top : side; OX = (W - U * COLS) / 2; OY = (V - U * (over ? 13.3 : 12.24)) / 2 + U * (over ? 1.2 : 0.14);
    const gap = OX - U * 0.14; sign = over ? { x: W / 2, y: OY - U * 1.24, w: U * 3.1 } : { x: gap / 2, y: 0, w: Math.min(gap - 20, U * 4.4) };
  }
  const X = (x) => OX + x * U, Y = (y) => OY + y * U;
  const ball = (v, x, y, k = 1) => { const n = U * 1.0 * k, im = BALL[sv.hue[v]]; if (im.naturalWidth) g.drawImage(im, X(x) - n / 2, Y(y) - n / 2, n, n); };
  function text(t, x, y, n, c = LINE, o = 0) { g.font = `${n}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (o) { g.lineWidth = o; g.strokeStyle = '#fff'; g.strokeText(t, x, y); } g.fillStyle = c; g.fillText(t, x, y); }
  /** 바뀌지 않는 바탕은 한 번만 그려 두고 붙여 씀 */
  function backdrop() {
    const d = cv.width / W, bx = X(-0.135), by = Y(-0.14), bw = U * 10.27, bh = U * 12.24; back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height;
    const q = back.getContext('2d'); q.setTransform(d, 0, 0, d, 0, 0); q.fillStyle = '#A9C79B'; q.fillRect(0, 0, W, V); q.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 60; i++) { q.beginPath(); q.arc((i * 137.5) % W, (i * 91.7) % V, 2 + i % 3, 0, 7); q.fill(); }
    q.beginPath(); q.roundRect(bx, by, bw, bh, U * 0.2); q.clip(); q.fillStyle = '#CDE5EE'; q.fillRect(bx, by, bw, bh); if (ART.bg.naturalWidth) q.drawImage(ART.bg, bx, by, bw, bh); else back.miss = true;
  }
  function draw(ts) {
    if (!back || back.miss) backdrop();
    g.drawImage(back, 0, 0, W, V);
    g.save(); if (shake > 0) g.translate(Math.sin(ts / 17) * shake * 14, 0);
    const bx = X(-0.135), by = Y(-0.14), bw = U * 10.27, bh = U * 12.24, L = cy(ROWS - 1) + 0.5;
    g.save(); g.beginPath(); g.roundRect(bx, by, bw, bh, U * 0.2); g.clip();
    if (s.g.length >= ROWS - 1) { g.strokeStyle = Math.floor(ts / 250) % 2 ? '#D9483B' : '#F0A79E'; g.lineWidth = Math.max(3, U * 0.09); g.setLineDash([U * 0.3, U * 0.22]); g.beginPath(); g.moveTo(X(0), Y(L)); g.lineTo(X(COLS), Y(L)); g.stroke(); g.setLineDash([]); } // 넘치기 직전 경고
    s.g.forEach((row, r) => row.forEach((v, c) => { if (v != null) ball(v, cx(s, r, c), cy(r) - slide); }));
    const pause = active && rest();
    if (show && active && !fly && !pause && (sv.shots || 0) < GUIDE) { // 점선 안내: 처음 GUIDE 번 쏠 때까지만, 벽에 한 번 튕긴 조금 뒤까지
      const p = trace(s, aim).path; let left = 8.5, off = (ts / 1000 * 1.6) % 0.55; g.fillStyle = '#EDBE78'; g.strokeStyle = '#8A5F3C'; g.lineWidth = Math.max(1.2, U * 0.035);
      for (let i = 1; i < p.length && left > 0; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], n = Math.hypot(bx - ax, by - ay); let d = off; for (; d < n && d < left; d += 0.55) { const k = d / n, m = i === 1 && d < 0.6; if (!m) { g.beginPath(); g.arc(X(ax + (bx - ax) * k), Y(ay + (by - ay) * k), U * 0.088, 0, 7); g.fill(); g.stroke(); } } off = d - n; left -= n; }
    }
    // 발사대 · 다음 구슬
    if (ART.arrow.naturalWidth) { const n = U * 280 / 89; g.save(); g.translate(X(SX - 0.02), Y(SY)); g.rotate(Math.PI / 2 - aim); g.drawImage(ART.arrow, -n / 2, -n / 2, n, n); g.restore(); }
    if (!fly) { ball(s.cur, SX - 0.02, SY); ball(s.next, 3.055, SY + 0.12, 0.72); } else ball(s.next, SX - 0.02, SY, 0.86);
    text('다음', X(3.055), Y(SY + 0.69), Math.max(11, U * 0.44), LINE, 0);
    if (fly) { let d = fly.d, i = 1; for (; i < fly.path.length - 1; i++) { const n = Math.hypot(fly.path[i][0] - fly.path[i - 1][0], fly.path[i][1] - fly.path[i - 1][1]); if (d < n) break; d -= n; } const [ax, ay] = fly.path[i - 1], [bx, by] = fly.path[i], k = Math.min(1, d / (Math.hypot(bx - ax, by - ay) || 1)); ball(fly.v, ax + (bx - ax) * k, ay + (by - ay) * k); }
    for (const b of bits) { if (b.pop) { const t = Math.max(0, b.t) / 0.22; g.globalAlpha = Math.max(0, 1 - t); ball(b.v, b.x, b.y, 1 + t * 0.6); g.globalAlpha = 1; } else ball(b.v, b.x, b.y); }
    if (pause) { g.fillStyle = 'rgba(74,50,34,.35)'; g.fillRect(bx, by, bw, bh); }
    for (const p of pops) if (p.t >= 0) { g.globalAlpha = Math.min(1, Math.max(0, (p.bad ? 1.6 : 1) - p.t) * 2); text(p.txt, Math.max(X(1), Math.min(X(9), X(p.x))), Y(Math.max(1, p.y - p.t)), Math.max(p.big ? 26 : 20, U * (p.big ? 1.15 : 0.8)), p.bad ? '#C2493E' : '#3F7A45', 6); } g.globalAlpha = 1;
    g.restore(); g.restore();
    if (ART.sign.naturalWidth) { const n = sign.w, h = n * 72 / 196; g.drawImage(ART.sign, sign.x - n / 2, sign.y, n, h); text(s.score.toLocaleString(), sign.x, sign.y + h * 0.47, h * 0.46); }
  }
  let lastSig = '', loaded = 0; const pics = [...Object.values(ART), ...BALL].filter((im) => im instanceof Image);
  function loop(ts) {
    if (loaded < pics.length) loaded = pics.filter((im) => im.complete).length;
    if (dead) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
    if (active) { if (keys.ArrowLeft) aim = Math.min(HI, aim + dt * 1.3); if (keys.ArrowRight) aim = Math.max(LO, aim - dt * 1.3); if (fly && (fly.d += SPEED * dt) >= fly.len) arrive(); }
    slide = Math.max(0, slide - dt * 6); shake = Math.max(0, shake - dt); for (const b of bits) { b.t += dt; if (!b.pop && b.t > 0) { b.vy += 34 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } } bits = bits.filter((b) => b.pop ? b.t < 0.22 : b.y < 14); for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < (p.bad ? 1.6 : 1));
    // 움직이는 것이 없으면 다시 그리지 않음
    const warn = s.g.length >= ROWS - 1 ? Math.floor(ts / 250) % 2 : -1, sig = `${aim}|${show}|${active}|${active && rest()}|${warn}|${s.cur},${s.next},${s.score}|${loaded}`;
    const moving = fly || bits.length || pops.length || slide > 0 || shake > 0 || (show && active && (sv.shots || 0) < GUIDE);
    if (moving || dirty || sig !== lastSig) { dirty = !!moving; lastSig = sig; draw(ts); }
  }
  const ro = watchSize(stage, layout); info(); layout(); raf = requestAnimationFrame(loop);
  window.__bub = { s, sv, trace: (a) => trace(s, a), busy: () => !!fly || rest(), at: (a, d = 5) => { const r = cv.getBoundingClientRect(); return [r.left + X(SX + Math.cos(a) * d), r.top + Y(SY - Math.sin(a) * d)]; }, box: () => [X(-0.13), Math.min(Y(-0.14), sign.y), X(10.13), Y(12.1)] };
  return {
    start() { active = true; save(); },
    snapshot: () => ({ score: s.score, cleared: false, at: sv.at }),
    stop() { active = false; show = false; save(); },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); },
  };
}
