// 풍선 곰 날기: 누르고 있으면 올라가고, 떼면 내려가며 오른쪽으로 날아감. 위 고드름·아래 선물 탑을 피해 최대한 멀리
// 부딪히면 처음부터 다시 (같은 코스). 시간 안에 가장 멀리 간 기록이 점수
import { rng } from '../rng.js';

const N = 400;                 // 장애물 수 (시간 안에 다 지날 수 없을 만큼)
const M_PER_U = 5;             // 화면 높이 1칸 = 5m
// 곰 그림 (img/fly: 상승 r1~r4 · 하강 f1~f4). y = 곰 몸통 가운데
const SH = 0.22;                     // 그림 높이 (화면 높이 대비)
const AX = 0.42, AY = 0.72;          // 그림 안에서 곰 몸통 가운데 위치
const R = 0.042;                     // 곰 몸통 반지름 (부딪힘 판정)
const BY = 0.112, BX = 0.026, BR = 0.038; // 풍선 다발: 곰 위 BY, 오른쪽 BX, 반지름 BR
const SPR = { r: [1, 2, 3, 4].map((i) => sprite('r' + i)), f: [1, 2, 3, 4].map((i) => sprite('f' + i)) };
function sprite(n) { const im = new Image(); im.src = new URL(`../../img/fly/${n}.webp`, import.meta.url).href; return im; }
const OW = 0.17;               // 장애물 두께
const CEIL = 0.03, GROUND = 0.93; // 천장(구름) · 땅(눈밭)
const GRAV = 2.3, LIFT = 4.9, VUP = -1.15, VDOWN = 1.25;
const speedAt = (t) => Math.min(0.95, 0.5 + 0.0075 * t); // 1칸/초 (한 번 날기 시작한 뒤 시간)

/** 같은 시드 → 같은 코스. x: 장애물 왼쪽 끝, c: 통로 가운데, gap: 통로 높이 */
export function course(seed) {
  const r = rng(seed), obs = [];
  let x = 2.2, c = 0.5;
  for (let i = 0; i < N; i++) {
    const k = Math.min(1, i / 45);                     // 45개째까지 점점 어려워짐
    const gap = 0.56 - 0.15 * k + (r() - 0.5) * 0.04;
    const lo = CEIL + gap / 2 + 0.1, hi = GROUND - gap / 2 - 0.06, sw = 0.16 + 0.2 * k;
    c = Math.max(lo, Math.min(hi, c + (r() * 2 - 1) * sw));
    obs.push({ x, c, gap, top: c - gap / 2, bot: c + gap / 2, gift: Math.floor(r() * 4) });
    x += 1.12 - 0.36 * k + r() * 0.16;
  }
  return obs;
}

