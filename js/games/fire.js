// 포화 속으로: 5x5 칸에서 상하좌우로 피하며 2분 동안 살아남기 (살아 있는 시간만큼 점수)
import { rng, randInt } from '../rng.js';
import { drawBear } from '../bear.js';

const GAP = 1; // 공격 간격 배율 (공격 횟수 조절)
const N = 5, LIMIT = 120000, DEAD_MS = 4000, SAFE_MS = 1000, PTS_PER_SEC = 10;
const cellsOf = (pred) => { const o = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (pred(x, y)) o.push(y * N + x); return o; };
const NAMES = { pistol: '권총', dual: '쌍권총', grenade: '수류탄', shotgun: '샷건', mortar: '박격포', air: '공중 포격' };

/** 공격 일정 만들기 (같은 시드 → 모든 학생이 같은 공격) */
export function makeSchedule(seed) {
  const r = rng(seed ^ 0x51ed27);
  const out = [];
  const lerp = (a, b, p) => a + (b - a) * Math.min(1, Math.max(0, p));
  let t = 1000;
  const seen = new Set(), UNLOCK = { dual: 10000, shotgun: 20000, mortar: 30000, air: 45000 };
  while (t < LIMIT - 600) {
    const p = t / LIMIT; // 0 → 1 (점점 어려워짐)
    const pool = [['pistol', 5], ['grenade', 3]];
    for (const [k, at] of Object.entries(UNLOCK)) if (t >= at) pool.push([k, k === 'mortar' || k === 'air' ? 2 + p * 2 : 3]);
    // 새 공격은 정해진 시각에 처음 등장
    const fresh = Object.keys(UNLOCK).find((k) => t >= UNLOCK[k] && !seen.has(k));
    for (let tries = 0; tries < 6; tries++) {
      let sum = pool.reduce((a, b) => a + b[1], 0), pick = r() * sum, type = pool[0][0];
      for (const [k, w] of pool) { if ((pick -= w) < 0) { type = k; break; } }
      if (fresh && tries < 3) type = fresh;
      const a = build(type, t, p, r);
      if (a.strikes[a.strikes.length - 1] > LIMIT - 100) break;
      if (safeEnough(out, a)) { out.push(a); seen.add(a.type); break; }
    }
    t += lerp(1000, 300, Math.pow(p, 0.8)) * GAP * (0.75 + r() * 0.5);
  }
  return out;

  function build(type, t, p, r) {
    const sp = lerp(0.75, 0.45, Math.pow(p, 0.7)); // 예고 시간이 점점 짧아짐
    const h = r() < 0.5, side = randInt(r, 2); // h: 가로줄(왼/오른쪽에서), side 0=왼/위 1=오른/아래
    if (type === 'pistol' || type === 'dual') {
      const k = randInt(r, N), warn = 1300 * sp;
      const area = cellsOf((x, y) => (h ? y === k : x === k));
      return { type, t, h, side, k, area, strikes: type === 'dual' ? [t + warn, t + warn + 1500 + r() * 600] : [t + warn] };
    }
    if (type === 'grenade') { const x0 = randInt(r, N - 1), y0 = randInt(r, N - 1); return { type, t, x0, y0, area: cellsOf((x, y) => x >= x0 && x <= x0 + 1 && y >= y0 && y <= y0 + 1), strikes: [t + 1350 * sp] }; }
    if (type === 'mortar') { const cx = 1 + randInt(r, 3), cy = 1 + randInt(r, 3); return { type, t, cx, cy, area: cellsOf((x, y) => Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1), strikes: [t + 1700 * sp] }; }
    if (type === 'shotgun') {
      const c = 1 + randInt(r, 3), d0 = side ? N - 2 : 0;
      const area = cellsOf((x, y) => (h ? y >= c - 1 && y <= c + 1 && x >= d0 && x <= d0 + 1 : x >= c - 1 && x <= c + 1 && y >= d0 && y <= d0 + 1));
      return { type, t, h, side, c, area, strikes: [t + 1250 * sp] };
    }
    const k = randInt(r, N - 1); // air: k, k+1 두 줄
    return { type: 'air', t, h, side, k, area: cellsOf((x, y) => (h ? y === k || y === k + 1 : x === k || x === k + 1)), strikes: [t + 1650 * sp] };
  }
  // 같은 순간(±0.35초)에 터지는 칸이 너무 많으면 피할 곳이 없으니 제외
  function safeEnough(list, a) {
    const all = [...list, a], near = (x, u) => x.strikes.some((v) => Math.abs(v - u) < 350);
    const times = [...a.strikes]; for (const b of list) for (const u of b.strikes) if (a.strikes.some((v) => Math.abs(v - u) < 350)) times.push(u);
    for (const u of times) {
      const set = new Set(); for (const b of all) if (near(b, u)) b.area.forEach((c) => set.add(c));
      if (set.size > 17) return false;
    }
    return true;
  }
}

