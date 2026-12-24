// 풍선 곰 날기: 누르고 있으면 올라가고, 떼면 내려가며 오른쪽으로 날아감. 위 고드름·아래 얼음 가시를 피해 최대한 멀리
// 부딪히면 그 자리에서 피격 모션 → 잠깐 느려지고 깜빡이는 동안 무적 → 계속 비행. 땅에 떨어지면 그 자리에서 다시 생겨남
// 점수 = 제한 시간 동안 날아간 거리
import { rng } from '../rng.js';

const N = 400;                 // 장애물 수 (시간 안에 다 지날 수 없을 만큼)
const M_PER_U = 5;             // 화면 높이 1칸 = 5m
// 곰 그림 (img/fly: 상승 r1~r4 · 하강 f1~f4). y = 곰 몸통 가운데
const SH = 0.22;                     // 그림 높이 (화면 높이 대비)
const AX = 0.42, AY = 0.72;          // 그림 안에서 곰 몸통 가운데 위치
const R = 0.032;                     // 곰 몸통 반지름 (부딪힘 판정, 그림보다 작게)
const BY = 0.112, BX = 0.026, BR = 0.028; // 풍선 다발: 곰 위 BY, 오른쪽 BX, 반지름 BR
const HIT_ANIM = 1.2, INV = 2.4, STUN = 0.45, SLOW = 1.8; // 피격 모션 · 무적 · 조종 못 하는 시간 · 느려졌다 회복하는 시간(초)
const SPR = { r: [1, 2, 3, 4].map((i) => sprite('r' + i)), f: [1, 2, 3, 4].map((i) => sprite('f' + i)), h: [1, 2, 3, 4, 5, 6].map((i) => sprite('h' + i)) };
function sprite(n) { const im = new Image(); im.src = new URL(`../../img/fly/${n}.webp`, import.meta.url).href; return im; }
const CEIL = 0.03, GROUND = 0.93; // 천장(눈 덮인 얼음 지붕) · 땅(눈밭)
// 오르내림은 부드럽게: 힘(가속)을 작게, 최고 속도도 낮게
const GRAV = 1.35, LIFT = 2.95, VUP = -0.72, VDOWN = 0.8;
const speedAt = (t) => Math.min(0.8, 0.42 + 0.006 * t); // 1칸/초 (한 번 날기 시작한 뒤 시간)

/** 같은 시드 → 같은 코스. 장애물마다 위 고드름 다발(top)·아래 얼음 가시 다발(bot)
 *  spike: { cx, hw(밑동 반폭), tip(끝 높이) } — 끝이 뾰족한 삼각형으로 부딪힘 판정 */
