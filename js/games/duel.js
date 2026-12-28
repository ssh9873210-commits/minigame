// 기사의 대결: 기사 곰 vs 고블린 1:1
// 1) 고블린이 이번에 칠 곳(상단·중단·하단)을 순서대로 하나씩 보여 줌 → 2) 순서를 기억해 방어를 차례로 고름
// 3) 고블린이 차례로 공격: 같은 높이를 막으면 패링, 틀리면 피격(남은 공격 취소·반격 없음 → 새 공격 순서)
// 4) 모두 막으면 기사의 반격 → 고블린 체력 -1. 체력 0이면 승리(빨리 이길수록 높은 순위)
// 움직임은 캔버스 가이드대로: 발끝(아래 가운데) 기준 정렬, 예비 동작 0.35초 · 타격 0.06초 · 회복 0.18초,
// 패링 성공 시 히트스톱 0.08초 · 화면 흔들림 ±3px · 밀려남 8px, 찌그러짐·늘어남(squash & stretch)
import { pixelRatio, watchSize } from '../perf.js';
import { rng, randInt } from '../rng.js';

export const HP = 5;                    // 반격 5번이면 승리
export const LENS = [3, 4, 5, 5, 6];    // 반격 1번째 3개 · 2번째 4개 · 3~4번째 5개 · 마지막 5번째 6개를 막아야 함
const SHOW_MS = 650, GAP_MS = 220; // 공격 예고: 한 개 보여 주는 시간 · 사이 간격
// 방어 고르는 제한 시간: 기본 1.5초 + 공격 1개당 0.8초 (3개 3.9초 · 4개 4.7초 · 5개 5.5초). 시간 안에 못 고른 공격은 그대로 맞음
export const inputMs = (n) => 1500 + 800 * n;
const HK = ['상단', '중단', '하단'], HC = ['h', 'm', 'l'], HICON = ['⬆', '➡', '⬇'];
const IDLE_G = 'g_m2'; // 고블린 기본 자세 (곤봉을 어깨 뒤로)
const IMG = new URL('../../img/duel/', import.meta.url).href;
// 프레임 정보 [발 x, 발 y, 크기 보정(시트마다 그림 크기가 달라 같은 키로 맞춤, 키 1000 기준)]
const FR = {k_ph0: [169, 419, 2.237], k_ph1: [171, 419, 2.237], k_ph2: [204, 427, 2.237], k_pm0: [127, 266, 3.311], k_pm1: [130, 265, 3.311], k_pm2: [141, 264, 3.311], k_pl0: [145, 258, 3.311], k_pl1: [164, 262, 3.311], k_pl2: [154, 262, 3.311], k_hit0: [149, 359, 2.513], k_hit1: [138, 359, 2.513], k_hit2: [156, 333, 2.513], k_hit3: [175, 333, 2.513], k_atk0: [185, 362, 2.564], k_atk1: [163, 369, 2.564], k_atk2: [156, 360, 2.564], k_atk3: [166, 364, 2.564], g_h0: [73, 179, 6.250], g_h1: [131, 170, 6.250], g_h2: [96, 146, 6.250], g_m0: [120, 154, 6.250], g_m1: [147, 153, 6.250], g_m2: [57, 161, 6.250], g_l0: [132, 142, 6.250], g_l1: [114, 146, 6.250], g_l2: [94, 142, 6.250], g_hit0: [199, 332, 3.077], g_hit1: [144, 317, 3.077], g_hit2: [240, 285, 3.077], g_hit3: [153, 251, 3.077]};

/** 공격 순서 (같은 시드 → 모든 학생이 같은 순서. 반격 횟수·실패 횟수에 따라 정해짐) */
export function makeSeq(seed, level, attempt) {
  const r = rng(((seed ^ 0xd0e1) + level * 7919 + attempt * 104729) >>> 0);
  const n = LENS[Math.min(level, LENS.length - 1)];
  for (;;) {
    const s = Array.from({ length: n }, () => randInt(r, 3));
    if (new Set(s).size > 1) return s; // 전부 같은 높이는 피함
  }
}