export default function create(stage, ctx) {
  const sched = makeSchedule(ctx.seed);
  window.__fire = { sched };
  const cv = document.createElement('canvas'); cv.className = 'g-canvas';
  const pad = document.createElement('div'); pad.className = 'fr-pad';
  pad.innerHTML = `<button data-d="u" aria-label="위">▲</button><button data-d="l" aria-label="왼쪽">◀</button><button data-d="r" aria-label="오른쪽">▶</button><button data-d="d" aria-label="아래">▼</button>`;
  stage.classList.add('g-fire'); stage.append(cv, pad);
  const g = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, C = 60, OX = 0, OY = 0;
  function layout() {
    dpr = Math.min(2, devicePixelRatio || 1); W = stage.clientWidth; H = stage.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
    const narrow = W < H * 0.9, padH = narrow ? 190 : 0, padW = narrow ? 0 : 230;
    C = Math.floor(Math.min((W - padW - 10) / 7.8, (H - padH - 50) / 7.6));
    OX = Math.floor((W - padW - C * 5) / 2); OY = Math.floor(50 + (H - padH - 50 - C * 5) / 2);
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  let px = 2, py = 2, vis = { x: 2, y: 2 }, face = 1, active = false, gone = false, raf = 0;
  let deadUntil = -1, safeUntil = -1, aliveMs = 0, lastEl = 0, deaths = 0, done = -1; // done: 처리한 공격 타격 index
  const hits = []; // 처리된 타격 기록 {a, si}
  const fxs = []; // 효과 {kind, t0, ...}
  let shake = 0, warned = new Set();
  const score = () => Math.floor((aliveMs / 1000) * PTS_PER_SEC);

  function move(d) {
    if (!active) return;
    const el = ctx.elapsed(); if (el < deadUntil) return;
    const nx = px + (d === 'l' ? -1 : d === 'r' ? 1 : 0), ny = py + (d === 'u' ? -1 : d === 'd' ? 1 : 0);
    if (d === 'l') face = -1; if (d === 'r') face = 1;
    if (nx < 0 || ny < 0 || nx >= N || ny >= N) return;
    px = nx; py = ny; ctx.sfx.step(2);
  }
  const KEYS = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', w: 'u', s: 'd', a: 'l', d: 'r', W: 'u', S: 'd', A: 'l', D: 'r' };
  const onKey = (e) => { const d = KEYS[e.key]; if (!d) return; e.preventDefault(); move(d); flash(d); };
  addEventListener('keydown', onKey);
  const btn = (d) => pad.querySelector(`[data-d="${d}"]`);
  function flash(d) { const b = btn(d); b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 90); }
  pad.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); move(b.dataset.d); flash(b.dataset.d); }));
  // 옆 칸을 직접 눌러도 이동
  cv.addEventListener('pointerdown', (e) => {
    const rc = cv.getBoundingClientRect(), x = Math.floor((e.clientX - rc.left - OX) / C), y = Math.floor((e.clientY - rc.top - OY) / C);
    const dx = x - px, dy = y - py;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;
    move(dx === 1 ? 'r' : dx === -1 ? 'l' : dy === 1 ? 'd' : 'u');
  });

  // 타격 목록 (시간순)
  const strikes = []; sched.forEach((a) => a.strikes.forEach((s, si) => strikes.push({ a, s, si })));
  strikes.sort((u, v) => u.s - v.s);

  function update(el) {
    const dt = Math.max(0, el - lastEl); lastEl = el;
    if (active && el >= deadUntil) {
      if (deadUntil > 0 && el - dt < deadUntil) { safeUntil = deadUntil + SAFE_MS; ctx.sfx.pop(); }
      aliveMs += dt;
    }
    // 예고음
    for (const a of sched) if (el >= a.t && el < a.t + 60 && !warned.has(a)) { warned.add(a); if (active) ctx.sfx.warn(); }
    // 타격 처리
    while (done + 1 < strikes.length && strikes[done + 1].s <= el) {
      const st = strikes[++done]; const a = st.a;
      fxs.push({ a, si: st.si, t0: st.s });
      if (a.type === 'pistol' || a.type === 'dual' || a.type === 'shotgun') ctx.sfx.bang(); else { ctx.sfx.boom(); shake = Math.max(shake, a.type === 'grenade' ? 6 : 10); }
      if (!active) continue;
      const alive = el >= deadUntil, safe = el < safeUntil;
      if (alive && !safe && a.area.includes(py * N + px)) {
        deadUntil = st.s + DEAD_MS; deaths++; ctx.sfx.fall();
        fxs.push({ die: true, t0: st.s, x: px, y: py });
      }
    }
  }

  // ---------- 그리기 ----------
  const cx = (x) => OX + (x + 0.5) * C, cy = (y) => OY + (y + 0.5) * C;
  // 줄 끝(보드 밖) 위치: h 줄이면 side0=왼쪽 바깥, side1=오른쪽 바깥
  function edgePos(h, side, k) {
    if (h) return { x: side ? OX + 5 * C + C * 0.6 : OX - C * 0.6, y: cy(k), rot: 0, flip: !side };
    return { x: cx(k), y: side ? OY + 5 * C + C * 0.6 : OY - C * 0.6, rot: side ? Math.PI / 2 : -Math.PI / 2, flip: false };
  }
  // 권총 (기본: 총구가 왼쪽)
  function drawPistol(x, y, rot, flip, k) {
    g.save(); g.translate(x, y); g.rotate(rot); if (flip) g.scale(-1, 1); const s = (C / 100) * k;
    g.fillStyle = '#2b2f36'; g.fillRect(-40 * s, -10 * s, 8 * s, 10 * s);
    g.fillStyle = '#4b525c'; g.beginPath(); g.roundRect(-36 * s, -14 * s, 56 * s, 16 * s, 4 * s); g.fill();
    g.fillStyle = '#6c7480'; g.fillRect(-30 * s, -12 * s, 44 * s, 4 * s);
    g.fillStyle = '#6d4c2f'; g.beginPath(); g.moveTo(4 * s, 0); g.lineTo(20 * s, 0); g.lineTo(26 * s, 28 * s); g.lineTo(10 * s, 28 * s); g.closePath(); g.fill();
    g.strokeStyle = '#2b2f36'; g.lineWidth = 3 * s; g.beginPath(); g.arc(-2 * s, 4 * s, 7 * s, 0, Math.PI); g.stroke();
    g.restore();
  }
  // 하얀 원판 (무기 그림을 또렷하게)
  function badge(x, y, r, prog) {
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.lineWidth = Math.max(3, r * 0.12); g.strokeStyle = prog > 0.7 ? '#e0201a' : '#b5361f'; g.stroke();
    if (prog > 0) { g.strokeStyle = 'rgba(224,32,26,.9)'; g.lineWidth = Math.max(3, r * 0.14); g.beginPath(); g.arc(x, y, r + r * 0.18, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); g.stroke(); }
  }
  // 제트기 (위에서 본 모습, 기본: 코가 오른쪽)
  function drawJet(x, y, size, rot, shadow) {
    g.save(); g.translate(x, y); g.rotate(rot); const s = size / 100;
    const body = shadow ? '#000' : '#6b7a8c', dark = shadow ? '#000' : '#46525f';
    g.fillStyle = dark; // 날개
    g.beginPath(); g.moveTo(8 * s, 0); g.lineTo(-14 * s, -42 * s); g.lineTo(-24 * s, -42 * s); g.lineTo(-16 * s, 0); g.lineTo(-24 * s, 42 * s); g.lineTo(-14 * s, 42 * s); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-34 * s, 0); g.lineTo(-44 * s, -18 * s); g.lineTo(-50 * s, -18 * s); g.lineTo(-46 * s, 0); g.lineTo(-50 * s, 18 * s); g.lineTo(-44 * s, 18 * s); g.closePath(); g.fill();
    g.fillStyle = body; // 동체
    g.beginPath(); g.moveTo(48 * s, 0); g.quadraticCurveTo(30 * s, -9 * s, 0, -9 * s); g.lineTo(-48 * s, -7 * s); g.lineTo(-48 * s, 7 * s); g.lineTo(0, 9 * s); g.quadraticCurveTo(30 * s, 9 * s, 48 * s, 0); g.fill();
    if (!shadow) {
      g.fillStyle = '#8fd3ff'; g.beginPath(); g.ellipse(22 * s, 0, 10 * s, 4.5 * s, 0, 0, 7); g.fill();
      g.fillStyle = '#ffb347'; g.beginPath(); g.moveTo(-48 * s, -5 * s); g.lineTo(-62 * s, 0); g.lineTo(-48 * s, 5 * s); g.fill();
      g.fillStyle = '#e0201a'; g.beginPath(); g.arc(-20 * s, -30 * s, 4 * s, 0, 7); g.arc(-20 * s, 30 * s, 4 * s, 0, 7); g.fill();
    }
    g.restore();
  }
  // 수류탄 (초록 파인애플 모양 + 불꽃 심지)
  function drawGrenade(x, y, size, spin, now) {
    g.save(); g.translate(x, y); g.rotate(spin); const s = size / 100;
    g.fillStyle = '#4e6b2e'; g.beginPath(); g.ellipse(0, 6 * s, 22 * s, 27 * s, 0, 0, 7); g.fill();
    g.strokeStyle = '#2f4519'; g.lineWidth = 3 * s;
    for (const k of [-10, 0, 10]) { g.beginPath(); g.moveTo(k * s, -18 * s); g.lineTo(k * s, 31 * s); g.stroke(); }
    for (const k of [-6, 6, 18]) { g.beginPath(); g.moveTo(-21 * s, k * s); g.lineTo(21 * s, k * s); g.stroke(); }
    g.fillStyle = '#8a8f96'; g.fillRect(-9 * s, -28 * s, 18 * s, 10 * s);
    g.fillRect(6 * s, -28 * s, 6 * s, 26 * s); // 손잡이
    g.strokeStyle = '#c9a227'; g.lineWidth = 3 * s; g.beginPath(); g.arc(-14 * s, -24 * s, 6 * s, 0, 7); g.stroke(); // 안전핀
    g.fillStyle = Math.sin(now / 60) > 0 ? '#ffde59' : '#ff7a1a'; g.beginPath(); g.arc(0, -34 * s, 6 * s, 0, 7); g.fill();
    g.restore();
  }
  // 박격포 조준점
  function drawReticle(x, y, r, now) {
    g.save(); g.translate(x, y); g.rotate(now / 600);
    g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
    g.strokeStyle = '#d81b12'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
    for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.moveTo(r * 0.35, 0); g.lineTo(r * 1.35, 0); g.stroke(); g.strokeStyle = '#d81b12'; g.lineWidth = 4; g.stroke(); }
    g.fillStyle = '#d81b12'; g.beginPath(); g.arc(0, 0, r * 0.14, 0, 7); g.fill();
    g.restore();
  }
  // 박격포탄 (아래로 떨어짐)
  function drawShell(x, y, size) {
    const s = size / 100; g.save(); g.translate(x, y);
    g.fillStyle = '#3d4650'; g.beginPath(); g.moveTo(0, 26 * s); g.quadraticCurveTo(15 * s, 10 * s, 12 * s, -12 * s); g.lineTo(-12 * s, -12 * s); g.quadraticCurveTo(-15 * s, 10 * s, 0, 26 * s); g.fill();
    g.fillStyle = '#c9a227'; g.fillRect(-12 * s, -6 * s, 24 * s, 4 * s);
    g.fillStyle = '#5a636d'; g.fillRect(-5 * s, -30 * s, 10 * s, 18 * s);
    g.beginPath(); g.moveTo(-5 * s, -30 * s); g.lineTo(-14 * s, -36 * s); g.lineTo(-14 * s, -24 * s); g.lineTo(-5 * s, -18 * s); g.moveTo(5 * s, -30 * s); g.lineTo(14 * s, -36 * s); g.lineTo(14 * s, -24 * s); g.lineTo(5 * s, -18 * s); g.fill();
    g.restore();
  }
  // 공중 포격 예고 위치: 두 줄 사이, 제트기가 들어오는 쪽 바깥
  function airEdge(a) {
    const mid = a.k + 1;
    if (a.h) return { x: a.side ? OX + 5 * C + C * 0.6 : OX - C * 0.6, y: OY + mid * C, rot: a.side ? Math.PI : 0 };
    return { x: OX + mid * C, y: a.side ? OY + 5 * C + C * 0.6 : OY - C * 0.6, rot: a.side ? -Math.PI / 2 : Math.PI / 2 };
  }
  function drawShotgun(x, y, rot) {
    g.save(); g.translate(x, y); g.rotate(rot); const s = C / 115;
    g.fillStyle = '#6d4c2f'; g.beginPath(); g.roundRect(10 * s, -9 * s, 34 * s, 18 * s, 5 * s); g.fill();
    g.fillStyle = '#3b3f46'; g.fillRect(-40 * s, -8 * s, 52 * s, 7 * s); g.fillRect(-40 * s, 1 * s, 52 * s, 7 * s);
    g.fillStyle = '#22252a'; g.fillRect(-4 * s, 8 * s, 10 * s, 10 * s);
    g.restore();
  }
  function draw(now, el) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 배경: 모래 언덕 전장
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#c9b27c'); bg.addColorStop(1, '#a88f58');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(120,95,50,.25)';
    for (let i = 0; i < 18; i++) { const x = (i * 197) % W, y = (i * 131) % H; g.beginPath(); g.ellipse(x, y, 40 + (i % 4) * 14, 10 + (i % 3) * 5, 0, 0, 7); g.fill(); }
    let sx = 0, sy = 0; if (shake > 0.2) { sx = (Math.random() - 0.5) * shake; sy = (Math.random() - 0.5) * shake; shake *= 0.88; }
    g.save(); g.translate(sx, sy);
    // 모래주머니 테두리
    g.fillStyle = '#7a6a45'; g.beginPath(); g.roundRect(OX - C * 0.18, OY - C * 0.18, C * 5.36, C * 5.36, C * 0.2); g.fill();
    g.fillStyle = '#d8c48f';
    for (let i = 0; i < 22; i++) {
      const t = i / 22, perim = 4; const q = Math.floor(t * perim), f = t * perim - q, L = C * 5.36;
      const pts = [[OX - C * 0.18 + f * L, OY - C * 0.18], [OX - C * 0.18 + L, OY - C * 0.18 + f * L], [OX - C * 0.18 + L - f * L, OY - C * 0.18 + L], [OX - C * 0.18, OY - C * 0.18 + L - f * L]][q];
      g.beginPath(); g.ellipse(pts[0], pts[1], C * 0.17, C * 0.11, q % 2 ? Math.PI / 2 : 0, 0, 7); g.fill();
    }
    // 타일
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      g.fillStyle = (x + y) % 2 ? '#8fbf5a' : '#9ccb66'; g.beginPath(); g.roundRect(OX + x * C + 2, OY + y * C + 2, C - 4, C - 4, C * 0.12); g.fill();
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(OX + x * C + 6, OY + y * C + 5, C - 12, C * 0.08);
    }
    // 예고: 빨간 칸은 처음 잠깐만 깜빡, 무기 그림은 공격 순간까지 남음
    const taken = [];
    // 같은 자리에 무기 그림이 겹치면 바깥쪽으로 밀어내기
    const place = (e, h, side) => {
      const dx = h ? (side ? 1 : -1) : 0, dy = h ? 0 : (side ? 1 : -1);
      while (taken.some((q) => Math.hypot(q.x - e.x, q.y - e.y) < C * 0.8)) { e.x += dx * C * 0.55; e.y += dy * C * 0.55; }
      taken.push({ x: e.x, y: e.y }); return e;
    };
    for (const a of sched) {
      const end = a.strikes[a.strikes.length - 1];
      if (el < a.t || el > end) continue;
      const s0 = a.strikes[0], first = a.strikes.find((u) => u >= el) ?? end;
      const prog = Math.min(1, Math.max(0, 1 - (first - el) / (first - (first === s0 ? a.t : s0) || 1)));
      const flashMs = Math.min(650, (s0 - a.t) * 0.55), fu = (el - a.t) / flashMs;
      if (fu < 1) {
        const on = Math.sin(fu * Math.PI * 3) > -0.3 ? 1 : 0.35; // 짧게 깜빡깜빡
        for (const c of a.area) {
          const x = OX + (c % N) * C, y = OY + Math.floor(c / N) * C;
          g.fillStyle = `rgba(255,40,30,${0.55 * on * (1 - fu * 0.4)})`; g.beginPath(); g.roundRect(x + 2, y + 2, C - 4, C - 4, C * 0.12); g.fill();
          g.strokeStyle = `rgba(150,0,0,${0.85 * on})`; g.lineWidth = 3; g.beginPath(); g.roundRect(x + 3, y + 3, C - 6, C - 6, C * 0.12); g.stroke();
        }
      }
      const pulse = 1 + 0.06 * Math.sin(now / (prog > 0.7 ? 45 : 110));
      if (a.type === 'pistol' || a.type === 'dual') {
        const e = place(edgePos(a.h, a.side, a.k), a.h, a.side);
        badge(e.x, e.y, C * 0.46 * pulse, prog);
        if (a.type === 'dual') { const o = C * 0.14; for (const sg of [-1, 1]) drawPistol(e.x + (a.h ? 0 : sg * o), e.y + (a.h ? sg * o : 0), e.rot, e.flip, 0.62); }
        else drawPistol(e.x, e.y, e.rot, e.flip, 0.78);
      } else if (a.type === 'shotgun') {
        const e = place(edgePos(a.h, a.side, a.c), a.h, a.side); badge(e.x, e.y, C * 0.5 * pulse, prog);
        drawShotgun(e.x, e.y, a.h ? (a.side ? 0 : Math.PI) : (a.side ? Math.PI / 2 : -Math.PI / 2));
      } else if (a.type === 'grenade') {
        // 던져진 수류탄이 날아와 2x2 가운데에 떨어짐
        const mx = OX + (a.x0 + 1) * C, my = OY + (a.y0 + 1) * C, fl = Math.min(1, prog / 0.35);
        const hx = mx + (1 - fl) * C * 1.5, hy = my - Math.sin(fl * Math.PI) * C * 1.2 - (1 - fl) * C * 0.5;
        g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(mx, my + C * 0.35, C * 0.4, C * 0.12, 0, 0, 7); g.fill();
        if (fl >= 1) badge(mx, my, C * 0.48 * pulse, prog);
        drawGrenade(hx, hy + C * 0.05, C * 1.25 * pulse, fl < 1 ? fl * 6 : 0.25, now);
      } else if (a.type === 'mortar') {
        const mx = cx(a.cx), my = cy(a.cy);
        drawReticle(mx, my, C * 0.42 * pulse, now);
        if (prog > 0.45) { const f = (prog - 0.45) / 0.55; drawShell(mx, my - (1 - f) * C * 4.5, C * 0.9); }
      } else if (a.type === 'air') {
        const e = place(airEdge(a), a.h, a.side); badge(e.x, e.y, C * 0.5 * pulse, prog); drawJet(e.x, e.y, C * 0.75, e.rot);
      }
    }
    // 제트기 통과 (타격 0.7초 전 ~ 0.3초 후)
    for (const a of sched) if (a.type === 'air') {
      const s = a.strikes[0], u = (el - (s - 700)) / 1000; if (u < 0 || u > 1) continue;
      const along = -C + u * (C * 7), mid = a.k + 1;
      const x = a.h ? (a.side ? OX + 6 * C - along : OX - C + along) : OX + mid * C;
      const y = a.h ? OY + mid * C : (a.side ? OY + 6 * C - along : OY - C + along);
      const rot = a.h ? (a.side ? Math.PI : 0) : (a.side ? -Math.PI / 2 : Math.PI / 2);
      g.save(); g.globalAlpha = 0.22; g.translate(C * 0.25, C * 0.35); drawJet(x, y, C * 2, rot, true); g.restore();
      drawJet(x, y, C * 2, rot);
    }
    // 타격 효과
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i], u = (el - f.t0) / 450; if (u > 1) { fxs.splice(i, 1); continue; }
      if (f.die) continue;
      const a = f.a;
      if (a.type === 'pistol' || a.type === 'dual') {
        g.strokeStyle = `rgba(255,230,90,${1 - u})`; g.lineWidth = C * 0.12 * (1 - u) + 2; g.lineCap = 'round';
        const L = a.h ? [OX - C * 0.3, cy(a.k), OX + 5 * C + C * 0.3, cy(a.k)] : [cx(a.k), OY - C * 0.3, cx(a.k), OY + 5 * C + C * 0.3];
        g.beginPath(); g.moveTo(L[0], L[1]); g.lineTo(L[2], L[3]); g.stroke();
        g.strokeStyle = `rgba(255,255,255,${1 - u})`; g.lineWidth = 2; g.stroke();
      } else {
        for (const c of a.area) {
          const x = cx(c % N), y = cy(Math.floor(c / N));
          const rad = C * (0.25 + u * 0.45);
          const grd = g.createRadialGradient(x, y, 0, x, y, rad);
          grd.addColorStop(0, `rgba(255,250,200,${1 - u})`); grd.addColorStop(0.4, `rgba(255,170,40,${1 - u})`); grd.addColorStop(1, 'rgba(200,60,20,0)');
          g.fillStyle = grd; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
        }
        if (a.type === 'shotgun') { g.fillStyle = `rgba(60,60,60,${1 - u})`; for (const c of a.area) for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(cx(c % N) + Math.sin(c * 7 + k) * C * 0.25, cy(Math.floor(c / N)) + Math.cos(c * 3 + k) * C * 0.25, 3, 0, 7); g.fill(); } }
      }
    }
    // 그을음 자국 (최근 타격)
    // 캐릭터
    const deadNow = el < deadUntil;
    vis.x += (px - vis.x) * 0.45; vis.y += (py - vis.y) * 0.45;
    const bx = OX + (vis.x + 0.5) * C, by = OY + (vis.y + 0.9) * C;
    if (!deadNow) {
      const inv = el < safeUntil, alpha = inv ? 0.35 + 0.65 * (Math.sin(now / 45) > 0 ? 1 : 0) : 1;
      g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(bx, by - 2, C * 0.3, C * 0.08, 0, 0, 7); g.fill();
      g.globalAlpha = alpha; drawBear(g, bx, by, C * 0.82, { face, squash: 1 + Math.sin(now / 200) * 0.03, mood: 'happy' }); g.globalAlpha = 1;
      if (inv) { g.strokeStyle = 'rgba(120,200,255,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(bx, by - C * 0.4, C * 0.48, 0, 7); g.stroke(); }
    } else {
      const u = Math.min(1, (el - (deadUntil - DEAD_MS)) / 700);
      g.globalAlpha = Math.max(0.25, 1 - u); drawBear(g, bx, by - u * C * 0.3, C * 0.82, { face, rot: u * 1.2, mood: 'oops' }); g.globalAlpha = 1;
    }
    g.restore();
    // 부활 대기 안내
    if (deadNow && active) {
      const left = Math.ceil((deadUntil - el) / 1000);
      const bw = C * 3.4, bh = C * 0.62, bxx = OX + C * 2.5 - bw / 2, byy = Math.max(Math.round(Math.min(44, C * 0.55)) + 12, OY - C * 0.95 - bh / 2);
      g.fillStyle = 'rgba(170,20,20,.9)'; g.beginPath(); g.roundRect(bxx, byy, bw, bh, bh / 2); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `${Math.round(C * 0.32)}px Jua, sans-serif`; g.fillText(`💥 앗! 부활까지 ${left}초`, OX + C * 2.5, byy + bh / 2 + 1);
    }
    // 점수
    g.textAlign = 'center'; g.textBaseline = 'top'; g.font = `${Math.round(Math.min(44, C * 0.55))}px Jua, sans-serif`;
    g.lineWidth = 6; g.strokeStyle = 'rgba(60,40,10,.85)'; const txt = `⭐ ${score()}점`;
    g.strokeText(txt, OX + C * 2.5, 6); g.fillStyle = deadNow ? '#ccc' : '#fff7c2'; g.fillText(txt, OX + C * 2.5, 6); g.textBaseline = 'alphabetic';
  }

  function frame(now) {
    if (gone) return;
    const el = active ? ctx.elapsed() : lastEl;
    if (active) update(el);
    draw(now, el);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return {
    start(resumeEl = 0) { lastEl = resumeEl; while (done + 1 < strikes.length && strikes[done + 1].s <= resumeEl) done++; active = true; },
    snapshot: () => ({ score: score(), cleared: false }),
    stop() { active = false; },
    destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', onKey); },
  };
}
