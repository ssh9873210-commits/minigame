// 🔦 어두운 동굴 미로: 곰 둘레만 등불로 보이는 동굴에서 출구 찾기. 먼저 나간 순
// - 지나온 길에는 빛나는 발자국이 남고, 군데군데 빛나는 버섯이 길을 외우는 표지가 됨
// - 미로는 모두 같고, 방향만 학생마다 뒤집거나 돌림(8가지) → 길이·난이도는 똑같지만 옆 사람을 따라갈 수 없음
import { pixelRatio, watchSize } from '../perf.js';
import { rng } from '../rng.js';

export const N = 14, SPEED = 5.2, PATH = [40, 52]; // 한 변 칸 수 · 1초에 가는 칸 · 출구까지 최단 거리 범위
const LIGHT = 1.75, SEE = 3.2; // 등불 반지름(칸) · 발자국·버섯·출구 빛이 보이는 거리(칸)
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // 0 위 · 1 오른쪽 · 2 아래 · 3 왼쪽
const img = (n) => { const im = new Image(); im.src = new URL(`../../img/${n}.webp`, import.meta.url).href; return im; };
const SPR = { l: img('stair_l'), r: img('stair_r'), jl: img('stair_jl'), jr: img('stair_jr') };

export function dist(open, from) {
  const d = Array(N * N).fill(-1), q = [from]; d[from] = 0;
  for (const c of q) for (let k = 0; k < 4; k++) if (open[c] >> k & 1) { const e = c + DX[k] + DY[k] * N; if (d[e] < 0) { d[e] = d[c] + 1; q.push(e); } }
  return d;
}
/** 같은 시드 → 같은 미로. open[칸] = 열린 방향 비트, start(모서리), exit(막다른 끝), mush: [{ c, k(색) }] */
export function makeCave(seed) {
  const r = rng(seed);
  for (let t = 0; ; t++) {
    const open = Array(N * N).fill(0), seen = Array(N * N).fill(false), st = [0]; seen[0] = true;
    const link = (c, k) => { open[c] |= 1 << k; open[c + DX[k] + DY[k] * N] |= 1 << (k + 2) % 4; };
    const nb = (c) => [0, 1, 2, 3].filter((k) => { const x = c % N + DX[k], y = (c / N | 0) + DY[k]; return x >= 0 && y >= 0 && x < N && y < N; });
    while (st.length) { // 가끔 중간에서 가지를 뻗어 갈림길을 늘림
      const i = r() < 0.3 ? Math.floor(r() * st.length) : st.length - 1, c = st[i], o = nb(c).filter((k) => !seen[c + DX[k] + DY[k] * N]);
      if (!o.length) { st.splice(i, 1); continue; }
      const k = o[Math.floor(r() * o.length)], e = c + DX[k] + DY[k] * N; link(c, k); seen[e] = true; st.push(e);
    }
    const ends = () => open.map((v, c) => c).filter((c) => [1, 2, 4, 8].includes(open[c]));
    for (const c of ends()) if (c && r() < 0.14) { const o = nb(c).filter((k) => !(open[c] >> k & 1)); if (o.length) link(c, o[Math.floor(r() * o.length)]); } // 막다른 길 몇 개는 뚫어 줌
    const d = dist(open, 0), far = ends().filter((c) => d[c] >= PATH[0] && d[c] <= PATH[1] && c % N + (c / N | 0) >= N);
    if (!far.length && t < 6000) continue;
    const exit = far.length ? far[Math.floor(r() * far.length)] : d.indexOf(Math.max(...d));
    const mush = [];
    for (let i = 0; i < 400 && mush.length < 16; i++) { const c = Math.floor(r() * N * N); if (c && c !== exit && mush.every((m) => Math.abs(m.c % N - c % N) + Math.abs((m.c / N | 0) - (c / N | 0)) > 2)) mush.push({ c, k: mush.length % 4 }); }
    return { open, start: 0, exit, mush };
  }
}
/** 미로를 뒤집기·돌리기 (s: 0~7) */
export function turn(m, s) {
  const p = (x, y) => { if (s & 1) x = N - 1 - x; if (s & 2) y = N - 1 - y; return s & 4 ? [y, x] : [x, y]; };
  const at = (c) => { const [x, y] = p(c % N, c / N | 0); return y * N + x; };
  const dir = [0, 1, 2, 3].map((k) => { let a = DX[k], b = DY[k]; if (s & 1) a = -a; if (s & 2) b = -b; if (s & 4) [a, b] = [b, a]; return [0, 1, 2, 3].find((q) => DX[q] === a && DY[q] === b); });
  const open = Array(N * N).fill(0);
  m.open.forEach((v, c) => { for (let k = 0; k < 4; k++) if (v >> k & 1) open[at(c)] |= 1 << dir[k]; });
  return { open, start: at(m.start), exit: at(m.exit), mush: m.mush.map((o) => ({ c: at(o.c), k: o.k })) };
}