export default function create(stage, ctx) {
  stage.classList.add('g-duel');
  stage.innerHTML = `<div class="du-hud"><div class="du-boss"><span class="du-name">고블린</span><span class="du-hp"></span></div><div class="du-combo">🛡️ 막기 <b>0</b>연속</div></div>
    <canvas class="du-cv"></canvas><div class="du-say"></div>
    <div class="du-pad"><div class="du-tbar" hidden><i></i><span></span></div><div class="du-slots"></div><div class="du-btns">
      <button class="du-b" data-h="0"><span class="du-i">⬆</span>상단 방어</button><button class="du-b" data-h="1"><span class="du-i">➡</span>중단 방어</button><button class="du-b" data-h="2"><span class="du-i">⬇</span>하단 방어</button><button class="du-b undo" data-h="-1">↩<span>지우기</span></button>
    </div></div>`;
  const cv = stage.querySelector('.du-cv'), g = cv.getContext('2d');
  const sayEl = stage.querySelector('.du-say'), slotsEl = stage.querySelector('.du-slots'), hpEl = stage.querySelector('.du-hp'), comboEl = stage.querySelector('.du-combo b');
  const btns = [...stage.querySelectorAll('.du-b')];
  const tbar = stage.querySelector('.du-tbar'), tfill = tbar.querySelector('i'), ttxt = tbar.querySelector('span');
  const font = getComputedStyle(stage).fontFamily || 'sans-serif';

  // ---------- 그림 불러오기 ----------
  const imgs = {};
  const ready = Promise.all(Object.keys(FR).map((k) => new Promise((res) => { const im = new Image(); im.onload = im.onerror = res; im.src = IMG + k + '.webp'; imgs[k] = im; })));
  let grain = null; { const im = new Image(); im.onload = () => (grain = im); im.src = new URL('../../img/grain.png', import.meta.url).href; }

  // ---------- 상태 ----------
  const st = { level: 0, attempt: 0, hp: HP, combo: 0, hits: 0, phase: 'wait', seq: [], input: [], tele: null, cur: -1, won: false };
  const knight = { f: 'k_atk3', dx: 0, lift: 0, sx: 1, sy: 1, flash: 0, fc: '#E07A68', fa: 0.42 };
  const gob = { f: IDLE_G, dx: 0, lift: 0, sx: 1, sy: 1, flash: 0, fc: '#FFF6DF', fa: 0.3 };
  let W = 0, H = 0, dpr = 1, ground = 0, ch = 0, kx = 0, gx = 0, bg = null;
  let gt = 0, extra = 0, last = 0, hitstop = 0, shakeT = 0, shakeA = 0, raf = 0, gone = false, active = false;
  const waits = [], tweens = [], parts = [], floats = [];

  function layout() {
    dpr = pixelRatio();
    W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const tall = H > W * 0.9; ground = H * (tall ? 0.8 : 0.86); ch = Math.min(H * 0.62, W * (tall ? 0.34 : 0.27)); // ch = 캐릭터 키
    kx = W * 0.5 - ch * 0.95; gx = W * 0.5 + ch * 0.95;
    bg = null;
  }
  const ro = watchSize(cv, layout); layout();

  // ---------- 게임 시간 (히트스톱 동안 멈춤) ----------
  const wait = (ms) => new Promise((res) => waits.push({ at: gt + ms, res }));
  function tween(o, k, to, ms, ease = (t) => 1 - (1 - t) * (1 - t)) { for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].o === o && tweens[i].k === k) tweens.splice(i, 1); tweens.push({ o, k, from: o[k], to, t0: gt, ms, ease }); }
  const squash = (a, sx, sy) => { a.sx = sx; a.sy = sy; };
  const shake = (amp, ms = 160) => { shakeA = amp; shakeT = ms; };
  const stopFor = (ms) => { hitstop = Math.max(hitstop, ms); };
  const guard = () => { if (gone) throw new Error('gone'); };

  // 부딪힌 곳 (기사 방패 앞) · 높이별
  const hitY = (h) => ground - ch * [0.66, 0.36, 0.13][h];
  const shieldX = () => kx + knight.dx + ch * 0.36;
  function sparks(x, y, n, cols, sp = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (120 + Math.random() * 260) * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, max: 380 + Math.random() * 260, r: 3 + Math.random() * 5, c: cols[i % cols.length], star: i % 3 === 0 }); }
  }
  function dust(x, y) { for (let i = 0; i < 10; i++) parts.push({ x: x + (Math.random() - 0.5) * 40, y, vx: (Math.random() - 0.2) * 160, vy: -Math.random() * 80, life: 0, max: 500 + Math.random() * 300, r: 6 + Math.random() * 8, c: 'rgba(232,195,142,.8)', puff: true }); }
  const float = (text, x, y, c, big) => floats.push({ text, x, y, c, life: 0, big });

  // ---------- 화면 ----------
  function say(t) { sayEl.innerHTML = t; }
  function hud() {
    hpEl.innerHTML = Array.from({ length: HP }, (_, i) => `<i class="${i < st.hp ? 'on' : ''}"></i>`).join('');
    comboEl.textContent = st.combo;
    ctx.setProgress(`⚔️ 반격 ${st.hits}/${HP}`);
  }
  function slots() {
    const n = st.seq.length;
    slotsEl.innerHTML = Array.from({ length: n }, (_, i) => {
      const v = st.input[i], cls = ['du-s'];
      if (st.phase === 'input' && i === st.input.length) cls.push('next');
      if (st.phase === 'fight' && i === st.cur) cls.push('cur');
      if (st.res && st.res[i] === 1) cls.push('ok'); if (st.res && st.res[i] === -1) cls.push('bad');
      return `<span class="${cls.join(' ')}">${v == null ? (st.phase === 'tele' && st.tele && i <= st.tele.i ? '❗' : '?') : `<b>${HICON[v]}</b>${HK[v]}`}</span>`;
    }).join('');
    const can = st.phase === 'input' && active;
    btns.forEach((b) => (b.disabled = !can || (b.dataset.h === '-1' && !st.input.length)));
  }

  function drawBG() {
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const b = c.getContext('2d'); b.scale(dpr, dpr);
    const sky = b.createLinearGradient(0, 0, 0, ground); sky.addColorStop(0, '#FFF6DF'); sky.addColorStop(1, '#FCE5B4'); b.fillStyle = sky; b.fillRect(0, 0, W, H);
    const line = 'rgba(74,50,34,.45)';
    // 먼 언덕 두 겹
    const hill = (y0, amp, col, seed) => { b.beginPath(); b.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) b.lineTo(x, y0 - amp * (0.5 + 0.5 * Math.sin(x / W * 5 + seed)) - amp * 0.3 * Math.sin(x / W * 13 + seed * 2)); b.lineTo(W, H); b.closePath(); b.fillStyle = col; b.fill(); b.strokeStyle = line; b.lineWidth = 1.5; b.stroke(); };
    const hh = Math.max(ch, ground * 0.45); hill(ground - hh * 0.75, hh * 0.22, '#D9DDB0', 1); hill(ground - hh * 0.42, hh * 0.18, '#B9C98F', 3);
    // 눈 쌓인 전나무
    const tree = (x, s) => { const y = ground - ch * 0.3; b.fillStyle = '#8B5A3C'; b.fillRect(x - s * 0.06, y - s * 0.1, s * 0.12, s * 0.16); for (let k = 0; k < 3; k++) { const ty = y - s * 0.1 - k * s * 0.24, w = s * (0.42 - k * 0.1); b.beginPath(); b.moveTo(x, ty - s * 0.38); b.quadraticCurveTo(x + w * 0.5, ty - s * 0.1, x + w, ty); b.quadraticCurveTo(x, ty + s * 0.05, x - w, ty); b.quadraticCurveTo(x - w * 0.5, ty - s * 0.1, x, ty - s * 0.38); b.fillStyle = '#7E9E5C'; b.fill(); b.strokeStyle = line; b.lineWidth = 1.5; b.stroke(); b.beginPath(); b.moveTo(x, ty - s * 0.38); b.quadraticCurveTo(x + w * 0.22, ty - s * 0.26, x + w * 0.35, ty - s * 0.22); b.quadraticCurveTo(x, ty - s * 0.18, x - w * 0.35, ty - s * 0.22); b.quadraticCurveTo(x - w * 0.22, ty - s * 0.26, x, ty - s * 0.38); b.fillStyle = '#FFF6DF'; b.fill(); } };
    [[0.06, 0.9], [0.17, 0.65], [0.85, 0.8], [0.95, 0.6]].forEach(([fx, s]) => tree(W * fx, ch * s));
    // 땅
    b.beginPath(); b.moveTo(0, ground - 6); for (let x = 0; x <= W + 20; x += 24) b.lineTo(x, ground - 6 + Math.sin(x * 0.07) * 2); b.lineTo(W, H); b.lineTo(0, H); b.closePath();
    const gd = b.createLinearGradient(0, ground, 0, H); gd.addColorStop(0, '#E8C38E'); gd.addColorStop(1, '#DDB27C'); b.fillStyle = gd; b.fill(); b.strokeStyle = 'rgba(74,50,34,.6)'; b.lineWidth = 2; b.stroke();
    b.fillStyle = 'rgba(139,90,60,.18)'; for (let i = 0; i < 14; i++) { b.beginPath(); b.ellipse((i * 97.3) % W, ground + 8 + ((i * 37) % Math.max(8, H - ground - 12)), 10 + (i % 3) * 6, 3, 0, 0, Math.PI * 2); b.fill(); }
    b.strokeStyle = '#7EA653'; b.lineWidth = 2; b.lineCap = 'round'; for (let i = 0; i < 18; i++) { const x = (i * 71.7 + 13) % W, y = ground - 4; b.beginPath(); b.moveTo(x - 4, y - 7); b.lineTo(x, y); b.lineTo(x + 1, y - 9); b.moveTo(x, y); b.lineTo(x + 5, y - 6); b.stroke(); }
    if (grain) { b.globalAlpha = 0.35; b.fillStyle = b.createPattern(grain, 'repeat'); b.fillRect(0, 0, W, H); b.globalAlpha = 1; }
    return c;
  }

  const tint = document.createElement('canvas'), tg = tint.getContext('2d');
  const scaled = new Map(); // 프레임 이름 → 화면 크기로 줄인 그림
  function sprite(a, x, face) {
    const im = imgs[a.f], fr = FR[a.f]; if (!im || !im.complete || !im.naturalWidth) return;
    const k = (ch / 1000) * fr[2];
    g.save(); g.translate(x + a.dx, ground - a.lift);
    // 그림자
    g.save(); g.scale(1, 1); g.fillStyle = 'rgba(74,50,34,.16)'; g.beginPath(); g.ellipse(0, a.lift + 2, ch * 0.32 * (1 - Math.min(0.5, a.lift / ch)), ch * 0.045, 0, 0, Math.PI * 2); g.fill(); g.restore();
    // 큰 원본을 매 프레임 줄여 그리지 않도록, 화면 크기로 한 번 줄여 둔 그림을 씀
    const kd = k * dpr; let sc = scaled.get(a.f);
    if (!sc || sc.kd !== kd) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * kd)); c.height = Math.max(1, Math.round(im.naturalHeight * kd)); const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(im, 0, 0, c.width, c.height); sc = { c, kd }; scaled.set(a.f, sc); }
    g.scale(a.sx * face, a.sy);
    let src = sc.c;
    if (a.flash > 0) { if (tint.width !== src.width || tint.height !== src.height) { tint.width = src.width; tint.height = src.height; } else tg.clearRect(0, 0, tint.width, tint.height); tg.globalCompositeOperation = 'source-over'; tg.drawImage(src, 0, 0); tg.globalCompositeOperation = 'source-atop'; tg.globalAlpha = Math.min(1, a.flash) * a.fa; tg.fillStyle = a.fc; tg.fillRect(0, 0, tint.width, tint.height); tg.globalAlpha = 1; src = tint; }
    g.drawImage(src, -fr[0] * k, -fr[1] * k, src.width / dpr, src.height / dpr);
    g.restore();
  }
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function drawTele() {
    const t = st.tele; if (!t) return;
    const h = t.h, y = hitY(h), x = kx + ch * 0.12;
    // 기사 쪽: 맞을 높이에 경고 표시
    const pulse = 0.5 + 0.5 * Math.sin(gt / 70);
    g.save(); g.globalAlpha = 0.55 + 0.35 * pulse; g.strokeStyle = '#E07A68'; g.lineWidth = 4; g.setLineDash([10, 8]);
    rr(x - ch * 0.5, y - ch * 0.12, ch * 1, ch * 0.24, ch * 0.12); g.stroke();
    g.globalAlpha = 0.9; g.fillStyle = '#E07A68'; g.font = `${Math.round(ch * 0.14)}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeStyle = '#FFF6DF'; g.setLineDash([]); g.strokeText('!', x + ch * 0.62, y); g.fillText('!', x + ch * 0.62, y); g.restore();
    // 고블린 머리 위 말풍선
    const bx = gx + gob.dx, by = ground - ch * 1.08, bw = ch * 1.05, bh = ch * 0.34;
    g.save(); g.fillStyle = '#FFF6DF'; g.strokeStyle = '#4A3222'; g.lineWidth = 3; rr(bx - bw / 2, by - bh / 2, bw, bh, bh * 0.45); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(bx - 10, by + bh / 2 - 1); g.lineTo(bx + 2, by + bh / 2 + 14); g.lineTo(bx + 12, by + bh / 2 - 1); g.fill(); g.stroke();
    g.fillStyle = '#4A3222'; g.font = `${Math.round(bh * 0.5)}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`${HICON[h]} ${HK[h]}!`, bx + bh * 0.28, by + 2);
    const nr = bh * 0.3, nx = bx - bw / 2 + bh * 0.48; g.beginPath(); g.arc(nx, by, nr, 0, Math.PI * 2); g.fillStyle = '#F29B8D'; g.fill(); g.stroke();
    g.fillStyle = '#4A3222'; g.font = `${Math.round(nr * 1.1)}px ${font}`; g.fillText(`${t.i + 1}`, nx, by + 1);
    g.restore();
  }
  function drawFx(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life += dt; if (p.life > p.max) { parts.splice(i, 1); continue; }
      const k = 1 - p.life / p.max; p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vy += (p.puff ? -20 : 500) * dt / 1000; p.vx *= p.puff ? 0.97 : 0.99;
      g.save(); g.globalAlpha = Math.min(1, k * 1.4); g.fillStyle = p.c;
      if (p.star) { g.translate(p.x, p.y); g.rotate(p.life / 120); const r = p.r * 1.6; g.beginPath(); for (let j = 0; j < 8; j++) { const rad = j % 2 ? r * 0.35 : r, a = j * Math.PI / 4; g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); } g.closePath(); g.fill(); g.strokeStyle = 'rgba(74,50,34,.5)'; g.lineWidth = 1; g.stroke(); }
      else { g.beginPath(); g.arc(p.x, p.y, p.r * (p.puff ? 1 + (1 - k) : k), 0, Math.PI * 2); g.fill(); }
      g.restore();
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.life += dt; if (f.life > 900) { floats.splice(i, 1); continue; }
      const k = f.life / 900, s = f.big ? 1.25 : 1, pop = Math.min(1, f.life / 120);
      g.save(); g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; g.font = `${Math.round(ch * 0.15 * s * (0.7 + 0.3 * pop))}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 6; g.strokeStyle = '#4A3222'; g.lineJoin = 'round'; g.strokeText(f.text, f.x, f.y - k * ch * 0.25); g.fillStyle = f.c; g.fillText(f.text, f.x, f.y - k * ch * 0.25); g.restore();
    }
  }

  function frame(now) {
    if (gone) return;
    const realDt = last ? Math.min(50, now - last) : 16; last = now;
    let dt = realDt;
    if (hitstop > 0) { hitstop -= realDt; dt = 0; } // 히트스톱: 게임 시간 정지
    const sl = window.__duSlow ?? 1; dt = dt * sl + extra; extra = 0; gt += dt;
    for (let i = waits.length - 1; i >= 0; i--) if (gt >= waits[i].at) { const w = waits.splice(i, 1)[0]; w.res(); }
    for (let i = tweens.length - 1; i >= 0; i--) { const t = tweens[i], p = Math.min(1, (gt - t.t0) / t.ms); t.o[t.k] = t.from + (t.to - t.from) * t.ease(p); if (p >= 1) tweens.splice(i, 1); }
    for (const a of [knight, gob]) { const r = Math.min(1, dt / 1000 * 14); a.sx += (1 - a.sx) * r; a.sy += (1 - a.sy) * r; a.flash = Math.max(0, a.flash - dt / 260); }
    if (W && H) {
      if (!bg) bg = drawBG();
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      let ox = 0, oy = 0; if (shakeT > 0) { shakeT -= realDt; ox = (Math.random() * 2 - 1) * shakeA; oy = (Math.random() * 2 - 1) * shakeA; }
      g.drawImage(bg, 0, 0);
      g.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
      // 공격하는 쪽을 앞에 그림
      if (st.phase === 'counter') { sprite(gob, gx, 1); sprite(knight, kx, 1); } else { sprite(knight, kx, 1); sprite(gob, gx, 1); }
      drawTele(); drawFx(dt); inputClock();
    }
    raf = requestAnimationFrame(frame);
  }

  // ---------- 진행 ----------
  async function round() {
    guard();
    st.seq = makeSeq(ctx.seed, st.level, st.attempt); st.input = []; st.res = null; st.cur = -1;
    st.phase = 'tele'; knight.f = 'k_atk3'; gob.f = IDLE_G; slots();
    say(`👀 고블린이 공격할 곳을 <b>${st.seq.length}번</b> 알려 줘요. 순서를 기억하세요!`);
    await wait(700); guard();
    for (let i = 0; i < st.seq.length; i++) {
      const h = st.seq[i];
      st.tele = { i, h }; gob.f = `g_${HC[h]}0`; squash(gob, 1.08, 0.92); ctx.sfx.tap(); slots();
      await wait(SHOW_MS); guard();
      st.tele = null; gob.f = IDLE_G; squash(gob, 0.97, 1.03);
      await wait(GAP_MS); guard();
    }
    st.phase = 'input'; st.deadline = gt + inputMs(st.seq.length); tbar.hidden = false; slots();
    say(`🛡️ 기억한 순서대로 <b>방어</b>를 고르세요! (${(inputMs(st.seq.length) / 1000).toFixed(1)}초 안에)`);
  }
  function choose(h) {
    if (!active || st.phase !== 'input') return;
    if (h < 0) { if (st.input.length) { st.input.pop(); ctx.sfx.tap(); slots(); } return; }
    st.input.push(h); ctx.sfx.step ? ctx.sfx.step(st.input.length) : ctx.sfx.tap(); slots();
    if (st.input.length === st.seq.length) fight().catch(() => {});
  }
  // 제한 시간 표시 · 시간 초과면 고른 데까지만 방어하고 공격 시작
  function inputClock() {
    if (st.phase !== 'input') return;
    const left = Math.max(0, st.deadline - gt), f = left / inputMs(st.seq.length);
    tfill.style.transform = `scaleX(${f})`; tbar.classList.toggle('warn', f < 0.35); ttxt.textContent = `⏱ ${(left / 1000).toFixed(1)}초`;
    if (left <= 0 && active) { ctx.sfx.bad(); fight(true).catch(() => {}); }
  }
  async function fight(late) {
    st.phase = 'fight'; st.res = []; tbar.hidden = true; slots();
    say(late ? `⏰ 시간 초과! ${st.input.length ? `고른 ${st.input.length}개까지만 막을 수 있어요.` : '방어를 하나도 못 골랐어요.'}` : '⚔️ 고블린의 공격!');
    await wait(350); guard();
    const lunge = Math.max(0, gx - kx - ch * 1.25);
    for (let i = 0; i < st.seq.length; i++) {
      const a = st.seq[i], d = st.input[i], c = HC[a]; st.cur = i; slots();
      // 예비 동작 0.35초 (고블린 몸을 웅크림 · 기사는 고른 높이로 방패 준비)
      gob.f = `g_${c}0`; squash(gob, 1.1, 0.9); knight.f = d == null ? 'k_atk3' : `k_p${HC[d]}0`; squash(knight, 1.04, 0.96);
      await wait(350); guard();
      // 타격 0.06초
      gob.f = `g_${c}1`; tween(gob, 'dx', -lunge, 60, (t) => t); squash(gob, 0.92, 1.08); ctx.sfx.step && ctx.sfx.step(i);
      await wait(60); guard();
      if (a === d) {
        // 패링 성공: 히트스톱 · 흔들림 · 불꽃 · 몸이 눌렸다(0.85) 튕겨 늘어남(1.1)
        knight.f = `k_p${c}1`; squash(knight, 1.15, 0.85); stopFor(80); shake(3); ctx.sfx.bang();
        sparks(shieldX(), hitY(a), 16, ['#FFF6DF', '#F7D064', '#F2B04A']);
        st.res[i] = 1; st.combo++; hud(); slots(); float(st.combo >= 2 ? `막았다! ×${st.combo}` : '막았다!', shieldX() + ch * 0.2, ground - ch * 1.02, '#A9C77E');
        await wait(60); guard();
        knight.f = `k_p${c}2`; squash(knight, 0.95, 1.1); gob.f = `g_${c}2`; tween(gob, 'dx', -lunge + 8 + ch * 0.06, 180); tween(knight, 'dx', -8, 120);
        await wait(180); guard();
        tween(gob, 'dx', 0, 220); tween(knight, 'dx', 0, 200); gob.f = IDLE_G; knight.f = 'k_atk3';
        await wait(240); guard();
      } else {
        // 방어 실패: 피격 · 남은 공격 취소 · 반격 없음
        st.res[i] = -1; st.combo = 0; hud(); slots();
        knight.f = 'k_hit0'; knight.flash = 1; squash(knight, 1.12, 0.88); stopFor(90); shake(6, 240); ctx.sfx.bad(); ctx.sfx.bang();
        sparks(shieldX() - ch * 0.15, hitY(a), 10, ['#F29B8D', '#E07A68', '#FFF6DF'], 0.8);
        float(d == null ? '방어 못 함!' : `${HK[a]} 공격에 맞았어요!`, kx, ground - ch * 1.05, '#F29B8D', true);
        await wait(120); guard();
        knight.f = 'k_hit1'; await wait(130); guard();
        knight.f = 'k_hit2'; gob.f = `g_${c}2`; tween(knight, 'dx', -ch * 0.28, 220); await wait(240); guard();
        knight.f = 'k_hit3'; tween(gob, 'dx', 0, 300); gob.f = IDLE_G; say(d == null ? `⏰ ${i + 1}번째 공격(${HK[a]})은 방어를 고르지 못해 맞았어요… 다시 공격이 와요.` : `💥 ${i + 1}번째 공격(${HK[a]})을 막지 못했어요… 반격 실패! 다시 공격이 와요.`);
        await wait(900); guard();
        tween(knight, 'dx', 0, 300); knight.f = 'k_atk3'; await wait(400); guard();
        st.attempt++; return round();
      }
    }
    st.cur = -1; slots(); return counter();
  }
  async function counter() {
    st.phase = 'counter'; say('✨ 모두 막았어요! <b>반격!</b>'); ctx.sfx.go();
    const reach = Math.max(0, gx - kx - ch * 0.82);
    knight.f = 'k_atk0'; squash(knight, 1.1, 0.9); await wait(300); guard();
    knight.f = 'k_atk1'; tween(knight, 'dx', reach, 160); squash(knight, 0.94, 1.06); await wait(170); guard();
    knight.f = 'k_atk2'; squash(knight, 1.12, 0.9);
    gob.f = 'g_hit0'; gob.flash = 1; squash(gob, 1.15, 0.85); stopFor(110); shake(7, 260); ctx.sfx.boom(); ctx.sfx.bang();
    sparks(gx - ch * 0.15, ground - ch * 0.5, 26, ['#FFF6DF', '#F7D064', '#F2B04A', '#F29B8D'], 1.3);
    st.hp--; st.hits++; hud(); float('반격 성공!', gx, ground - ch * 1.1, '#F7D064', true);
    await wait(140); guard();
    gob.f = 'g_hit1'; tween(gob, 'dx', ch * 0.35, 260, (t) => t); tween(gob, 'lift', ch * 0.12, 130); await wait(130); guard();
    tween(gob, 'lift', 0, 130, (t) => t * t); await wait(130); guard();
    gob.f = 'g_hit2'; squash(gob, 1.1, 0.9); dust(gx + gob.dx, ground); tween(gob, 'dx', ch * 0.5, 260); ctx.sfx.fall && ctx.sfx.fall();
    knight.f = 'k_atk3'; tween(knight, 'dx', 0, 380); await wait(300); guard();
    gob.f = 'g_hit3';
    if (st.hp <= 0) { st.phase = 'won'; st.won = true; active = false; slots(); say('🏆 고블린을 물리쳤어요!'); float('승리!', W / 2, ground - ch * 1.2, '#F7D064', true); ctx.sfx.good(); await wait(500); ctx.finish({ score: st.hits, cleared: true }); return; }
    say(st.hp === 1 ? `🔥 마지막 한 방! 이번엔 공격이 <b>${LENS[Math.min(st.level + 1, LENS.length - 1)]}번</b>이에요.` : `😵 고블린 체력 <b>${st.hp}</b> 남음! 다음엔 공격이 <b>${LENS[Math.min(st.level + 1, LENS.length - 1)]}번</b>이에요.`);
    await wait(900); guard();
    gob.f = IDLE_G; tween(gob, 'dx', 0, 350); squash(gob, 0.92, 1.08); await wait(500); guard();
    st.level++; st.attempt = 0; return round();
  }

  btns.forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); choose(+b.dataset.h); }));
  const KEYS = { ArrowUp: 0, w: 0, W: 0, 1: 0, ArrowRight: 1, ArrowLeft: 1, d: 1, D: 1, 2: 1, ArrowDown: 2, s: 2, S: 2, 3: 2, KeyW: 0, KeyD: 1, KeyS: 2, Backspace: -1 };
  const onKey = (e) => { const k = KEYS[e.key] ?? KEYS[e.code]; if (k != null && active) { e.preventDefault(); if (!e.repeat) choose(k); } };
  window.addEventListener('keydown', onKey);

  hud(); slots(); say('준비…'); raf = requestAnimationFrame(frame);
  window.__du = { st, makeSeq: (l, a) => makeSeq(ctx.seed, l, a), choose, step: (ms) => (extra += ms) }; // 테스트용
  return {
    start() { active = true; ready.then(() => round()).catch(() => {}); },
    snapshot: () => ({ score: st.hits, cleared: false }),
    stop() { active = false; tbar.hidden = true; slots(); },
    destroy() { gone = true; active = false; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); },
  };
}
