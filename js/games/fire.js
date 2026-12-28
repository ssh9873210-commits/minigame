// 포화 속으로: 5x5 칸에서 상하좌우로 피하며 2분 동안 살아남기 (살아 있는 시간만큼 점수)
import { pixelRatio, watchSize } from '../perf.js';
import { rng, randInt } from '../rng.js';
import { drawBear, loadBears } from '../bear.js';
loadBears(/^(sol|main|yay)/);

const GAP = 1; // 공격 간격 배율 (공격 횟수 조절)
const N = 5, LIMIT = 100000, DEAD_MS = 3000, SAFE_MS = 1000, PTS_PER_SEC = 10;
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
    const sp = lerp(0.75, 0.45, Math.pow(p, 0.7)) * (t < 90000 ? 0.85 : lerp(0.85, 1, (t - 90000) / 30000)); // 예고 시간이 점점 짧아짐 (1분 30초까지 15% 더 짧게)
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
  let g = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, C = 60, OX = 0, OY = 0, staticCv = null; // staticCv: 움직이지 않는 배경·판·타일을 한 번만 그려 둔 그림
  function layout() {
    staticCv = null; dpr = pixelRatio(); W = stage.clientWidth; H = stage.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
    const narrow = W < H * 0.9, padH = narrow ? 186 : 0, padW = narrow ? 0 : 250;
    C = Math.floor(Math.min((W - padW - 4) / 7.0, (H - padH - 4) / 7.0));
    OX = Math.floor((W - padW - C * 5) / 2); OY = Math.floor((H - padH - C * 5) / 2);
  }
  const ro = watchSize(stage, layout); layout();

  let px = 2, py = 2, vis = { x: 2, y: 2 }, face = 1, active = false, gone = false, raf = 0;
  let deadUntil = -1, safeUntil = -1, aliveMs = 0, lastEl = 0, deaths = 0, done = -1; // done: 처리한 공격 타격 index
  const hits = []; // 처리된 타격 기록 {a, si}
  const fxs = []; // 효과 {kind, t0, ...}
  let shake = 0, warned = new Set(), lastScore = -1;
  const score = () => Math.floor((aliveMs / 1000) * PTS_PER_SEC);

  function move(d) {
    if (!active) return;
    const el = ctx.elapsed(); if (el < deadUntil) return;
    const nx = px + (d === 'l' ? -1 : d === 'r' ? 1 : 0), ny = py + (d === 'u' ? -1 : d === 'd' ? 1 : 0);
    if (d === 'l') face = -1; if (d === 'r') face = 1;
    if (nx < 0 || ny < 0 || nx >= N || ny >= N) return;
    px = nx; py = ny; ctx.sfx.step(2);
  }
  window.__fire.pos = () => [px, py];
  const KEYS = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', w: 'u', s: 'd', a: 'l', d: 'r', W: 'u', S: 'd', A: 'l', D: 'r' };
  const CODES = { KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r', Numpad8: 'u', Numpad2: 'd', Numpad4: 'l', Numpad6: 'r' }; // 한글 입력 상태·숫자패드도
  const onKey = (e) => { const d = KEYS[e.key] || CODES[e.code]; if (!d) return; e.preventDefault(); move(d); flash(d); };
  addEventListener('keydown', onKey);
  const btn = (d) => pad.querySelector(`[data-d="${d}"]`);
  function flash(d) { const b = btn(d); b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 90); }
  pad.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); move(b.dataset.d); flash(b.dataset.d); }));
  // 화면 어디서든: 손가락으로 밀면(스와이프) 그 방향으로 이동, 계속 끌면 여러 칸 연속 이동
  //               톡 누르면 곰에서 누른 곳 쪽으로 한 칸 이동
  let sw = null; // {id, x, y, moved}
  const dirOf = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u');
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {}
    sw = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  });
  cv.addEventListener('pointermove', (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y, th = Math.max(22, Math.min(C * 0.55, 48));
    if (Math.hypot(dx, dy) < th) return;
    const d = dirOf(dx, dy); move(d); flash(d);
    sw.x = e.clientX; sw.y = e.clientY; sw.moved = true; // 이어서 끌면 한 칸씩 더
  });
  const swEnd = (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const was = sw; sw = null;
    if (was.moved || e.type === 'pointercancel') return;
    const rc = cv.getBoundingClientRect();
    const tx = e.clientX - rc.left - (OX + (px + 0.5) * C), ty = e.clientY - rc.top - (OY + (py + 0.5) * C);
    if (Math.hypot(tx, ty) < C * 0.45) return; // 곰 자신을 누르면 그대로
    const d = dirOf(tx, ty); move(d); flash(d);
  };
  cv.addEventListener('pointerup', swEnd); cv.addEventListener('pointercancel', swEnd);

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
    if (h) return { x: side ? OX + 5 * C + C * 0.52 : OX - C * 0.52, y: cy(k), rot: 0, flip: !side };
    return { x: cx(k), y: side ? OY + 5 * C + C * 0.52 : OY - C * 0.52, rot: side ? Math.PI / 2 : -Math.PI / 2, flip: false };
  }
  // ---------- 화풍: 다크 코코아 손그림 선 + 웜 파스텔 + 색연필 그레인 (곰 캐릭터 스타일 가이드) ----------
  const INK = '#4A3222', IVORY = '#FFF6DF', CREAM = '#FCE5B4', SAND = '#E8C38E', CORAL = '#F29B8D', RED = '#E07A68';
  const SPROUT = '#7EA653', ACORN = '#8B5A3C', KHAKI = '#6F7D56', DBLUE = '#7A9CC6', GOLD = '#E8B865';
  const grainTile = (() => { // 색연필·도화지 그레인 무늬
    const c = document.createElement('canvas'); c.width = c.height = 96; const q = c.getContext('2d'), R = rng(7);
    for (let i = 0; i < 900; i++) { const d = R() < 0.6; q.fillStyle = d ? `rgba(74,50,34,${0.04 + R() * 0.07})` : `rgba(255,246,223,${0.08 + R() * 0.12})`; q.fillRect(R() * 96, R() * 96, 1 + R() * 1.6, 1 + R() * 1.2); }
    return c;
  })();
  let grain = g.createPattern(grainTile, 'repeat');
  // 손그림처럼 아주 살짝 흔들리는 둥근 사각형 경로
  function wob(x, y, w, h, r, seed = 0, amp = 0.7) {
    r = Math.min(r, w / 2, h / 2); const pts = [];
    const seg = (x0, y0, x1, y1) => { const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7)); for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); };
    const arc = (cx0, cy0, a0) => { for (let i = 0; i < 6; i++) { const t = a0 + (i / 6) * Math.PI / 2; pts.push([cx0 + Math.cos(t) * r, cy0 + Math.sin(t) * r]); } };
    seg(x + r, y, x + w - r, y); arc(x + w - r, y + r, -Math.PI / 2); seg(x + w, y + r, x + w, y + h - r); arc(x + w - r, y + h - r, 0);
    seg(x + w - r, y + h, x + r, y + h); arc(x + r, y + h - r, Math.PI / 2); seg(x, y + h - r, x, y + r); arc(x + r, y + r, Math.PI);
    g.beginPath(); pts.forEach(([px0, py0], i) => { const j = Math.sin(i * 1.7 + seed) * amp + Math.sin(i * 0.43 + seed * 2.3) * amp * 0.8; (i ? g.lineTo : g.moveTo).call(g, px0 + j, py0 + Math.cos(i * 1.3 + seed) * amp); }); g.closePath();
  }
  // 칠한 뒤 그레인 + 아래쪽 따뜻한 1단계 그림자 (현재 경로 안에)
  function soft(y0, y1, shade = 'rgba(160,110,60,.22)') {
    g.save(); g.clip();
    const gr = g.createLinearGradient(0, y0 + (y1 - y0) * 0.55, 0, y1); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, shade);
    g.fillStyle = gr; g.fill(); g.fillStyle = grain; g.fill(); g.restore();
  }
  const ink = (lw) => { g.strokeStyle = INK; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); };

  // 권총 (기본: 총구가 왼쪽) — 더스티 블루 몸통 + 도토리색 손잡이
  function drawPistol(x, y, rot, flip, k) {
    g.save(); g.translate(x, y); g.rotate(rot); if (flip) g.scale(-1, 1); const s = (C / 100) * k, lw = Math.max(1.6, 3 * s);
    g.fillStyle = ACORN; g.beginPath(); g.moveTo(4 * s, -2 * s); g.lineTo(21 * s, -2 * s); g.quadraticCurveTo(28 * s, 14 * s, 25 * s, 27 * s); g.lineTo(11 * s, 28 * s); g.quadraticCurveTo(10 * s, 12 * s, 4 * s, -2 * s); g.closePath(); g.fill(); ink(lw);
    g.beginPath(); g.arc(-2 * s, 3 * s, 7 * s, 0.1, Math.PI - 0.1); ink(lw * 0.8);
    g.fillStyle = DBLUE; g.beginPath(); g.roundRect(-40 * s, -15 * s, 62 * s, 17 * s, 8 * s); g.fill(); ink(lw);
    g.fillStyle = 'rgba(255,246,223,.55)'; g.beginPath(); g.roundRect(-32 * s, -12 * s, 44 * s, 4 * s, 2 * s); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(-40 * s, -6.5 * s, 2.6 * s, 0, 7); g.fill();
    g.restore();
  }
  // 아이보리 원판 (무기 그림을 또렷하게) + 코랄 진행 고리
  function badge(x, y, r, prog) {
    g.fillStyle = 'rgba(74,50,34,.18)'; g.beginPath(); g.arc(x + r * 0.06, y + r * 0.12, r, 0, 7); g.fill();
    g.fillStyle = IVORY; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = grain; g.fill(); g.restore();
    g.beginPath(); g.arc(x, y, r, 0, 7); ink(Math.max(2, r * 0.09));
    if (prog > 0) { g.strokeStyle = prog > 0.7 ? '#E35F4B' : RED; g.lineWidth = Math.max(3, r * 0.15); g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r * 1.2, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); g.stroke(); }
  }
  // 제트기 (위에서 본 둥근 만화 비행기, 기본: 코가 오른쪽)
  function drawJet(x, y, size, rot, shadow) {
    g.save(); g.translate(x, y); g.rotate(rot); const s = size / 100, lw = Math.max(1.6, 3 * s);
    const wing = () => { g.beginPath(); g.moveTo(10 * s, -6 * s); g.quadraticCurveTo(-6 * s, -44 * s, -20 * s, -44 * s); g.quadraticCurveTo(-24 * s, -20 * s, -18 * s, 0); g.quadraticCurveTo(-24 * s, 20 * s, -20 * s, 44 * s); g.quadraticCurveTo(-6 * s, 44 * s, 10 * s, 6 * s); g.closePath(); };
    const tail = () => { g.beginPath(); g.moveTo(-34 * s, 0); g.quadraticCurveTo(-42 * s, -20 * s, -50 * s, -18 * s); g.quadraticCurveTo(-48 * s, 0, -50 * s, 18 * s); g.quadraticCurveTo(-42 * s, 20 * s, -34 * s, 0); g.closePath(); };
    const body = () => { g.beginPath(); g.ellipse(0, 0, 50 * s, 10 * s, 0, 0, 7); };
    if (shadow) { g.fillStyle = INK; wing(); g.fill(); tail(); g.fill(); body(); g.fill(); g.restore(); return; }
    g.fillStyle = '#6488B6'; wing(); g.fill(); ink(lw); tail(); g.fill(); ink(lw);
    g.fillStyle = DBLUE; body(); g.fill(); soft(-10 * s, 10 * s, 'rgba(60,70,120,.25)'); body(); ink(lw);
    g.fillStyle = '#DDEBF5'; g.beginPath(); g.ellipse(24 * s, 0, 10 * s, 5 * s, 0, 0, 7); g.fill(); ink(lw * 0.6);
    g.fillStyle = GOLD; g.beginPath(); g.moveTo(-50 * s, -4 * s); g.quadraticCurveTo(-64 * s, 0, -50 * s, 4 * s); g.fill();
    g.fillStyle = CORAL; g.beginPath(); g.arc(-12 * s, -30 * s, 4 * s, 0, 7); g.arc(-12 * s, 30 * s, 4 * s, 0, 7); g.fill();
    g.restore();
  }
  // 수류탄 (카키색 둥근 몸통 + 반짝이는 심지)
  function drawGrenade(x, y, size, spin, now) {
    g.save(); g.translate(x, y); g.rotate(spin); const s = size / 100, lw = Math.max(1.6, 3 * s);
    g.fillStyle = KHAKI; g.beginPath(); g.ellipse(0, 6 * s, 22 * s, 26 * s, 0, 0, 7); g.fill(); soft(-20 * s, 32 * s, 'rgba(40,50,20,.3)');
    g.strokeStyle = '#55603F'; g.lineWidth = lw * 0.5; g.save(); g.beginPath(); g.ellipse(0, 6 * s, 22 * s, 26 * s, 0, 0, 7); g.clip();
    for (const k of [-9, 0, 9]) { g.beginPath(); g.moveTo(k * s, -22 * s); g.quadraticCurveTo(k * 1.3 * s, 6 * s, k * s, 34 * s); g.stroke(); }
    for (const k of [-4, 8, 20]) { g.beginPath(); g.moveTo(-24 * s, k * s); g.quadraticCurveTo(0, k * s + 3 * s, 24 * s, k * s); g.stroke(); }
    g.restore();
    g.fillStyle = 'rgba(255,246,223,.35)'; g.beginPath(); g.ellipse(-9 * s, -6 * s, 5 * s, 9 * s, -0.4, 0, 7); g.fill();
    g.beginPath(); g.ellipse(0, 6 * s, 22 * s, 26 * s, 0, 0, 7); ink(lw);
    g.fillStyle = '#C9B48A'; g.beginPath(); g.roundRect(-9 * s, -28 * s, 18 * s, 10 * s, 3 * s); g.fill(); ink(lw * 0.8);
    g.beginPath(); g.roundRect(6 * s, -28 * s, 7 * s, 26 * s, 3.5 * s); g.fill(); ink(lw * 0.8);
    g.beginPath(); g.arc(-14 * s, -24 * s, 6 * s, 0, 7); g.strokeStyle = GOLD; g.lineWidth = 3 * s; g.stroke();
    const on = Math.sin(now / 60) > 0; g.fillStyle = on ? '#FFD36B' : CORAL;
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, rr = (i % 2 ? 3.5 : 8) * s; g.lineTo(Math.cos(a) * rr, -36 * s + Math.sin(a) * rr); } g.closePath(); g.fill();
    g.restore();
  }
  // 박격포 조준점 (아이보리 밑선 + 코랄 레드 원)
  function drawReticle(x, y, r, now) {
    g.save(); g.translate(x, y); g.rotate(now / 600); g.lineCap = 'round';
    const ring = () => { g.beginPath(); g.arc(0, 0, r, 0, 7); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; g.moveTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4); g.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3); } };
    ring(); g.strokeStyle = IVORY; g.lineWidth = 9; g.stroke(); ring(); g.strokeStyle = INK; g.lineWidth = 6.5; g.stroke(); ring(); g.strokeStyle = RED; g.lineWidth = 4; g.stroke();
    g.fillStyle = RED; g.beginPath(); g.arc(0, 0, r * 0.15, 0, 7); g.fill(); ink(2);
    g.restore();
  }
  // 박격포탄 (아래로 떨어짐)
  function drawShell(x, y, size) {
    const s = size / 100, lw = Math.max(1.6, 3 * s); g.save(); g.translate(x, y);
    g.fillStyle = '#6488B6'; g.beginPath(); g.moveTo(-5 * s, -26 * s); g.quadraticCurveTo(-16 * s, -36 * s, -15 * s, -22 * s); g.lineTo(-5 * s, -16 * s); g.moveTo(5 * s, -26 * s); g.quadraticCurveTo(16 * s, -36 * s, 15 * s, -22 * s); g.lineTo(5 * s, -16 * s); g.fill(); ink(lw * 0.8);
    g.fillStyle = DBLUE; g.beginPath(); g.roundRect(-5 * s, -32 * s, 10 * s, 20 * s, 3 * s); g.fill(); ink(lw * 0.8);
    g.fillStyle = KHAKI; g.beginPath(); g.moveTo(0, 27 * s); g.quadraticCurveTo(16 * s, 12 * s, 12 * s, -13 * s); g.quadraticCurveTo(0, -17 * s, -12 * s, -13 * s); g.quadraticCurveTo(-16 * s, 12 * s, 0, 27 * s); g.closePath(); g.fill(); ink(lw);
    g.fillStyle = GOLD; g.beginPath(); g.roundRect(-12.5 * s, -7 * s, 25 * s, 5 * s, 2 * s); g.fill(); ink(lw * 0.5);
    g.restore();
  }
  // 공중 포격 예고 위치: 두 줄 사이, 제트기가 들어오는 쪽 바깥
  function airEdge(a) {
    const mid = a.k + 1;
    if (a.h) return { x: a.side ? OX + 5 * C + C * 0.52 : OX - C * 0.52, y: OY + mid * C, rot: a.side ? Math.PI : 0 };
    return { x: OX + mid * C, y: a.side ? OY + 5 * C + C * 0.52 : OY - C * 0.52, rot: a.side ? -Math.PI / 2 : Math.PI / 2 };
  }
  function drawShotgun(x, y, rot) {
    g.save(); g.translate(x, y); g.rotate(rot); const s = C / 115, lw = Math.max(1.6, 3 * s);
    g.fillStyle = ACORN; g.beginPath(); g.roundRect(10 * s, -10 * s, 36 * s, 20 * s, 8 * s); g.fill(); ink(lw);
    g.fillStyle = '#5F7FA8'; g.beginPath(); g.roundRect(-42 * s, -9 * s, 56 * s, 8 * s, 4 * s); g.fill(); ink(lw * 0.8);
    g.beginPath(); g.roundRect(-42 * s, 1 * s, 56 * s, 8 * s, 4 * s); g.fill(); ink(lw * 0.8);
    g.fillStyle = SAND; g.beginPath(); g.roundRect(-22 * s, -11 * s, 16 * s, 22 * s, 6 * s); g.fill(); ink(lw * 0.8);
    g.restore();
  }
  // 동글동글 먼지 구름 (폭발 연기)
  function puff(x, y, r, u, seed) {
    for (let i = 0; i < 6; i++) {
      const a = seed + (i / 6) * Math.PI * 2, d = r * (0.35 + u * 0.55), rr = r * (0.34 + 0.1 * Math.sin(seed + i)) * (1 + u * 0.4);
      g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, rr, 0, 7); g.fillStyle = IVORY; g.fill(); ink(Math.max(1.2, C * 0.018));
    }
  }
  // 배경 장식 (한 번 정해 두고 매번 같은 자리에)
  const deco = (() => { const R = rng(31), o = []; for (let i = 0; i < 26; i++) o.push({ x: R(), y: R(), k: R() < 0.55 ? 'tuft' : 'pebble', s: 0.6 + R() * 0.7, r: R() * 6 }); return o; })();

  // 움직이지 않는 부분(배경·장식·판·모래주머니·타일)은 화면 크기가 바뀔 때만 한 번 그려 둠 → 매 프레임은 그림 한 장만 붙임 (태블릿 렉 줄이기)
  function buildStatic() {
    const oc = document.createElement('canvas'); oc.width = Math.max(1, Math.round(W * dpr)); oc.height = Math.max(1, Math.round(H * dpr));
    const keepG = g, keepGrain = grain; g = oc.getContext('2d'); grain = g.createPattern(grainTile, 'repeat');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 배경: 따뜻한 도화지 + 풀 덤불·조약돌 (외곽선 없이 한 톤 어두운 색선)
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#F7EBD2'); bg.addColorStop(1, '#EEDCB8');
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = grain; g.fillRect(0, 0, W, H);
    for (const d of deco) {
      const x = d.x * W, y = d.y * H, s = C * 0.22 * d.s;
      if (x > OX - C * 0.6 && x < OX + C * 5.6 && y > OY - C * 0.6 && y < OY + C * 5.6) continue;
      g.lineCap = 'round';
      if (d.k === 'tuft') { g.strokeStyle = '#A9B77E'; g.lineWidth = Math.max(1.5, s * 0.18); for (const a of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + a * s * 0.6, y - s * 0.6, x + a * s * 1.1, y - s * (1.1 - Math.abs(a) * 0.4)); g.stroke(); } }
      else { g.fillStyle = '#E3CFA6'; g.beginPath(); g.ellipse(x, y, s * 0.6, s * 0.42, d.r, 0, 7); g.fill(); g.strokeStyle = '#CDB487'; g.lineWidth = 1.5; g.stroke(); }
    }
    // 판 그림자 + 흙 바닥
    const B0 = C * 0.2, L = C * 5 + B0 * 2;
    g.fillStyle = 'rgba(74,50,34,.16)'; wob(OX - B0 + C * 0.05, OY - B0 + C * 0.12, L, L, C * 0.3, 3); g.fill();
    g.fillStyle = '#D9BE8C'; wob(OX - B0, OY - B0, L, L, C * 0.3, 1); g.fill(); soft(OY - B0, OY - B0 + L); wob(OX - B0, OY - B0, L, L, C * 0.3, 1); ink(Math.max(2, C * 0.03));
    // 모래주머니 테두리 (배경 소품이라 캐릭터보다 얇은 선)
    for (let i = 0; i < 24; i++) {
      const t = i / 24, q = Math.floor(t * 4), f = t * 4 - q;
      const pt = [[OX - B0 + f * L, OY - B0], [OX - B0 + L, OY - B0 + f * L], [OX - B0 + L - f * L, OY - B0 + L], [OX - B0, OY - B0 + L - f * L]][q];
      const vert = q % 2 === 1, bw = C * (vert ? 0.24 : 0.36), bh = C * (vert ? 0.36 : 0.24);
      g.fillStyle = i % 2 ? SAND : '#F0D29E'; wob(pt[0] - bw / 2, pt[1] - bh / 2, bw, bh, C * 0.1, i, 0.5); g.fill(); soft(pt[1] - bh / 2, pt[1] + bh / 2);
      wob(pt[0] - bw / 2, pt[1] - bh / 2, bw, bh, C * 0.1, i, 0.5); ink(Math.max(1.4, C * 0.02));
      g.strokeStyle = 'rgba(74,50,34,.45)'; g.lineWidth = Math.max(1, C * 0.01); g.beginPath();
      if (vert) { g.moveTo(pt[0] - bw * 0.25, pt[1]); g.lineTo(pt[0] + bw * 0.25, pt[1]); } else { g.moveTo(pt[0], pt[1] - bh * 0.25); g.lineTo(pt[0], pt[1] + bh * 0.25); } g.stroke();
    }
    // 타일: 채도를 낮춘 풀밭 (색선 테두리 + 그레인 + 아래쪽 따뜻한 그림자)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const X = OX + x * C + 3, Y = OY + y * C + 3, S = C - 6;
      g.fillStyle = (x + y) % 2 ? '#B3C886' : '#C0D295'; wob(X, Y, S, S, C * 0.16, x * 7 + y * 3, 0.6); g.fill(); soft(Y, Y + S, 'rgba(110,125,60,.28)');
      g.fillStyle = 'rgba(255,246,223,.28)'; g.beginPath(); g.roundRect(X + S * 0.12, Y + S * 0.08, S * 0.5, S * 0.07, S * 0.035); g.fill();
      if ((x * 3 + y * 5) % 4 === 0) { g.strokeStyle = 'rgba(126,166,83,.55)'; g.lineWidth = Math.max(1, C * 0.014); g.lineCap = 'round'; for (const a of [-1, 0, 1]) { g.beginPath(); g.moveTo(X + S * 0.7, Y + S * 0.78); g.lineTo(X + S * 0.7 + a * S * 0.06, Y + S * 0.66); g.stroke(); } }
      wob(X, Y, S, S, C * 0.16, x * 7 + y * 3, 0.6); g.strokeStyle = '#93A96A'; g.lineWidth = Math.max(1.2, C * 0.016); g.stroke();
    }
    g = keepG; grain = keepGrain; staticCv = oc;
  }
  function draw(now, el) {
    if (!staticCv) buildStatic();
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#F2E3C5'; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    let sx = 0, sy = 0; if (shake > 0.2) { sx = (Math.random() - 0.5) * shake; sy = (Math.random() - 0.5) * shake; shake *= 0.88; }
    g.save(); g.translate(sx, sy);
    g.drawImage(staticCv, 0, 0, W, H);
    // 예고: 코랄 칸은 처음 잠깐만 깜빡, 무기 그림은 공격 순간까지 남음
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
          const X = OX + (c % N) * C + 3, Y = OY + Math.floor(c / N) * C + 3, S = C - 6;
          g.fillStyle = `rgba(224,122,104,${0.7 * on * (1 - fu * 0.35)})`; wob(X, Y, S, S, C * 0.16, c, 0.6); g.fill();
          g.setLineDash([C * 0.09, C * 0.07]); g.strokeStyle = `rgba(74,50,34,${0.8 * on})`; g.lineWidth = Math.max(2, C * 0.03); g.stroke(); g.setLineDash([]);
        }
      }
      const pulse = 1 + 0.06 * Math.sin(now / (prog > 0.7 ? 45 : 110));
      if (a.type === 'pistol' || a.type === 'dual') {
        const e = place(edgePos(a.h, a.side, a.k), a.h, a.side);
        badge(e.x, e.y, C * 0.42 * pulse, prog);
        if (a.type === 'dual') { const o = C * 0.14; for (const sg of [-1, 1]) drawPistol(e.x + (a.h ? 0 : sg * o), e.y + (a.h ? sg * o : 0), e.rot, e.flip, 0.6); }
        else drawPistol(e.x, e.y, e.rot, e.flip, 0.7);
      } else if (a.type === 'shotgun') {
        const e = place(edgePos(a.h, a.side, a.c), a.h, a.side); badge(e.x, e.y, C * 0.44 * pulse, prog);
        drawShotgun(e.x, e.y, a.h ? (a.side ? 0 : Math.PI) : (a.side ? Math.PI / 2 : -Math.PI / 2));
      } else if (a.type === 'grenade') {
        // 던져진 수류탄이 날아와 2x2 가운데에 떨어짐
        const mx = OX + (a.x0 + 1) * C, my = OY + (a.y0 + 1) * C, fl = Math.min(1, prog / 0.35);
        const hx = mx + (1 - fl) * C * 1.5, hy = my - Math.sin(fl * Math.PI) * C * 1.2 - (1 - fl) * C * 0.5;
        g.fillStyle = 'rgba(74,50,34,.22)'; g.beginPath(); g.ellipse(mx, my + C * 0.35, C * 0.4, C * 0.12, 0, 0, 7); g.fill();
        if (fl >= 1) badge(mx, my, C * 0.48 * pulse, prog);
        drawGrenade(hx, hy + C * 0.05, C * 1.2 * pulse, fl < 1 ? fl * 6 : 0.25, now);
      } else if (a.type === 'mortar') {
        const mx = cx(a.cx), my = cy(a.cy);
        drawReticle(mx, my, C * 0.42 * pulse, now);
        if (prog > 0.45) { const f = (prog - 0.45) / 0.55; drawShell(mx, my - (1 - f) * C * 4.5, C * 0.9); }
      } else if (a.type === 'air') {
        const e = place(airEdge(a), a.h, a.side); badge(e.x, e.y, C * 0.44 * pulse, prog); drawJet(e.x, e.y, C * 0.66, e.rot);
      }
    }
    // 제트기 통과 (타격 0.7초 전 ~ 0.3초 후)
    for (const a of sched) if (a.type === 'air') {
      const s = a.strikes[0], u = (el - (s - 700)) / 1000; if (u < 0 || u > 1) continue;
      const along = -C + u * (C * 7), mid = a.k + 1;
      const x = a.h ? (a.side ? OX + 6 * C - along : OX - C + along) : OX + mid * C;
      const y = a.h ? OY + mid * C : (a.side ? OY + 6 * C - along : OY - C + along);
      const rot = a.h ? (a.side ? Math.PI : 0) : (a.side ? -Math.PI / 2 : Math.PI / 2);
      g.save(); g.globalAlpha = 0.16; g.translate(C * 0.25, C * 0.35); drawJet(x, y, C * 2, rot, true); g.restore();
      drawJet(x, y, C * 2, rot);
    }
    // 타격 효과: 따뜻한 노란 총알 줄 / 동글동글 폭발 구름
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i], u = (el - f.t0) / 450; if (u > 1) { fxs.splice(i, 1); continue; }
      if (f.die) continue;
      const a = f.a;
      g.save(); g.globalAlpha = 1 - u * u;
      if (a.type === 'pistol' || a.type === 'dual') {
        const L2 = a.h ? [OX - C * 0.3, cy(a.k), OX + 5 * C + C * 0.3, cy(a.k)] : [cx(a.k), OY - C * 0.3, cx(a.k), OY + 5 * C + C * 0.3];
        g.lineCap = 'round'; g.beginPath(); g.moveTo(L2[0], L2[1]); g.lineTo(L2[2], L2[3]);
        g.strokeStyle = INK; g.lineWidth = C * 0.14 * (1 - u) + 5; g.stroke();
        g.strokeStyle = '#FFD36B'; g.lineWidth = C * 0.14 * (1 - u) + 2; g.stroke();
        g.strokeStyle = IVORY; g.lineWidth = 2; g.stroke();
      } else {
        for (const c of a.area) {
          const x = cx(c % N), y = cy(Math.floor(c / N));
          puff(x, y, C * 0.3, u, c * 1.7);
          g.fillStyle = '#FFD36B'; g.beginPath(); g.arc(x, y, C * (0.16 + u * 0.12), 0, 7); g.fill(); ink(Math.max(1.4, C * 0.02));
          g.fillStyle = CORAL; g.beginPath(); g.arc(x, y, C * (0.08 + u * 0.06), 0, 7); g.fill();
        }
        if (a.type === 'shotgun') { g.fillStyle = INK; for (const c of a.area) for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(cx(c % N) + Math.sin(c * 7 + k) * C * 0.3, cy(Math.floor(c / N)) + Math.cos(c * 3 + k) * C * 0.3, Math.max(2, C * 0.03), 0, 7); g.fill(); } }
      }
      g.restore();
    }
    // 캐릭터
    const deadNow = el < deadUntil;
    vis.x += (px - vis.x) * 0.45; vis.y += (py - vis.y) * 0.45;
    const bx = OX + (vis.x + 0.5) * C, by = OY + (vis.y + 0.9) * C;
    if (!deadNow) {
      const inv = el < safeUntil, alpha = inv ? 0.35 + 0.65 * (Math.sin(now / 45) > 0 ? 1 : 0) : 1;
      g.fillStyle = 'rgba(74,50,34,.2)'; g.beginPath(); g.ellipse(bx, by - 2, C * 0.3, C * 0.08, 0, 0, 7); g.fill();
      g.globalAlpha = alpha; const mv = Math.min(1, Math.hypot(px - vis.x, py - vis.y) * 3); // 이동 중인 정도
      drawBear(g, bx, by - Math.sin(mv * Math.PI / 2) * C * 0.1, C * 0.82, { face, rot: face * mv * 0.06, mood: 'happy', look: 'army' }); g.globalAlpha = 1; // 가만히 있으면 그대로, 움직일 때만 살짝 깡총
      if (inv) { g.setLineDash([C * 0.08, C * 0.06]); g.strokeStyle = DBLUE; g.lineWidth = 3; g.beginPath(); g.arc(bx, by - C * 0.4, C * 0.48, 0, 7); g.stroke(); g.setLineDash([]); }
    } else {
      drawBear(g, bx, by, C * 0.82, { face, mood: 'oops', look: 'army' }); // 맞으면 다시 일어날 때까지 쓰러진 그림
    }
    g.restore();
    // 부활 대기 안내 (크림 말풍선 + 코코아 테두리)
    if (deadNow && active) {
      const left = Math.ceil((deadUntil - el) / 1000);
      const bw = C * 3.4, bh = C * 0.62, bxx = OX + C * 2.5 - bw / 2, byy = OY + C * 0.2;
      g.fillStyle = IVORY; wob(bxx, byy, bw, bh, bh / 2, 5, 0.6); g.fill(); soft(byy, byy + bh); wob(bxx, byy, bw, bh, bh / 2, 5, 0.6); ink(Math.max(2.5, C * 0.035));
      g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `${Math.round(C * 0.32)}px Jua, sans-serif`; g.fillText(`💫 앗! 부활까지 ${left}초`, OX + C * 2.5, byy + bh / 2 + 1);
    }
    // 점수는 위쪽 막대(HUD)에 표시
    const sc = score(); if (sc !== lastScore) { lastScore = sc; ctx.setProgress(`⭐ ${sc}점`); }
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