export default function create(stage, ctx) {
  const obs = course(ctx.seed);
  const KEY = ctx.storeKey ? ctx.storeKey + '_fly' : null;
  let best = 0;
  try { best = Number(KEY && localStorage.getItem(KEY)) || 0; } catch {}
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

  // 상태: ready(눌러서 출발) → fly → crash(떨어짐) → ready …
  let phase = 'ready', x = 0, y = 0.5, vy = 0, tFly = 0, hold = false, active = false, dead = false, raf = 0, crashT = 0, last = 0, tries = 0;
  const flakes = Array.from({ length: 36 }, (_, i) => ({ x: (i * 0.137) % 1, y: (i * 0.291) % 1, s: 0.004 + (i % 4) * 0.0018, v: 0.03 + (i % 5) * 0.012 }));
  const dist = () => Math.floor(x * M_PER_U);
  const saveBest = () => { const d = dist(); if (d > best) { best = d; try { KEY && localStorage.setItem(KEY, String(best)); } catch {} } };
  window.__fly = { obs, get x() { return x; }, get y() { return y; }, get best() { return best; }, get phase() { return phase; }, get tries() { return tries; }, set hold(v) { press(v); } };

  function press(v) {
    hold = v;
    if (v && active && phase === 'ready') { phase = 'fly'; tFly = 0; vy = -0.4; tries++; tip.classList.add('off'); ctx.sfx.tap(); }
  }
  function crash() {
    phase = 'crash'; crashT = 0; vy = -0.5; saveBest(); stage.classList.add('fl-shake'); setTimeout(() => stage.classList.remove('fl-shake'), 320);
    ctx.sfx.pop(); setTimeout(() => !dead && ctx.sfx.fall(), 120);
  }
  function reset() { phase = 'ready'; x = 0; y = 0.5; vy = 0; tip.textContent = '다시 출발! 누르면 날아요 🎈'; tip.classList.remove('off'); }

  function step(dt) {
    if (phase === 'fly') {
      tFly += dt;
      vy += (hold ? -LIFT : 0) * dt + GRAV * dt; vy = Math.max(VUP, Math.min(VDOWN, vy));
      y += vy * dt; x += speedAt(tFly) * dt;
      if (y - BY - BR * 0.8 < CEIL || y + R * 1.3 > GROUND) return crash();
      for (const o of obs) {
        if (o.x > x + Math.max(R, BX + BR)) break;
        if (o.x + OW < x - R) continue;
        // 고드름은 아래쪽이 뾰족해서 판정을 조금 좁게
        const cx = Math.max(o.x, Math.min(x, o.x + OW));
        const bx0 = x + BX, bcx = Math.max(o.x, Math.min(bx0, o.x + OW)); // 풍선 다발은 곰보다 살짝 오른쪽
        const hitTop = (y - R * 0.85 < o.top && Math.abs(cx - x) < R * 0.85) || (y - BY - BR * 0.8 < o.top && Math.abs(bcx - bx0) < BR);
        const hitBot = y + R * 0.9 > o.bot && Math.abs(cx - x) < R * 0.9;
        if (hitTop || hitBot) return crash();
      }
      saveBest();
    } else if (phase === 'crash') {
      crashT += dt; vy = Math.min(2.2, vy + 4 * dt); y = Math.min(GROUND - R * 0.4, y + vy * dt);
      if (crashT > 1.15) reset();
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
  const OUT = '#4A3222';
  function icicle(o) {
    const l = X(o.x), w = OW * U, top = Y(CEIL), bot = Y(o.top);
    g.lineJoin = 'round'; g.lineWidth = Math.max(2, U * 0.007); g.strokeStyle = OUT;
    // 얼음 기둥 + 아래 뾰족한 고드름 3개
    const tipH = Math.min(0.09 * U, (bot - top) * 0.5), body = bot - tipH;
    g.beginPath(); g.moveTo(l, top - 4); g.lineTo(l, body);
    for (let i = 0; i < 3; i++) { const a = l + (w * i) / 3, m = a + w / 6, e = a + w / 3; g.lineTo(m, i === 1 ? bot : bot - tipH * 0.3); g.lineTo(e, body); }
    g.lineTo(l + w, top - 4); g.closePath();
    const gr = g.createLinearGradient(l, 0, l + w, 0); gr.addColorStop(0, '#E3F3FA'); gr.addColorStop(0.5, '#B9DDEE'); gr.addColorStop(1, '#94C4DC');
    g.fillStyle = gr; g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = Math.max(2, U * 0.008); g.beginPath(); g.moveTo(l + w * 0.25, top + 6); g.lineTo(l + w * 0.25, body - 6); g.stroke();
  }
  const GIFT = [['#E0645A', '#F6D36B'], ['#6FAE6B', '#F4E4C1'], ['#6C9BD2', '#F6D36B'], ['#C784B9', '#FFF1D6']];
  function giftTower(o) {
    const l = X(o.x), w = OW * U, top = Y(o.bot), bot = Y(GROUND) + 2;
    g.lineJoin = 'round'; g.lineWidth = Math.max(2, U * 0.007); g.strokeStyle = OUT;
    const bh = Math.max(0.09 * U, Math.min(0.14 * U, (bot - top) / Math.max(1, Math.round((bot - top) / (0.12 * U)))));
    let yy = bot, i = 0;
    while (yy - top > 1) {
      const h = Math.min(bh, yy - top), [c1, c2] = GIFT[(o.gift + i) % 4], inset = (i % 2) * w * 0.05;
      g.fillStyle = c1; g.beginPath(); g.roundRect(l + inset, yy - h, w - inset * 2, h, 4); g.fill(); g.stroke();
      g.fillStyle = c2; g.fillRect(l + w / 2 - w * 0.07, yy - h + 1, w * 0.14, h - 2);
      yy -= h; i++;
    }
    // 맨 위 리본
    g.fillStyle = GIFT[(o.gift + i - 1 + 4) % 4][1]; g.beginPath(); g.ellipse(l + w / 2 - w * 0.13, top - 0.012 * U, w * 0.14, 0.022 * U, -0.4, 0, 7); g.ellipse(l + w / 2 + w * 0.13, top - 0.012 * U, w * 0.14, 0.022 * U, 0.4, 0, 7); g.fill(); g.stroke();
  }
  function drawPlayer(now) {
    const px = bx, py = Y(y), h = U * SH, w = h * (162 / 235);
    // 누르는 중: 상승 모션 · 뗀 상태: 하강 모션 · 출발 전: 매달려 대기 · 부딪힘: 기우뚱 떨어짐
    const f = Math.floor(now / 130) % 4;
    const im = phase === 'crash' ? SPR.f[2] : phase === 'ready' ? SPR.f[3] : hold ? SPR.r[1 + (f % 3)] : SPR.f[f];
    const tilt = phase === 'crash' ? Math.min(0.9, crashT * 2.5) : Math.max(-0.12, Math.min(0.12, vy * 0.1));
    if (im.complete && im.naturalWidth) {
      g.save(); g.translate(px, py); g.rotate(tilt);
      g.globalAlpha = phase === 'crash' && crashT > 0.8 ? Math.max(0, 1 - (crashT - 0.8) / 0.35) : 1;
      g.drawImage(im, -w * AX, -h * AY, w, h); g.restore();
    }
    if (phase === 'crash' && crashT < 0.3) { // 부딪힌 곳에 반짝 별
      g.strokeStyle = '#F6D36B'; g.lineWidth = 3; const k = 1 + crashT * 4, cy = py - h * 0.25;
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.beginPath(); g.moveTo(px + Math.cos(a) * h * 0.12 * k, cy + Math.sin(a) * h * 0.12 * k); g.lineTo(px + Math.cos(a) * h * 0.22 * k, cy + Math.sin(a) * h * 0.22 * k); g.stroke(); }
    }
  }
  function draw(now) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.drawImage(bg || drawBg(), 0, 0, W, H);
    hills(0.15, '#E6EEF0', 0.78, 0.05, 2.3);
    hills(0.35, '#D5E5E4', 0.86, 0.035, 1.4);
    // 장애물
    for (const o of obs) { const l = X(o.x); if (l > W + 10) break; if (l + OW * U < -10) continue; icicle(o); giftTower(o); }
    // 천장 눈구름 띠 (세로 화면이면 위쪽 빈 곳도 덮음)
    g.fillStyle = '#FFFDF6'; g.strokeStyle = OUT; g.lineWidth = Math.max(2, U * 0.007);
    g.beginPath(); g.moveTo(-5, -5); g.lineTo(-5, Y(CEIL));
    const ph = (x * U) % 46; for (let sx = -46; sx <= W + 46; sx += 23) g.quadraticCurveTo(sx - ph + 11.5, Y(CEIL) + 9, sx - ph + 23, Y(CEIL));
    g.lineTo(W + 5, -5); g.closePath(); g.fill(); g.stroke();
    // 땅 눈밭
    g.fillStyle = '#FFFDF6'; g.strokeStyle = OUT; g.lineWidth = Math.max(2, U * 0.007);
    g.beginPath(); g.moveTo(-5, H + 5); g.lineTo(-5, Y(GROUND)); for (let sx = 0; sx <= W + 20; sx += 20) g.lineTo(sx, Y(GROUND) + Math.sin((sx + x * U) / 37) * 2.5); g.lineTo(W + 5, H + 5); g.closePath(); g.fill(); g.stroke();
    drawPlayer(now);
    // 눈송이
    g.fillStyle = 'rgba(255,255,255,.9)';
    for (const f of flakes) { const fx = ((f.x - (x * 0.06 + now / 9000) * f.v * 10) % 1 + 1) % 1, fy = ((f.y + (now / 1000) * f.v) % 1 + 1) % 1; g.beginPath(); g.arc(fx * W, fy * H, f.s * U, 0, 7); g.fill(); }
    hud.innerHTML = `📏 <b>${dist()}</b>m <span>최고 ${Math.max(best, dist())}m</span>`;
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
    // 시간이 끝나면 지금까지 가장 멀리 간 기록 (날고 있는 중이면 지금 거리도 포함)
    snapshot: () => { const s = Math.max(best, phase === 'fly' ? dist() : 0); return { score: s, cleared: s > 0 }; },
    stop() { active = false; hold = false; if (phase === 'fly') saveBest(); },
    destroy() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect();
      window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('blur', up);
      window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true);
    },
  };
}