export function course(seed) {
  const r = rng(seed), obs = [];
  let x = 2.2, c = 0.5;
  const cluster = (ox, base, tip, dir) => {
    const L = (tip - base) * dir, list = [{ cx: ox, hw: 0.062 + r() * 0.014, tip }];
    for (const side of [-1, 1]) {
      const n = 2 + (r() < 0.4 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const f = [0.5 + r() * 0.3, 0.28 + r() * 0.2, 0.15 + r() * 0.12][k];
        list.push({ cx: ox + side * (0.045 + k * 0.034 + r() * 0.014), hw: [0.036, 0.028, 0.02][k] + r() * 0.01, tip: base + dir * L * f });
      }
    }
    return list;
  };
  for (let i = 0; i < N; i++) {
    const k = Math.min(1, i / 45);                       // 45개째까지 점점 어려워짐
    const gap = 0.45 - 0.11 * k + (r() - 0.5) * 0.04;     // 위아래 가장 긴 가시 끝 사이 높이
    const lo = CEIL + gap / 2 + 0.13, hi = GROUND - gap / 2 - 0.13, sw = 0.1 + 0.17 * k;
    c = Math.max(lo, Math.min(hi, c + (r() * 2 - 1) * sw));
    const bx = x + (r() - 0.5) * 0.14;                    // 아래 다발은 살짝 어긋나게
    obs.push({ x, c, top: cluster(x, CEIL, c - gap / 2, 1), bot: cluster(bx, GROUND, c + gap / 2, -1), x0: Math.min(x, bx) - 0.2, x1: Math.max(x, bx) + 0.2 });
    x += 1.1 - 0.3 * k + r() * 0.16;
  }
  return obs;
}
// 원(곰 몸통·풍선 다발)과 가시 삼각형이 닿았나
function triHit(px, py, rad, ax, ay, bx, by, cx, cy) {
  const sgn = (x1, y1, x2, y2, x3, y3) => (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
  const d1 = sgn(px, py, ax, ay, bx, by), d2 = sgn(px, py, bx, by, cx, cy), d3 = sgn(px, py, cx, cy, ax, ay);
  if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) return true; // 안쪽
  const seg = (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - x1 - t * dx, py - y1 - t * dy); };
  return seg(ax, ay, bx, by) < rad || seg(bx, by, cx, cy) < rad || seg(cx, cy, ax, ay) < rad;
}
/** 곰이 (x, y)에 있을 때 부딪혔나 */
export function hitAt(obs, x, y) { // 0: 안 닿음 · 1: 위 고드름 · 2: 아래 얼음 가시
  const circles = [[x, y, R], [x + BX, y - BY, BR]];
  for (const o of obs) {
    if (o.x0 > x + 0.1) break;
    if (o.x1 < x - 0.1) continue;
    for (const [cx, cy, rad] of circles) {
      for (const sp of o.top) if (triHit(cx, cy, rad, sp.cx - sp.hw * 0.75, CEIL, sp.cx + sp.hw * 0.75, CEIL, sp.cx, sp.tip)) return 1;
      for (const sp of o.bot) if (triHit(cx, cy, rad, sp.cx - sp.hw * 0.75, GROUND, sp.cx + sp.hw * 0.75, GROUND, sp.cx, sp.tip)) return 2;
    }
  }
  return 0;
}
/** 천장에 닿으면 막힘, 땅에 닿으면 떨어짐 */
export const ceilY = () => CEIL + BY + BR, fellAt = (y) => y + R * 1.2 > GROUND;
export const PHYS = { GRAV, LIFT, VUP, VDOWN, speedAt, HIT_ANIM, INV, STUN, SLOW };

