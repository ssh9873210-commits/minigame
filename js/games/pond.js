// 🐻 연못 건너기: 떠다니는 통나무와 얼음을 밟고 앞으로 폴짝폴짝. 제한 시간 동안 가장 멀리 간 줄 수가 점수
// - 칸 폭 9, 앞으로는 끝없이. 눈밭(쉬는 곳) → 물 몇 줄 → 눈밭 … 갈수록 빨라지고 발판이 짧아짐
// - 물에 빠지거나 발판에 실려 화면 밖으로 나가면 마지막 눈밭에서 다시 (기록은 그대로)
// - 금 간 얼음은 오래 서 있으면 가라앉음. 발판 위치는 시드와 시간으로만 정해져 모두 같은 코스
import { pixelRatio, watchSize } from '../perf.js';
import { rng } from '../rng.js';

export const COLS = 9, HOP = 0.15, THIN = 1.6, SPLASH = 1.1, TOL = 0.22;
const REFORM = 3; // 가라앉은 얼음이 다시 떠오르는 시간(초)
const img = (n) => { const im = new Image(); im.src = new URL(`../../img/${n}.webp`, import.meta.url).href; return im; };
const SPR = { l: img('stair_l'), r: img('stair_r'), jl: img('stair_jl'), jr: img('stair_jr'), up: img('jump3'), fall: img('stair_fall') };

/** 줄 목록. 눈밭: { bank } · 물: { type, w, s(간격), n, P(한 바퀴), x0, v } */
export function course(seed, len = 320) {
  const r = rng(seed), rows = [{ bank: true }];
  let dir = r() < 0.5 ? 1 : -1, run = 0;
  while (rows.length < len) {
    const count = Math.min(6, 3 + Math.floor(run / 3)); run++;
    for (let i = 0; i < count; i++) {
      const k = Math.min(1, rows.length / 70), z = r();
      const type = rows.length > 10 && z < 0.12 + 0.2 * k ? 'thin' : z < 0.6 ? 'ice' : 'log';
      const w = type === 'log' ? 3.3 - 0.7 * k : type === 'ice' ? 2.2 - 0.4 * k : 1.9 - 0.2 * k;
      const s = w + 1.3 + 0.9 * k + r() * 0.8, n = Math.ceil(13.2 / s);
      rows.push({ type, w, s, n, P: n * s, x0: r() * n * s, v: dir * (0.95 + 1.15 * k + r() * 0.55) });
      dir = -dir; // 이웃한 줄은 항상 반대로 흘러서, 기다리면 꼭 길이 생김
    }
    rows.push({ bank: true });
  }
  return rows;
}
export const floeX = (row, i, t) => { const m = (row.x0 + i * row.s + row.v * t) % row.P; return (m < 0 ? m + row.P : m) - 2; };
/** 시각 t 에 x 에 발을 디딜 수 있는 발판 번호 (-1: 물) */
export function floeAt(row, x, t, gone = () => false) {
  for (let i = 0; i < row.n; i++) if (Math.abs(floeX(row, i, t) - x) <= row.w / 2 + TOL && !gone(i)) return i;
  return -1;
}