const LINE = '#4A3222', MUSH = [['#8FE3D0', '143,227,208'], ['#F7B7D2', '247,183,210'], ['#FFD979', '255,217,121'], ['#B9B4F5', '185,180,245']];
export default function create(stage, ctx) {
  const KEY = ctx.storeKey ? ctx.storeKey + '_cave' : null;
  let sv = null; try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  const spin = sv ? sv.spin : Math.floor(Math.random() * 8), m = turn(makeCave(ctx.seed), spin);
  let cell = sv ? sv.cell : m.start;
  const seen = new Set(sv ? sv.seen : [cell]);
  const save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify({ spin, cell, seen: [...seen] })); } catch {} };

  stage.classList.add('g-cave');
  stage.innerHTML = `<canvas class="game"></canvas><div class="cv-tip">방향 버튼을 꾹 누르면 계속 걸어가요</div>
    <div class="cv-pad" aria-label="방향 버튼">${['▲', '▶', '▼', '◀'].map((t, k) => `<i data-k="${k}">${t}</i>`).join('')}</div>`;
  const cv = stage.querySelector('canvas'), g = cv.getContext('2d'), tip = stage.querySelector('.cv-tip'), pad = stage.querySelector('.cv-pad'), arrows = [...pad.children];
  let W = 0, H = 0, C = 60, to = -1, prog = 0, face = 1, active = false, dead = false, won = 0, raf = 0, last = 0, lastDir = -1;
  const px = () => cell % N + (to < 0 ? 0 : (to % N - cell % N) * prog), py = () => (cell / N | 0) + (to < 0 ? 0 : ((to / N | 0) - (cell / N | 0)) * prog);
  let camX = px(), camY = py();

  // ---------- 조작: 키보드(누른 순서) · 방향판 · 화면 누르고 있기 ----------
  const keys = []; let want = []; // want: 손가락이 가리키는 방향 [먼저, 다음]
  function pick(from) {
    const all = [...keys].reverse().concat(want);
    const ok = all.filter((k) => m.open[from] >> k & 1);
    return ok.length ? (ok[0] === (lastDir + 2) % 4 && ok[0] !== all[0] ? -1 : ok[0]) : -1; // 막혔다고 저절로 되돌아가지는 않음
  }
  function aim(dx, dy, dz) {
    if (Math.hypot(dx, dy) < dz) return [];
    const h = dx > 0 ? 1 : 3, v = dy > 0 ? 2 : 0, a = Math.abs(dx), b = Math.abs(dy);
    return a > b ? (b > a * 0.45 ? [h, v] : [h]) : (a > b * 0.45 ? [v, h] : [v]);
  }
  let tap = false; // 짧게 톡 눌러도 한 칸은 가도록
  let tapDir = -1;
  const setWant = (w, down) => { want = w; if (down && w.length) { tap = true; tapDir = w[0]; } arrows.forEach((a, k) => a.classList.toggle('on', w[0] === k)); if (w.length && active) tip.classList.add('off'); };
  const hold = (el, f) => {
    let id = null;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch {} setWant(f(e), true); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id) setWant(f(e)); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { if (e.pointerId === id) { id = null; setWant([]); } });
  };
  hold(pad, (e) => { const b = pad.getBoundingClientRect(); return aim(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2, b.width * 0.06); });
  hold(cv, (e) => { const b = cv.getBoundingClientRect(); return aim(e.clientX - b.left - W / 2 - (px() - camX) * C, e.clientY - b.top - H / 2 - (py() - camY) * C, C * 0.3); });
  const KD = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3, Numpad8: 0, Numpad6: 1, Numpad2: 2, Numpad4: 3 }; // e.code: 한글 상태에서도 자판 위치 그대로
  const onDown = (e) => { const k = KD[e.key] ?? KD[e.code]; if (k == null) return; e.preventDefault(); if (!e.repeat && !keys.includes(k)) { keys.push(k); tap = true; tapDir = k; if (active) tip.classList.add('off'); } };
  const onUp = (e) => { const i = keys.indexOf(KD[e.key] ?? KD[e.code]); if (i >= 0) keys.splice(i, 1); };
  const clear = () => { keys.length = 0; setWant([]); };
  window.addEventListener('keydown', onDown); window.addEventListener('keyup', onUp); window.addEventListener('blur', clear);

  function next() {
    let k = pick(cell);
    if (k < 0 && tap && m.open[cell] >> tapDir & 1) k = tapDir;
    tap = false;
    if (k < 0) { to = -1; prog = 0; return; }
    lastDir = k; to = cell + DX[k] + DY[k] * N; if (DX[k]) face = DX[k];
  }
  const result = () => ({ score: cell === m.exit ? 1 : 0, cleared: cell === m.exit });
  function step(dt) {
    if (to < 0) { next(); if (to < 0) return; }
    else if (tap && (tapDir + 2) % 4 === lastDir) { const c = cell; cell = to; to = c; prog = 1 - prog; lastDir = tapDir; if (DX[tapDir]) face = DX[tapDir]; tap = false; } // 가던 길 바로 돌아서기
    prog += dt * SPEED;
    while (prog >= 1) {
      cell = to; prog -= 1; seen.add(cell); save();
      if (cell === m.exit) { to = -1; prog = 0; active = false; won = performance.now(); clear(); ctx.sfx.good(); ctx.finish(result()); return; }
      next(); if (to < 0) { prog = 0; return; }
    }
  }

  // ---------- 그리기 ----------
  function layout() {
    const b = stage.getBoundingClientRect(); stage.classList.toggle('wide', b.width > b.height * 1.15);
    W = b.width; H = stage.classList.contains('wide') ? b.height : b.height - pad.offsetHeight - 20;
    C = Math.max(46, Math.min(150, Math.min(W, H) / 5));
    const dpr = pixelRatio();
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const X = (v) => W / 2 + (v - camX) * C, Y = (v) => H / 2 + (v - camY) * C;
  const hash = (a) => { const s = Math.sin(a * 91.7) * 4375.5; return s - Math.floor(s); };
  function glow(x, y, r, rgb, a) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  function mushroom(c, k) {
    const x = X(c % N) - C * 0.2, y = Y(c / N | 0) - C * 0.08;
    g.lineWidth = Math.max(1.5, C * 0.022); g.strokeStyle = LINE;
    for (const [dx, q] of [[0, 1], [0.13, 0.7]]) {
      g.fillStyle = '#FFF6DF'; g.beginPath(); g.roundRect(x + dx * C - 0.03 * C * q, y - 0.1 * C * q, 0.06 * C * q, 0.13 * C * q, 0.02 * C); g.fill(); g.stroke();
      g.fillStyle = MUSH[k][0]; g.beginPath(); g.arc(x + dx * C, y - 0.09 * C * q, 0.1 * C * q, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    }
  }
  function draw(ts) {
    const bx = px(), by = py(), wide = won ? Math.min(1, (ts - won) / 600) : 0;
    // 불빛이 닿는 곳만 그림: 그 밖은 어차피 완전히 어두움
    const fx = X(bx), R = C * (LIGHT + Math.sin(ts / 260) * 0.03 + wide * 14), lx = Math.max(0, fx - R), ly = Math.max(0, Y(by) - R), lw = Math.min(W, fx + R) - lx, lh = Math.min(H, Y(by) + R) - ly;
    g.fillStyle = 'rgb(18,13,30)'; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(lx, ly, lw, lh); g.clip();
    g.fillStyle = '#7A6558'; g.fillRect(lx, ly, lw, lh);
    const rc = R / C + 1, x0 = Math.max(0, Math.floor(Math.max(bx - rc, camX - W / 2 / C - 1))), x1 = Math.min(N - 1, Math.ceil(Math.min(bx + rc, camX + W / 2 / C + 1))), y0 = Math.max(0, Math.floor(Math.max(by - rc, camY - H / 2 / C - 1))), y1 = Math.min(N - 1, Math.ceil(Math.min(by + rc, camY + H / 2 / C + 1)));
    // 바위 결
    g.fillStyle = '#6B574C'; for (let y = y0 - 1; y <= y1; y++) for (let x = x0 - 1; x <= x1; x++) { const h = hash(x * 31 + y * 17 + 5); g.beginPath(); g.ellipse(X(x + 0.5), Y(y + 0.5), C * (0.07 + h * 0.08), C * (0.05 + h * 0.04), h * 3, 0, 7); g.fill(); }
    // 굴: 굵은 선으로 잇고 테두리 → 바닥
    g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const o = m.open[y * N + x]; if (o & 2) { g.moveTo(X(x), Y(y)); g.lineTo(X(x + 1), Y(y)); } if (o & 4) { g.moveTo(X(x), Y(y)); g.lineTo(X(x), Y(y + 1)); } if (x === x0 && o & 8) { g.moveTo(X(x - 1), Y(y)); g.lineTo(X(x), Y(y)); } if (y === y0 && o & 1) { g.moveTo(X(x), Y(y - 1)); g.lineTo(X(x), Y(y)); } }
    g.strokeStyle = LINE; g.lineWidth = C * 0.72; g.stroke(); g.strokeStyle = '#C9B08F'; g.lineWidth = C * 0.66; g.stroke(); g.strokeStyle = '#DCC7A6'; g.lineWidth = C * 0.5; g.stroke();
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const h = hash(x * 13 + y * 57); if (h < 0.5) { g.fillStyle = '#BFA583'; g.beginPath(); g.ellipse(X(x + (h - 0.25) * 0.6), Y(y + 0.17), C * 0.035, C * 0.022, 0, 0, 7); g.fill(); } }
    for (const o of m.mush) mushroom(o.c, o.k);
    // 출구: 바깥 빛이 드는 문
    const ex = X(m.exit % N), ey = Y(m.exit / N | 0);
    g.strokeStyle = LINE; g.lineWidth = Math.max(2, C * 0.035); g.fillStyle = '#9C8878'; g.beginPath(); g.moveTo(ex - C * 0.29, ey + C * 0.27); g.lineTo(ex - C * 0.29, ey - C * 0.08); g.arc(ex, ey - C * 0.08, C * 0.29, Math.PI, 0); g.lineTo(ex + C * 0.29, ey + C * 0.27); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#BFE6F5'; g.beginPath(); g.moveTo(ex - C * 0.2, ey + C * 0.27); g.lineTo(ex - C * 0.2, ey - C * 0.06); g.arc(ex, ey - C * 0.06, C * 0.2, Math.PI, 0); g.lineTo(ex + C * 0.2, ey + C * 0.27); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey + C * 0.23, C * 0.18, C * 0.06, 0, 0, 7); g.fill();
    // 곰
    const moving = to >= 0, swing = moving && Math.floor((prog + (cell % 2)) * 2) % 2, im = face < 0 ? (swing ? SPR.jl : SPR.l) : (swing ? SPR.jr : SPR.r);
    const fy = Y(by) + C * 0.27, bh = C * 0.74, hop = moving ? Math.abs(Math.sin(prog * Math.PI * 2)) * C * 0.04 : 0;
    g.fillStyle = 'rgba(74,50,34,.25)'; g.beginPath(); g.ellipse(fx, fy, C * 0.2, C * 0.06, 0, 0, 7); g.fill();
    if (im.complete && im.naturalWidth) { const w = bh * im.naturalWidth / im.naturalHeight; g.drawImage(im, fx - w / 2, fy - bh + C * 0.02 - hop, w, bh); }
    // 어둠
    const q = g.createRadialGradient(fx, Y(by), 0, fx, Y(by), R);
    q.addColorStop(0, 'rgba(255,196,96,.10)'); q.addColorStop(0.5, 'rgba(60,34,30,.18)'); q.addColorStop(0.82, 'rgba(22,16,34,.86)'); q.addColorStop(1, 'rgb(18,13,30)');
    g.restore(); g.fillStyle = q; g.fillRect(lx - 3, ly - 3, lw + 6, lh + 6); // 잘린 가장자리까지 덮음
    // 어둠 속에서도 보이는 빛 (기기 크기와 상관없이 같은 거리까지만)
    const vis = (c) => { const d = Math.hypot(c % N - bx, (c / N | 0) - by); return Math.max(0, Math.min(1, (SEE - d) / 0.8)); };
    for (const c of seen) { const a = vis(c); if (!a || c === cell) continue; g.fillStyle = `rgba(255,214,120,${0.55 * a})`; const x = X(c % N), y = Y(c / N | 0) + C * 0.12; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * C * 0.06, y + s * C * 0.035, C * 0.034, C * 0.045, 0, 0, 7); g.fill(); } }
    for (const o of m.mush) { const a = vis(o.c); if (a) { glow(X(o.c % N) - C * 0.15, Y(o.c / N | 0) - C * 0.14, C * 0.34, MUSH[o.k][1], 0.6 * a); } }
    const ea = vis(m.exit); if (ea) glow(ex, ey, C * (0.8 + Math.sin(ts / 300) * 0.06), '214,242,255', 0.75 * ea);
  }
  function loop(ts) {
    if (dead) return; raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
    if (active) step(dt);
    const e = Math.min(1, dt * 9); camX += (px() - camX) * e; camY += (py() - camY) * e;
    draw(ts);
  }
  const ro = watchSize(stage, layout); layout();
  raf = requestAnimationFrame(loop);
  window.__cave = { m, spin, seen, dist, N, get cell() { return cell; }, get to() { return to; } };
  return {
    start() { if (cell === m.exit) { ctx.finish(result()); return; } tap = false; active = true; save(); },
    snapshot: result,
    stop() { active = false; clear(); },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', clear); },
  };
}