export default function create(stage, ctx) {
  const obs = course(ctx.seed);
  const KEY = ctx.storeKey ? ctx.storeKey + '_fly' : null;
  let saved = null; // 새로고침: 날아간 거리·비행 시간·부딪힌 횟수 이어서
  try { saved = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  stage.classList.add('g-fly');
  const cv = document.createElement('canvas'); cv.className = 'g-canvas';
  const hud = document.createElement('div'); hud.className = 'fl-hud';
  const tip = document.createElement('div'); tip.className = 'fl-tip'; tip.textContent = '누르고 있으면 올라가요! 🎈';
  stage.append(cv, hud, tip);
  const g = cv.getContext('2d');
  let W = 0, H = 0, U = 0, oy = 0, bx = 0, dpr = 1, bg = null;
  function layout() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = stage.clientWidth; H = stage.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
    U = Math.min(H, W / 1.2); oy = (H - U) / 2; bx = Math.min(W * 0.24, U * 0.55);
    tip.style.top = (oy + U * 0.72) + 'px';
    bg = null;
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  // 상태: ready(처음 한 번, 눌러서 출발) → fly ⇄ (땅에 떨어지면) respawn
  let phase = 'ready', x = saved ? saved.x || 0 : 0, y = 0.5, vy = 0, tFly = saved ? saved.t || 0 : 0, hold = false, active = false, dead = false, raf = 0, last = 0;
  let hits = saved ? saved.h || 0 : 0, falls = saved ? saved.f || 0 : 0, hitT = 99, inv = saved && saved.x ? INV : 0, slowT = 99, respT = 0, lastSave = 0;
  const flakes = Array.from({ length: 36 }, (_, i) => ({ x: (i * 0.137) % 1, y: (i * 0.291) % 1, s: 0.004 + (i % 4) * 0.0018, v: 0.03 + (i % 5) * 0.012 }));
  const dist = () => Math.floor(x * M_PER_U);
  const save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify({ x, t: tFly, h: hits, f: falls })); } catch {} };
  window.__fly = { obs, get x() { return x; }, get y() { return y; }, get vy() { return vy; }, get best() { return dist(); }, get phase() { return phase; }, get hits() { return hits; }, get falls() { return falls; }, get inv() { return inv; }, set hold(v) { press(v); } };
  if (saved && saved.x) tip.textContent = '이어서 날아요! 누르면 출발 🎈';

  function press(v) {
    hold = v;
    if (v && active && phase === 'ready') { phase = 'fly'; vy = -0.3; tip.classList.add('off'); ctx.sfx.tap(); }
  }
  function shake() { stage.classList.remove('fl-shake'); void stage.offsetWidth; stage.classList.add('fl-shake'); setTimeout(() => stage.classList.remove('fl-shake'), 320); }
  function hit(kind) { // 그 자리에서 피격: 튕겨 나고, 느려지고, 무적
    hits++; hitT = 0; slowT = 0; inv = INV; vy = kind === 1 ? 0.35 : -0.4; shake(); ctx.sfx.bad(); save();
  }
  function fall() { // 땅에 떨어짐: 잠깐 뒤 같은 자리 위쪽에서 다시 생겨남
    falls++; phase = 'respawn'; respT = 0; vy = 0.2; hitT = 99; shake(); ctx.sfx.fall(); save();
  }
  const speedK = () => 1 - 0.7 * Math.max(0, 1 - slowT / SLOW); // 부딪힌 직후 30% 속도 → 서서히 회복

  function step(dt) {
    hitT += dt; slowT += dt; inv = Math.max(0, inv - dt);
    if (phase === 'fly') {
      tFly += dt;
      const lift = hold && hitT > STUN ? -LIFT : 0; // 부딪힌 직후 잠깐은 조종이 안 됨
      vy += (lift + GRAV) * dt; vy = Math.max(VUP, Math.min(VDOWN, vy));
      y += vy * dt; x += speedAt(tFly) * speedK() * dt;
      if (y < ceilY()) { y = ceilY(); vy = Math.max(0, vy); } // 천장은 막힘
      if (fellAt(y)) return fall();
      if (!inv) { const k = hitAt(obs, x, y); if (k) hit(k); }
      if (performance.now() - lastSave > 1000) { lastSave = performance.now(); save(); }
    } else if (phase === 'respawn') {
      respT += dt;
      if (respT < 0.55) { vy = Math.min(1.2, vy + 3 * dt); y += vy * dt; }
      else { y = 0.45 + Math.sin(respT * 7) * 0.008; vy = 0; }
      if (respT > 1.35) { phase = 'fly'; vy = -0.25; inv = INV; slowT = 0; }
    } else if (phase === 'ready') {
      y = 0.5 + Math.sin(performance.now() / 380) * 0.015;
    }
  }

  // ---------- 그리기 ----------
  const X = (wx) => bx + (wx - x) * U, Y = (wy) => oy + wy * U;
  function drawBg() {
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
    const b = bg.getContext('2d'); b.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = b.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#CFE6F2'); sky.addColorStop(0.7, '#F3EEDC'); sky.addColorStop(1, '#FFF6E4');
    b.fillStyle = sky; b.fillRect(0, 0, W, H);
    b.fillStyle = 'rgba(255,250,240,.75)';
    for (let i = 0; i < 5; i++) { const cx = W * (0.1 + i * 0.22), cy = oy + U * (0.12 + (i % 2) * 0.1); for (const [dx, dy, rr] of [[0, 0, 0.05], [0.05, 0.01, 0.04], [-0.05, 0.015, 0.035]]) { b.beginPath(); b.arc(cx + dx * U, cy + dy * U, rr * U, 0, 7); b.fill(); } }
    return bg;
  }
  function hills(par, col, base, amp, per) {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    const off = (x * U * par) % (per * U);
    for (let sx = -per * U; sx <= W + per * U; sx += 8) { const wx = sx + off; g.lineTo(sx, Y(base) - Math.sin((wx / (per * U)) * Math.PI * 2) * amp * U - Math.sin((wx / (per * U * 0.43)) * Math.PI * 2) * amp * 0.35 * U); }
    g.lineTo(W, H); g.closePath(); g.fill();
  }
  const OUT = '#4A3222', ICE_LINE = '#6E9DBA';
  // 얼음 가시 하나 (dir 1: 천장에서 아래로 · -1: 땅에서 위로). 밑동이 넓고 끝으로 갈수록 가늘게
  function spike(sp, base, dir) {
    const cx = X(sp.cx), hw = sp.hw * U, b = Y(base) - dir * 0.03 * U, t = Y(sp.tip), L = t - b;
    const wob = (sp.cx * 97) % 1, ridge = cx + hw * (0.12 - wob * 0.2);
    const lx = (f) => cx - hw * (1 - f) * (0.9 + 0.1 * Math.sin(f * 9 + wob * 6)); // 살짝 울퉁불퉁한 옆면
    const rx = (f) => cx + hw * (1 - f) * (0.9 + 0.1 * Math.cos(f * 8 + wob * 5));
    const F = [0, 0.2, 0.4, 0.6, 0.8];
    // 왼쪽 밝은 면
    g.beginPath(); g.moveTo(lx(0), b); for (const f of F) g.lineTo(lx(f), b + L * f); g.lineTo(cx, t); g.lineTo(ridge, b); g.closePath();
    g.fillStyle = 'rgba(232,246,252,.97)'; g.fill();
    // 오른쪽 그늘 면
    g.beginPath(); g.moveTo(ridge, b); g.lineTo(cx, t); for (const f of [...F].reverse()) g.lineTo(rx(f), b + L * f); g.closePath();
    const gr = g.createLinearGradient(0, b, 0, t); gr.addColorStop(0, 'rgba(160,205,228,.96)'); gr.addColorStop(1, 'rgba(190,224,240,.96)');
    g.fillStyle = gr; g.fill();
    // 테두리
    g.beginPath(); g.moveTo(lx(0), b); for (const f of F) g.lineTo(lx(f), b + L * f); g.lineTo(cx, t); for (const f of [...F].reverse()) g.lineTo(rx(f), b + L * f);
    g.strokeStyle = ICE_LINE; g.lineWidth = Math.max(1.4, U * 0.0042); g.lineJoin = 'round'; g.stroke();
    // 가운데 능선 + 빛 반사
    g.strokeStyle = 'rgba(110,157,186,.6)'; g.lineWidth = Math.max(1, U * 0.0028);
    g.beginPath(); g.moveTo(ridge, b); g.lineTo(cx, t); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = Math.max(1.5, U * 0.005);
    g.beginPath(); g.moveTo(cx - hw * 0.55, b + L * 0.08); g.lineTo(cx - hw * 0.22, b + L * 0.55); g.stroke();
  }
  function sparkle(px, py, s) {
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath();
    g.moveTo(px, py - s); g.quadraticCurveTo(px, py, px + s, py); g.quadraticCurveTo(px, py, px, py + s); g.quadraticCurveTo(px, py, px - s, py); g.quadraticCurveTo(px, py, px, py - s); g.fill();
  }
  function snowMound(list, base, dir) { // 다발 밑동을 덮는 눈 (땅: 둥근 눈 더미 · 천장: 녹아 맺힌 눈)
    const xs = list.map((sp) => [X(sp.cx - sp.hw), X(sp.cx + sp.hw)]).flat(), l = Math.min(...xs) - 0.02 * U, r = Math.max(...xs) + 0.02 * U, yb = Y(base);
    g.fillStyle = '#FBFDFE'; g.strokeStyle = 'rgba(110,157,186,.55)'; g.lineWidth = Math.max(1.2, U * 0.0035);
    g.beginPath();
    if (dir < 0) { g.moveTo(l, yb + 3); g.bezierCurveTo(l + (r - l) * 0.2, yb - 0.045 * U, l + (r - l) * 0.8, yb - 0.05 * U, r, yb + 3); }
    else { g.moveTo(l, yb - 2); g.bezierCurveTo(l + (r - l) * 0.25, yb + 0.035 * U, l + (r - l) * 0.75, yb + 0.03 * U, r, yb - 2); }
    g.closePath(); g.fill(); g.stroke();
    if (dir < 0) { g.fillStyle = 'rgba(176,208,226,.45)'; g.beginPath(); g.ellipse((l + r) / 2, yb + 0.012 * U, (r - l) * 0.42, 0.01 * U, 0, 0, 7); g.fill(); }
  }
  function iceCluster(o, now) {
    const tw = (Math.sin(now / 400 + o.x * 3) + 1) / 2;
    for (const sp of [...o.top].sort((a, b) => a.tip - b.tip)) spike(sp, CEIL, 1);          // 짧은 것부터 (긴 가운데 것이 위에)
    snowMound(o.bot, GROUND, -1);
    for (const sp of [...o.bot].sort((a, b) => b.tip - a.tip)) spike(sp, GROUND, -1);
    const m = o.top[0], n = o.bot[0];
    sparkle(X(m.cx) - m.hw * U * 0.25, Y(CEIL + (m.tip - CEIL) * 0.55), U * (0.008 + tw * 0.006));
    sparkle(X(n.cx) + n.hw * U * 0.2, Y(GROUND - (GROUND - n.tip) * 0.4), U * (0.007 + (1 - tw) * 0.006));
  }
  function drawPlayer(now) {
    const px = bx, py = Y(y), h = U * SH, w = h * (162 / 235);
    // 누르는 중: 상승 모션 · 뗀 상태: 하강 모션 · 출발 전: 매달려 대기 · 부딪힘: 피격 6장면
    const f = Math.floor(now / 130) % 4;
    let im = phase === 'ready' ? SPR.f[3] : hold ? SPR.r[1 + (f % 3)] : SPR.f[f], iw = w;
    if (phase === 'respawn') im = respT < 0.55 ? SPR.h[3] : SPR.h[5];
    else if (hitT < HIT_ANIM) { im = SPR.h[Math.min(5, Math.floor((hitT / HIT_ANIM) * 6))]; }
    if (im === SPR.h[0] || SPR.h.includes(im)) iw = h * (170 / 235);
    const tilt = phase === 'respawn' && respT < 0.55 ? respT * 1.4 : hitT < 0.4 ? -0.18 * (1 - hitT / 0.4) : Math.max(-0.12, Math.min(0.12, vy * 0.1));
    let alpha = 1;
    if (phase === 'respawn') alpha = respT < 0.55 ? 1 - respT / 0.55 : (Math.floor(now / 110) % 2 ? 0.35 : 1);
    else if (inv > 0 && hitT > 0.3) alpha = Math.floor(now / 110) % 2 ? 0.4 : 1; // 무적: 깜빡깜빡
    if (im.complete && im.naturalWidth) {
      g.save(); g.translate(px, py); g.rotate(tilt); g.globalAlpha = alpha;
      g.drawImage(im, -w * AX + (w - iw) / 2, -h * AY, iw, h); g.restore();
    }
    if (hitT < 0.3) { // 부딪힌 순간 반짝
      g.strokeStyle = '#F6D36B'; g.lineWidth = 3; const k = 1 + hitT * 4, cy = py - h * 0.2;
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.beginPath(); g.moveTo(px + Math.cos(a) * h * 0.12 * k, cy + Math.sin(a) * h * 0.12 * k); g.lineTo(px + Math.cos(a) * h * 0.2 * k, cy + Math.sin(a) * h * 0.2 * k); g.stroke(); }
    }
    if (hitT > 0.4 && hitT < 0.95) { // 어질어질 별
      for (let i = 0; i < 3; i++) { const a = now / 180 + (i * Math.PI * 2) / 3; sparkleY(px - h * 0.05 + Math.cos(a) * h * 0.16, py - h * 0.27 + Math.sin(a) * h * 0.05, h * 0.035); }
    }
    if (phase === 'respawn' && respT >= 0.55 && respT < 0.9) { // 다시 생겨날 때 반짝 고리
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.beginPath(); g.arc(px, py - h * 0.2, h * (0.2 + (respT - 0.55) * 1.2), 0, 7); g.stroke();
    }
  }
  function sparkleY(px, py, s) {
    g.fillStyle = '#F6C64B'; g.strokeStyle = '#B5821F'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? s * 0.45 : s; g.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); }
    g.closePath(); g.fill(); g.stroke();
  }
  function draw(now) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.drawImage(bg || drawBg(), 0, 0, W, H);
    hills(0.15, '#E6EEF0', 0.78, 0.05, 2.3);
    hills(0.35, '#D5E5E4', 0.86, 0.035, 1.4);
    // 장애물
    // 땅 눈밭 (가시보다 먼저: 가시가 눈 위로 솟음)
    g.fillStyle = '#FBFDFE'; g.strokeStyle = OUT; g.lineWidth = Math.max(1.6, U * 0.005);
    g.beginPath(); g.moveTo(-5, H + 5); g.lineTo(-5, Y(GROUND)); for (let sx = 0; sx <= W + 20; sx += 20) g.lineTo(sx, Y(GROUND) + Math.sin((sx + x * U) / 37) * 2.5); g.lineTo(W + 5, H + 5); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(190,215,230,.35)'; for (let sx = -((x * U) % 140); sx < W; sx += 140) { g.beginPath(); g.ellipse(sx + 50, Y(GROUND) + 0.035 * U, 26, 4, 0, 0, 7); g.fill(); }
    // 장애물: 얼음 가시 다발
    for (const o of obs) { if (X(o.x0) > W + 10) break; if (X(o.x1) < -10) continue; iceCluster(o, now); }
    // 천장: 눈 덮인 얼음 지붕 (세로 화면이면 위쪽 빈 곳도 덮음)
    g.fillStyle = '#FBFDFE'; g.strokeStyle = 'rgba(110,157,186,.75)'; g.lineWidth = Math.max(1.4, U * 0.0042);
    g.beginPath(); g.moveTo(-5, -5); g.lineTo(-5, Y(CEIL));
    const ph = (x * U) % 60; for (let sx = -60; sx <= W + 60; sx += 30) g.quadraticCurveTo(sx - ph + 15, Y(CEIL) + 0.016 * U, sx - ph + 30, Y(CEIL));
    g.lineTo(W + 5, -5); g.closePath(); g.fill(); g.stroke();
    for (const o of obs) { if (X(o.x0) > W + 10) break; if (X(o.x1) < -10) continue; snowMound(o.top, CEIL, 1); }
    drawPlayer(now);
    // 눈송이
    g.fillStyle = 'rgba(255,255,255,.9)';
    for (const f of flakes) { const fx = ((f.x - (x * 0.06 + now / 9000) * f.v * 10) % 1 + 1) % 1, fy = ((f.y + (now / 1000) * f.v) % 1 + 1) % 1; g.beginPath(); g.arc(fx * W, fy * H, f.s * U, 0, 7); g.fill(); }
    hud.innerHTML = `📏 <b>${dist()}</b>m${hits + falls ? ` <span>💥 ${hits + falls}번</span>` : ''}`;
  }
  function loop(t) {
    if (dead) return;
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0); last = t;
    if (active) step(dt);
    draw(t);
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  // ---------- 조작: 화면 어디든 누르고 있기 / 스페이스·↑ ----------
  const down = (e) => { if (e.button > 0) return; e.preventDefault(); press(true); };
  const up = () => press(false);
  stage.addEventListener('pointerdown', down);
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); window.addEventListener('blur', up);
  const isKey = (e) => e.code === 'Space' || e.key === ' ' || e.key === 'ArrowUp' || e.code === 'ArrowUp' || e.code === 'KeyW';
  const kd = (e) => { if (!isKey(e)) return; e.preventDefault(); if (!e.repeat) press(true); };
  const ku = (e) => { if (!isKey(e)) return; e.preventDefault(); press(false); };
  window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);

  return {
    start() { active = true; last = 0; try { window.focus(); } catch {} },
    // 시간이 끝나면 지금까지 날아간 거리
    snapshot: () => { const s = dist(); return { score: s, cleared: s > 0 }; },
    stop() { active = false; hold = false; save(); },
    destroy() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect();
      window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('blur', up);
      window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true);
    },
  };
}