const LINE = '#4A3222';
export default function create(stage, ctx) {
  const rows = course(ctx.seed), KEY = ctx.storeKey ? ctx.storeKey + '_pond' : null;
  let sv = null; try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  let best = sv ? sv.best | 0 : 0, home = sv && rows[sv.home] && rows[sv.home].bank ? sv.home : 0;
  const save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify({ best, home })); } catch {} };

  stage.classList.add('g-pond');
  stage.innerHTML = `<canvas class="game"></canvas><div class="pd-tip">앞으로 버튼(↑ 키)을 눌러 폴짝! 통나무와 얼음을 밟아요</div>
    <div class="pd-btns"><button type="button" data-d="l" aria-label="왼쪽">◀</button><button type="button" data-d="u" aria-label="앞으로">▲</button><button type="button" data-d="r" aria-label="오른쪽">▶</button></div>`;
  const cv = stage.querySelector('canvas'), g = cv.getContext('2d'), tip = stage.querySelector('.pd-tip'), btns = stage.querySelector('.pd-btns');

  // 상태: 서 있기(stand) · 뛰는 중(hop) · 빠짐(splash)
  let row = home, x = COLS / 2, face = 1, on = -1, off = 0, phase = 'stand', hop = null, queued = null, sp = null, standT = 0, safe = 0;
  let active = false, dead = false, raf = 0, last = 0, cam = row, W = 0, H = 0, C = 40, ox = 0;
  const sunk = new Map(); // '줄:번호' → 다시 떠오르는 시각
  const goneAt = (R, t) => (i) => (sunk.get(R + ':' + i) || 0) > t;
  const now = () => ctx.elapsed() / 1000;

  function press(d) {
    if (!active) return;
    if (phase === 'hop') { queued = d; return; }
    if (phase !== 'stand') return;
    tip.classList.add('off');
    const to = { row, x }; if (d === 'u') to.row++; else { to.x += d === 'l' ? -1 : 1; face = d === 'l' ? -1 : 1; }
    if (!rows[to.row]) return;
    if (rows[to.row].bank) to.x = Math.max(0.5, Math.min(COLS - 0.5, to.x));
    hop = { x0: x, r0: row, x1: to.x, r1: to.row, t: 0, d }; phase = 'hop'; on = -1; ctx.sfx.tap();
  }
  function splash() {
    phase = 'splash'; sp = { x: Math.max(0.2, Math.min(COLS - 0.2, x)), row, t: 0 }; queued = null; on = -1; ctx.sfx.fall();
  }
  function land(t) {
    row = hop.r1; x = hop.x1; hop = null; standT = 0;
    const R = rows[row];
    if (R.bank) { on = -1; home = Math.max(home, row); }
    else { on = floeAt(R, x, t, goneAt(row, t)); if (on < 0) return splash(); off = x - floeX(R, on, t); off = Math.max(-R.w / 2 + 0.1, Math.min(R.w / 2 - 0.1, off)); }
    phase = 'stand';
    if (row > best) { best = row; ctx.setProgress(`🐾 ${best}줄`); if (R.bank) ctx.sfx.good(); }
    if (row === best || R.bank) save();
    if (queued) { const q = queued; queued = null; press(q); }
  }
  function step(dt, t) {
    if (phase === 'hop') { hop.t += dt; if (hop.t >= HOP) land(t); }
    else if (phase === 'splash') {
      sp.t += dt;
      if (sp.t >= SPLASH) { row = home; x = COLS / 2; face = 1; phase = 'stand'; on = -1; standT = 0; safe = 0.8; }
    } else if (on >= 0) {
      const R = rows[row]; x = floeX(R, on, t) + off; standT += dt;
      if (R.type === 'thin' && standT > THIN) { sunk.set(row + ':' + on, t + REFORM); return splash(); }
      if (x < -0.25 || x > COLS + 0.25) splash();
    }
    safe = Math.max(0, safe - dt);
    const target = phase === 'splash' ? sp.row : phase === 'hop' ? hop.r1 : row;
    cam += (target - cam) * Math.min(1, dt * 7);
  }

  // ---------- 그리기 ----------
  function layout() {
    const b = stage.getBoundingClientRect(), wide = b.width > b.height * 1.5;
    stage.classList.toggle('wide', wide);
    W = b.width; H = wide ? b.height : b.height - btns.offsetHeight;
    C = Math.min(W / COLS, H / (wide ? 7.5 : 7)); ox = (W - C * COLS) / 2;
    const dpr = pixelRatio();
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const X = (v) => ox + v * C, Y = (v) => H * 0.72 - (v - cam) * C; // 줄 v 의 가운데 높이
  const rr = (a, b, w, h, q) => { g.beginPath(); g.roundRect(a, b, w, h, q); };
  function drawFloe(R, v, i, t) {
    const cx = X(floeX(R, i, t)), w = R.w * C, h = C * 0.66;
    let cy = Y(v), al = 1;
    if (goneAt(v, t)(i)) return;
    const mine = row === v && on === i && phase === 'stand';
    if (mine) cy += C * 0.04;
    if (R.type === 'thin' && mine) { const q = standT / THIN; cy += q * C * 0.1; al = 1 - q * 0.35; }
    const shx = R.type === 'thin' && mine && standT > THIN * 0.45 ? Math.sin(t * 60) * C * 0.025 : 0;
    g.save(); g.translate(shx, 0); g.globalAlpha = al; g.lineWidth = Math.max(2, C * 0.05); g.strokeStyle = LINE;
    g.fillStyle = 'rgba(40,90,130,.22)'; rr(cx - w / 2, cy - h / 2 + C * 0.13, w, h, h * 0.45); g.fill();
    if (R.type === 'log') {
      g.fillStyle = '#B97F4B'; rr(cx - w / 2, cy - h / 2, w, h, h * 0.5); g.fill(); g.stroke();
      g.fillStyle = '#D8A46C'; rr(cx - w / 2 + h * 0.3, cy - h * 0.36, w - h * 0.75, h * 0.2, h * 0.1); g.fill();
      g.strokeStyle = '#8A5A33'; g.lineWidth = Math.max(1.5, C * 0.03);
      for (const q of [-0.2, 0.12]) { g.beginPath(); g.moveTo(cx + q * w - w * 0.12, cy + h * 0.16); g.lineTo(cx + q * w + w * 0.1, cy + h * 0.16); g.stroke(); }
      g.strokeStyle = LINE; g.lineWidth = Math.max(2, C * 0.045); g.fillStyle = '#EBC795'; g.beginPath(); g.ellipse(cx + w / 2 - h * 0.27, cy, h * 0.23, h * 0.44, 0, 0, 7); g.fill(); g.stroke();
      g.lineWidth = Math.max(1, C * 0.025); g.beginPath(); g.ellipse(cx + w / 2 - h * 0.27, cy, h * 0.1, h * 0.2, 0, 0, 7); g.stroke();
    } else {
      const thin = R.type === 'thin';
      g.fillStyle = thin ? '#B9DDEE' : '#F4FBFF'; rr(cx - w / 2, cy - h / 2, w, h, h * 0.34); g.fill(); g.strokeStyle = thin ? '#5E93B4' : LINE; g.stroke();
      g.fillStyle = thin ? 'rgba(255,255,255,.55)' : '#CFE8F4'; rr(cx - w / 2 + h * 0.14, cy + h * 0.18, w - h * 0.28, h * 0.2, h * 0.1); g.fill();
      if (thin) { // 금
        g.strokeStyle = '#3F7596'; g.lineWidth = Math.max(1.5, C * 0.035); g.beginPath();
        g.moveTo(cx - w * 0.3, cy - h * 0.3); g.lineTo(cx - w * 0.12, cy); g.lineTo(cx - w * 0.2, cy + h * 0.32); g.moveTo(cx - w * 0.12, cy); g.lineTo(cx + w * 0.12, cy - h * 0.08); g.lineTo(cx + w * 0.26, cy + h * 0.28); g.moveTo(cx + w * 0.12, cy - h * 0.08); g.lineTo(cx + w * 0.22, cy - h * 0.36); g.stroke();
      }
    }
    g.restore();
  }
  function pine(px, py, s) {
    g.lineWidth = Math.max(1.5, s * 0.05); g.strokeStyle = LINE; g.fillStyle = '#8A5A33'; g.fillRect(px - s * 0.07, py - s * 0.12, s * 0.14, s * 0.2);
    for (const [y0, w] of [[0.08, 0.42], [0.42, 0.33], [0.74, 0.23]]) { g.fillStyle = '#7FA36B'; g.beginPath(); g.moveTo(px - s * w, py - s * y0); g.lineTo(px + s * w, py - s * y0); g.lineTo(px, py - s * (y0 + 0.52)); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(px - s * 0.1, py - s * 1.04); g.lineTo(px + s * 0.1, py - s * 1.04); g.lineTo(px, py - s * 1.27); g.closePath(); g.fill();
  }
  function drawBank(v) {
    const y = Y(v);
    g.fillStyle = '#FFFFFF'; g.fillRect(X(0), y - C / 2, C * COLS, C);
    g.fillStyle = '#DCEAF2'; g.fillRect(X(0), y + C * 0.34, C * COLS, C * 0.16);
    g.strokeStyle = LINE; g.lineWidth = Math.max(2, C * 0.045);
    for (const q of [-0.5, 0.5]) { g.beginPath(); g.moveTo(X(0), y + q * C); g.lineTo(X(COLS), y + q * C); g.stroke(); }
    if (v) { // 몇 줄째인지 알려 주는 팻말
      g.fillStyle = '#8A5A33'; g.fillRect(X(1) - C * 0.05, y - C * 0.1, C * 0.1, C * 0.4);
      g.fillStyle = v <= best ? '#F6C85F' : '#FFF6DF'; rr(X(1) - C * 0.42, y - C * 0.4, C * 0.84, C * 0.44, C * 0.1); g.fill(); g.stroke();
      g.fillStyle = LINE; g.font = `${C * 0.36}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, X(1), y - C * 0.17);
    }
    pine(X(8.45), y + C * 0.3, C * 0.75);
  }
  function drawBear(t) {
    let px = x, v = row, im = face < 0 ? SPR.l : SPR.r, lift = 0, sq = 1, al = 1, rot = 0;
    if (phase === 'hop') { const q = Math.min(1, hop.t / HOP); px = hop.x0 + (hop.x1 - hop.x0) * q; v = hop.r0 + (hop.r1 - hop.r0) * q; lift = Math.sin(q * Math.PI) * 0.42; im = hop.d === 'u' ? SPR.up : face < 0 ? SPR.jl : SPR.jr; }
    else if (phase === 'splash') {
      px = sp.x; v = sp.row; const q = sp.t / SPLASH;
      g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, C * 0.06);
      for (const k of [0, 0.25]) { const z = q - k; if (z > 0) { g.globalAlpha = Math.max(0, 1 - z * 1.3); g.beginPath(); g.ellipse(X(px), Y(v) + C * 0.1, C * (0.3 + z), C * (0.12 + z * 0.4), 0, 0, 7); g.stroke(); } }
      g.fillStyle = '#EAF7FD'; for (let i = 0; i < 7; i++) { const a = -Math.PI * (i + 0.5) / 7, d = q * 1.7; g.globalAlpha = Math.max(0, 1 - q * 1.4); g.beginPath(); g.arc(X(px) + Math.cos(a) * d * C, Y(v) + (Math.sin(a) * d * 1.3 + d * d * 1.1) * C, C * 0.08, 0, 7); g.fill(); }
      g.globalAlpha = 1; im = SPR.fall; al = Math.max(0, 1 - q * 1.5); lift = -q * 0.5; rot = q * 0.5;
    } else sq = 1 + Math.sin(t * 5) * 0.015;
    if (safe > 0 && Math.floor(t * 9) % 2) al = 0.45;
    if (!im.complete || !im.naturalWidth) return;
    const h = C * 1.28, w = h * im.naturalWidth / im.naturalHeight, by = Y(v) + C * 0.24;
    if (lift > 0) { g.fillStyle = 'rgba(40,60,90,.2)'; g.beginPath(); g.ellipse(X(px), by, C * 0.3, C * 0.1, 0, 0, 7); g.fill(); }
    g.save(); g.globalAlpha = al; g.translate(X(px), by - lift * C); g.rotate(rot); g.scale(1, sq); g.drawImage(im, -w / 2, -h, w, h); g.restore();
  }
  function draw(t) {
    g.fillStyle = '#EEF5F8'; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(X(0), 0, C * COLS, H); g.clip();
    g.fillStyle = '#8CC4E0'; g.fillRect(X(0), 0, C * COLS, H);
    const v0 = Math.max(0, Math.floor(cam - H / C)), v1 = Math.min(rows.length - 1, Math.ceil(cam + H / C));
    for (let v = v1; v >= v0; v--) {
      const R = rows[v], y = Y(v); if (y < -C || y > H + C) continue;
      if (R.bank) { drawBank(v); continue; }
      if (v % 2) { g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(X(0), y - C / 2, C * COLS, C); }
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = Math.max(1.5, C * 0.035); g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const q = (((i * 2.7 + v * 1.3 + R.v * 0.35 * t) % 11) + 11) % 11 - 1; g.beginPath(); g.moveTo(X(q), y + C * 0.42); g.quadraticCurveTo(X(q + 0.25), y + C * 0.34, X(q + 0.5), y + C * 0.42); g.stroke(); }
      for (let i = 0; i < R.n; i++) drawFloe(R, v, i, t);
    }
    if (Y(0) + C / 2 < H) { g.fillStyle = '#fff'; g.fillRect(X(0), Y(0) + C / 2 - 1, C * COLS, H); }
    drawBear(t);
    g.restore();
    if (ox > 4) { // 넓은 화면: 양옆은 눈 덮인 숲
      g.strokeStyle = LINE; g.lineWidth = 4;
      for (const s of [0, 1]) {
        const a = s ? X(COLS) : 0; g.fillStyle = '#F7FBFD'; g.fillRect(a, 0, ox, H); g.beginPath(); g.moveTo(X(s * COLS), 0); g.lineTo(X(s * COLS), H); g.stroke();
        if (ox > C) for (let v = v0 - 1; v <= v1 + 1; v++) { const y = Y(v) + C * 0.3; if (((v * 7 + s * 3) % 4 + 4) % 4 < 2) pine(a + ox * (0.25 + (((v * 37 + s * 11) % 10 + 10) % 10) / 20), y, C * 0.85); g.strokeStyle = LINE; g.lineWidth = 4; }
      }
    }
  }
  function loop(ts) {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    let dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
    if (active) step(dt, now());
    draw(now());
  }
  const DIR = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', KeyA: 'l', KeyD: 'r', KeyW: 'u', Space: 'u', Numpad4: 'l', Numpad6: 'r', Numpad8: 'u' }; // e.code: 한글 상태에서도 자판 위치 그대로
  const onKey = (e) => { const d = DIR[e.key] || DIR[e.code]; if (!d) return; e.preventDefault(); if (!e.repeat) press(d); };
  btns.querySelectorAll('button').forEach((b) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(b.dataset.d); }); b.addEventListener('click', (e) => { if (e.detail === 0) press(b.dataset.d); }); });
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); press('u'); }); // 화면을 눌러도 앞으로
  window.addEventListener('keydown', onKey);
  const ro = watchSize(stage, layout); layout();
  ctx.setProgress(`🐾 ${best}줄`);
  raf = requestAnimationFrame(loop);
  window.__pond = { rows, press, now, get row() { return row; }, get x() { return x; }, get phase() { return phase; }, get best() { return best; }, get home() { return home; }, get on() { return on; }, get standT() { return standT; } };
  return {
    start() { active = true; },
    snapshot: () => ({ score: best, cleared: best > 0 }),
    stop() { active = false; save(); },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); },
  };
}
