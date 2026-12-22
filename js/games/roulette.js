// 🔫 러시안 룰렛: 반 전체가 함께 보는 운 게임 (학생은 아무것도 누르지 않음)
// - 시작할 때 방에 있던 학생(rp)이 가운데 권총(하늘색 원판)을 둘러싸고 '원'으로 앉음
// - 자리가 빙글빙글 섞인 뒤, 권총이 한 방향(시계 방향)으로 한 칸씩 돌며 한 명씩 차례로 방아쇠를 당김
//   → 실린더 회전 → 공이치기 → 탕!(실탄) 또는 딸깍!(빈 탄창, 불발)
// - 실탄은 참여 인원의 50% 반내림(33명이면 16발), 어느 차례가 실탄인지는 무작위. 총알이 다 떨어지면 남은 사람은 모두 생존
// - 맞으면 탈락 0점, 살아남으면 +2점
// - 통신 최소화: 자리 섞기·시작 위치·실탄 차례가 모두 '시드'로 정해져서, 선생님 화면과 학생 화면이
//   같은 시각(rlT0)부터 각자 똑같은 장면을 그림. 방 상태는 시작 1번·결과 1번만 바뀜
import { rng, randInt, shuffle } from '../rng.js';

// 옆에서 본 리볼버 아이콘 (안내 글자용 — 🔫 이모지는 기기마다 물총으로 보여서 직접 그림)
export const REVOLVER = '<svg class="emo rl-rev" viewBox="0 0 64 40" aria-hidden="true"><defs><linearGradient id="rlS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D3DBE1"/><stop offset=".55" stop-color="#8E9AA4"/><stop offset="1" stop-color="#5C6771"/></linearGradient><linearGradient id="rlW" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B06A3B"/><stop offset="1" stop-color="#6B3A1F"/></linearGradient></defs><g stroke="#1F262D" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M13 19h10l1.5 5Q21 32 19.5 37.5H8.5Q6.5 36 7.2 33Q9.5 26 13 19Z" fill="url(#rlW)"/><path d="M23 21Q22.5 28.5 28.5 27.5Q31.5 26.5 31 21" fill="none"/><path d="M26 21.5l1.2 3.8"/><path d="M7.5 11.5h23v9.5H23l-1.5-2.5h-9L7.5 15Z" fill="url(#rlS)"/><path d="M8.5 11.5L5 6.5l3.5-1.5 3.5 6.5Z" fill="#4C5660"/><rect x="19.5" y="8.5" width="14" height="14" rx="3.5" fill="url(#rlS)"/><rect x="33" y="10" width="27" height="6.5" rx="1.5" fill="url(#rlS)"/><rect x="33" y="16.5" width="19" height="3.2" rx="1.6" fill="#6D7882"/><path d="M56.5 10V7h2.5v3" fill="#4C5660"/></g><path d="M23.5 11v9M27.5 11v9" stroke="#56616B" stroke-width="1.8" stroke-linecap="round"/><path d="M35 11.8h23" stroke="#fff" stroke-opacity=".7" stroke-width="1.3" stroke-linecap="round"/><path d="M14 23q-2 6-3.2 11.5M18 23q-1.6 6.5-2.6 12" stroke="#4E2812" stroke-opacity=".55" stroke-width="1.2" fill="none" stroke-linecap="round"/><circle cx="14.5" cy="30" r="1.3" fill="#D9C08A"/></svg>';

export const T = { intro: 2500, spin: 5000, outro: 3500 };
// 한 사람 차례: 권총이 한 칸 돎 → 실린더 회전 → 공이치기 → 숨 고르기 → 결과(실탄/불발)
export const TURN = { rot: 340, cyl: 340, cock: 220, hold: 300, hit: 1000, dud: 560 };
const PRE = TURN.rot + TURN.cyl + TURN.cock + TURN.hold;
export const shotsFor = (n) => (n < 2 ? 0 : Math.floor(n / 2)); // 참여 인원의 50%, 반내림 (33명 → 16발)

/** 시드 → 자리 순서, 시작 위치, 차례마다 실탄/불발, 전체 길이 (모든 화면에서 같음) */
export function plan(seed, n) {
  const r = rng((seed ^ 0x5eed1) >>> 0);
  const order = shuffle(r, [...Array(n).keys()]); // order[자리] = 명단 번호
  const slotOf = []; order.forEach((pi, s) => (slotOf[pi] = s));
  const K = shotsFor(n), s0 = randInt(r, Math.max(1, n));
  const live = new Set(shuffle(r, [...Array(n).keys()]).slice(0, K)); // 몇 번째 차례가 실탄인지
  const turns = []; let t = T.intro + T.spin, left = K;
  for (let i = 0; i < n && left > 0; i++) {
    const slot = s0 + i, hit = live.has(i);
    turns.push({ i, slot, p: order[slot % n], hit, t0: t, fireAt: t + PRE, left });
    if (hit) left--;
    t += PRE + (hit ? TURN.hit : TURN.dud);
  }
  const dead = new Set(turns.filter((x) => x.hit).map((x) => x.p));
  return { n, order, slotOf, turns, dead, K, s0, tEnd: t, dur: t + T.outro };
}

const BGS = ['#FBD6CF', '#D6E8FB', '#FFF0B8', '#D5F0CF', '#EADCF8', '#FFE1C2', '#CFEFEA'];
const FUR = ['#C68B59', '#A97142', '#E0B07A', '#8D6E63', '#F2D3A8', '#B5835A', '#D9A066'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 3);

/**
 * 룰렛 장면을 stage 안에 그림. now() 는 시작부터 지난 ms. roster = [{id, n(닉네임)}]
 * 화면 크기에 맞춰 원·카드 크기를 스스로 맞춤 (카드끼리 겹치지 않게)
 */
export function mountRoulette(stage, { roster, seed, now, meId = null, sfx = null, onInfo = null, onEnd = null }) {
  const n = roster.length, P = plan(seed, n), meIdx = roster.findIndex((p) => p.id === meId);
  const turnOf = new Map(P.turns.map((x) => [x.p, x]));
  stage.classList.add('g-roulette');
  stage.innerHTML = '<canvas class="rl-cv"></canvas><div class="rl-msg"></div>';
  const cv = stage.querySelector('canvas'), g = cv.getContext('2d'), msgEl = stage.querySelector('.rl-msg');
  const MB = 58; // 아래 안내 글자 자리
  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 100, d = 50, R0 = 60, raf = 0, gone = false;
  const sprites = new Map(), played = new Set();
  let shuffleTick = null, shuffleTickAt = 0;
  let ended = false, lastMsg = '';

  function resize() {
    W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return;
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    cx = W / 2; cy = (H - MB) / 2 + 4;
    const Rout = Math.max(60, Math.min(W, H - MB) / 2 - 6), dMax = Math.min(120, Rout * 0.4);
    d = dMax;
    for (let k = 0; k < 6; k++) { // 이웃 카드 사이(현의 길이)가 카드 지름보다 길어야 겹치지 않음
      R = Rout - d / 2;
      const chord = 2 * R * Math.sin(Math.PI / Math.max(n, 2));
      d = Math.max(20, Math.min(dMax, chord - Math.max(3, chord * 0.07)));
    }
    R = Rout - d / 2;
    R0 = Math.max(36, R - d / 2 - Math.max(6, d * 0.14)); // 권총 원판은 카드 바로 안쪽까지
    sprites.clear();
  }
  const ro = new ResizeObserver(resize); ro.observe(stage); resize();
  const ang = (slot) => -Math.PI / 2 + (2 * Math.PI * slot) / Math.max(n, 1);
  const pos = (slot) => [cx + R * Math.cos(ang(slot)), cy + R * Math.sin(ang(slot))];

  // ---------- 카드: 팔각형 안에 곰 얼굴 + 닉네임 (이름이 카드 안에 있어서 서로 가리지 않음) ----------
  function sprite(i, dead) {
    const key = i * 2 + (dead ? 1 : 0); let im = sprites.get(key); if (im) return im;
    const h = hash(roster[i].n + roster[i].id), s = d, pad = 2, k = dpr, r = s / 2, ink = '#3A2618';
    im = document.createElement('canvas'); im.width = im.height = Math.ceil((s + pad * 2) * k);
    const c = im.getContext('2d'); c.scale(k, k); c.translate(r + pad, r + pad);
    const oct = (rr) => { c.beginPath(); for (let j = 0; j < 8; j++) { const a = Math.PI / 8 + (j * Math.PI) / 4; c[j ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); };
    c.fillStyle = dead ? '#7D7873' : '#5B4A3F'; oct(r); c.fill();
    c.save(); oct(r * 0.87); c.clip();
    c.fillStyle = dead ? '#CFCBC6' : BGS[h % BGS.length]; c.fillRect(-r, -r, s, s);
    c.fillStyle = dead ? '#A39E99' : '#FFF6DF'; c.fillRect(-r, r * 0.2, s, r);
    c.restore();
    // 곰 얼굴
    const fur = dead ? '#B4AFA9' : FUR[(h >> 3) % FUR.length], f = r * 0.34, fy = -r * 0.2;
    c.save(); c.translate(0, fy);
    c.fillStyle = fur; c.strokeStyle = ink; c.lineWidth = Math.max(1, s * 0.025);
    c.beginPath(); c.arc(-f * 0.8, -f * 0.72, f * 0.36, 0, 7); c.arc(f * 0.8, -f * 0.72, f * 0.36, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.arc(0, 0, f, 0, 7); c.fill(); c.stroke();
    c.fillStyle = dead ? '#E4E1DD' : '#F4DDBB'; c.beginPath(); c.ellipse(0, f * 0.36, f * 0.45, f * 0.32, 0, 0, 7); c.fill();
    c.fillStyle = ink; c.strokeStyle = ink;
    if (dead) {
      c.lineWidth = Math.max(1.2, s * 0.03); c.beginPath();
      for (const ex of [-f * 0.4, f * 0.4]) { c.moveTo(ex - f * 0.15, -f * 0.27); c.lineTo(ex + f * 0.15, -f * 0.03); c.moveTo(ex + f * 0.15, -f * 0.27); c.lineTo(ex - f * 0.15, -f * 0.03); }
      c.stroke();
    } else {
      c.beginPath(); c.arc(-f * 0.4, -f * 0.14, f * 0.12, 0, 7); c.arc(f * 0.4, -f * 0.14, f * 0.12, 0, 7); c.fill();
      c.fillStyle = 'rgba(240,120,110,.45)'; c.beginPath(); c.arc(-f * 0.64, f * 0.2, f * 0.15, 0, 7); c.arc(f * 0.64, f * 0.2, f * 0.15, 0, 7); c.fill();
    }
    c.fillStyle = ink; c.beginPath(); c.ellipse(0, f * 0.22, f * 0.13, f * 0.09, 0, 0, 7); c.fill();
    c.restore();
    // 닉네임: 카드 폭에 맞게 글자 크기를 줄이고, 그래도 길면 … 로 줄임
    const maxW = s * 0.8; let fs = s * 0.21; c.font = `${fs}px Jua, sans-serif`;
    const w0 = c.measureText(roster[i].n).width;
    if (w0 > maxW) { fs = Math.max(7, s * 0.14, fs * maxW / w0); c.font = `${fs}px Jua, sans-serif`; }
    let name = roster[i].n; while (name.length > 1 && c.measureText(name).width > maxW) name = name.slice(0, -1);
    if (name !== roster[i].n) name = name.slice(0, -1) + '…';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = dead ? '#F4F1ED' : ink; c.fillText(name, 0, r * 0.55);
    sprites.set(key, im); return im;
  }

  // ---------- 가운데 원판 + 위에서 본 리볼버 (총구가 위쪽인 그림을 돌려서 씀) ----------
  const rr = (x, y, w, h, q) => { g.beginPath(); g.roundRect(x, y, w, h, q); };
  function steel(x0, x1) { const q = g.createLinearGradient(x0, 0, x1, 0); q.addColorStop(0, '#5E6973'); q.addColorStop(0.35, '#C9D2D9'); q.addColorStop(0.6, '#8C98A2'); q.addColorStop(1, '#55606A'); return q; }
  function disc(turning) {
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(cx + 4, cy + 6, R0, 0, 7); g.fill();
    const q = g.createRadialGradient(cx - R0 * 0.3, cy - R0 * 0.35, R0 * 0.1, cx, cy, R0);
    q.addColorStop(0, '#E3F5FC'); q.addColorStop(1, '#93CFEA');
    g.fillStyle = q; g.beginPath(); g.arc(cx, cy, R0, 0, 7); g.fill();
    g.strokeStyle = '#A9B5BD'; g.lineWidth = Math.max(4, R0 * 0.07); g.beginPath(); g.arc(cx, cy, R0 - g.lineWidth / 2, 0, 7); g.stroke();
    g.strokeStyle = '#3A3F45'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, R0, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R0 * 0.9, 0, 7); g.stroke();
    if (turning > 0) { // 돌아가는 화살표 (그림 참고)
      g.save(); g.globalAlpha = turning * 0.6; g.strokeStyle = '#3F5F78'; g.lineWidth = Math.max(2, R0 * 0.03); g.lineCap = 'round';
      const rA = R0 * 0.72, base = performance.now() / 900;
      for (const off of [0, Math.PI]) {
        const a0 = base + off - 1.0, a1 = base + off + 0.15; g.beginPath(); g.arc(cx, cy, rA, a0, a1); g.stroke();
        const hx = cx + Math.cos(a1) * rA, hy = cy + Math.sin(a1) * rA, tx = -Math.sin(a1), ty = Math.cos(a1), hs = R0 * 0.07;
        g.beginPath(); g.moveTo(hx + tx * hs, hy + ty * hs); g.lineTo(hx - tx * hs * 0.4 + Math.cos(a1) * hs, hy - ty * hs * 0.4 + Math.sin(a1) * hs); g.moveTo(hx + tx * hs, hy + ty * hs); g.lineTo(hx - tx * hs * 0.4 - Math.cos(a1) * hs, hy - ty * hs * 0.4 - Math.sin(a1) * hs); g.stroke();
      }
      g.restore();
    }
  }
  function gun(a, st) {
    const U = (R0 / 100) * 0.86, ink = '#2A3138', pn = performance.now();
    g.save(); g.translate(cx, cy); g.rotate(a + Math.PI / 2 + st.wob); g.scale(U, U); g.translate(0, st.recoil * 9);
    g.lineJoin = 'round'; g.lineCap = 'round';
    const grip = () => { g.beginPath(); g.moveTo(-12, 18); g.lineTo(12, 18); g.quadraticCurveTo(16, 50, 15, 72); g.quadraticCurveTo(14, 85, 0, 85); g.quadraticCurveTo(-14, 85, -15, 72); g.quadraticCurveTo(-16, 50, -12, 18); g.closePath(); };
    // 그림자
    g.save(); g.translate(5, 7); g.fillStyle = 'rgba(30,80,110,.25)';
    rr(-7, -92, 14, 64, 4); g.fill(); rr(-20, -32, 40, 34, 9); g.fill(); rr(-14, -4, 28, 30, 6); g.fill(); grip(); g.fill(); g.restore();
    g.strokeStyle = ink; g.lineWidth = 2.6;
    // 손잡이 (나무 + 가운데 쇠띠)
    const wd = g.createLinearGradient(-15, 0, 15, 0); wd.addColorStop(0, '#5E3219'); wd.addColorStop(0.4, '#A8653A'); wd.addColorStop(1, '#6B3A1F');
    g.fillStyle = wd; grip(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(50,20,8,.4)'; g.lineWidth = 1.3;
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 7, 26); g.quadraticCurveTo(sx * 11, 46, sx * 8, 66); g.stroke(); g.beginPath(); g.moveTo(sx * 10, 34); g.quadraticCurveTo(sx * 13, 52, sx * 11, 74); g.stroke(); }
    g.strokeStyle = ink; g.lineWidth = 1.8; g.fillStyle = steel(-4, 4); rr(-4, 20, 8, 62, 3.5); g.fill(); g.stroke();
    g.lineWidth = 2.6;
    // 몸통 + 공이치기
    g.fillStyle = steel(-14, 14); rr(-14, -6, 28, 30, 6); g.fill(); g.stroke();
    g.fillStyle = '#4C5660'; rr(-5, 20 + st.cock * 7, 10, 10, 3); g.fill(); g.stroke();
    // 실린더 (돌 때 흔들림·잔상)
    const shake = st.spin ? Math.sin(pn / 16) * 1.8 * st.spin : 0;
    g.save(); g.translate(shake, 0);
    g.fillStyle = steel(-20, 20); rr(-20, -32, 40, 34, 9); g.fill(); g.stroke();
    g.save(); rr(-20, -32, 40, 34, 9); g.clip();
    const ph = st.spin ? (pn / 9) % 12 : 0;
    g.fillStyle = '#56616B';
    for (let j = -2; j <= 2; j++) { const x = j * 12 + ph; if (x > -17 && x < 17) { rr(x - 2.6, -28, 5.2, 26, 2.6); g.fill(); } }
    if (st.spin) { g.fillStyle = `rgba(235,242,247,${0.45 * st.spin})`; g.fillRect(-20, -32, 40, 34); }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-13, -29); g.lineTo(-13, -2); g.stroke();
    g.restore();
    if (st.spin > 0.05) { // 도는 잔상 선
      g.strokeStyle = `rgba(42,49,56,${0.7 * st.spin})`; g.lineWidth = 2;
      for (const sx of [-1, 1]) for (const yy of [-24, -15, -6]) { g.beginPath(); g.moveTo(sx * 25, yy); g.quadraticCurveTo(sx * 29, yy + 3, sx * 26, yy + 7); g.stroke(); }
    }
    g.strokeStyle = ink; g.lineWidth = 2.6;
    // 총열
    g.fillStyle = steel(-7, 7); rr(-7, -92, 14, 62, 4); g.fill(); g.stroke();
    g.fillStyle = '#6D7882'; rr(-9.5, -40, 19, 9, 3); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-1.5, -88); g.lineTo(-1.5, -42); g.stroke();
    g.strokeStyle = ink; g.lineWidth = 2; g.fillStyle = '#3F4851'; rr(-2.5, -98, 5, 8, 1.5); g.fill(); g.stroke();
    // 공이치기를 당길 때 (실탄/불발 모두 같은 모습이라 미리 알 수 없음)
    if (st.cock > 0 && st.cock < 1.01 && st.dud < 0 && st.smoke < 0) {
      g.strokeStyle = `rgba(42,49,56,${st.cock})`; g.lineWidth = 2;
      for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 13, 30); g.lineTo(sx * 19, 34); g.moveTo(sx * 12, 36); g.lineTo(sx * 18, 42); g.stroke(); }
    }
    // 불발: 딸깍 선 + 흔들림
    if (st.dud >= 0 && st.dud < 520) {
      const al = 1 - st.dud / 520; g.strokeStyle = `rgba(42,49,56,${al})`; g.lineWidth = 2.4;
      for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 15, 22); g.lineTo(sx * 25, 18); g.moveTo(sx * 16, 30); g.lineTo(sx * 27, 31); g.moveTo(sx * 15, 38); g.lineTo(sx * 24, 44); g.stroke(); }
      g.strokeStyle = `rgba(42,49,56,${al * 0.7})`; g.lineWidth = 1.8;
      for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * 5, -20, 26, sx > 0 ? -0.5 : Math.PI - 0.1, sx > 0 ? 0.1 : Math.PI + 0.5); g.stroke(); }
    }
    // 실탄: 총구 불꽃 → 연기 → 가는 연기
    if (st.flash > 0) {
      g.save(); g.translate(0, -104); const sc = 0.55 + st.flash * 0.6; g.scale(sc, sc);
      g.fillStyle = '#FFB020'; g.beginPath();
      for (let k = 0; k < 18; k++) { const r2 = k % 2 ? 11 : k % 4 ? 24 : 34, a2 = (k * Math.PI) / 9 - Math.PI / 2; g[k ? 'lineTo' : 'moveTo'](Math.cos(a2) * r2 * 0.9, Math.sin(a2) * r2); }
      g.closePath(); g.fill(); g.fillStyle = '#FFF1A8'; g.beginPath(); g.arc(0, 2, 10, 0, 7); g.fill();
      g.fillStyle = '#FFB020'; for (const [x, y] of [[-26, -12], [24, -18], [-14, -36], [18, -40]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
      g.restore();
    }
    if (st.smoke >= 0 && st.smoke < 1000) {
      const p = st.smoke / 1000;
      if (p < 0.75) {
        const al = Math.min(1, (1 - p / 0.75) * 1.3), gr = easeOut(p / 0.75);
        g.fillStyle = `rgba(246,243,238,${al})`; g.strokeStyle = `rgba(160,152,142,${al})`; g.lineWidth = 1.6;
        for (const [dx, dy, rr0] of [[0, -1.2, 1], [-0.9, -0.6, 0.8], [0.9, -0.7, 0.85], [-0.5, -1.6, 0.6], [0.6, -1.7, 0.65]]) {
          g.beginPath(); g.arc(dx * 22 * gr, -100 + dy * 20 * gr, (4 + 9 * gr) * rr0, 0, 7); g.fill(); g.stroke();
        }
      }
      if (p > 0.45) { // 가는 연기 한 줄
        const al = Math.min(1, (p - 0.45) * 4) * (1 - p) * 2; g.strokeStyle = `rgba(250,250,250,${al})`; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(0, -96); for (let y = 0; y <= 34; y += 2) g.lineTo(Math.sin(y / 5 + pn / 200) * 5, -96 - y); g.stroke();
      }
    }
    g.restore();
  }

  function counter(left) { // 왼쪽 위: 남은 총알 (탄피 + 탄두)
    if (!P.K) return;
    const bw = 9, gap = 3.5, h = 34, w = 60 + P.K * (bw + gap), x = 10, y = 10;
    g.fillStyle = '#FFF6DF'; g.strokeStyle = '#4A3222'; g.lineWidth = 2.5; rr(x, y, w, h, 12); g.fill(); g.stroke();
    g.fillStyle = '#4A3222'; g.font = '15px Jua, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('총알', x + 10, y + h / 2 + 1);
    for (let j = 0; j < P.K; j++) {
      const bx = x + 50 + j * (bw + gap), on = j < left, top = y + 6, bot = y + h - 6, neck = top + 10;
      g.save(); if (!on) g.globalAlpha = 0.28;
      g.lineWidth = 1.3; g.strokeStyle = '#3A2A12';
      // 탄두 (구리)
      const cu = g.createLinearGradient(bx, 0, bx + bw, 0); cu.addColorStop(0, '#9C4F2A'); cu.addColorStop(0.4, '#E59A63'); cu.addColorStop(1, '#8A4122');
      g.fillStyle = cu; g.beginPath(); g.moveTo(bx + 0.8, neck); g.bezierCurveTo(bx + 0.8, top + 3, bx + bw / 2 - 1, top, bx + bw / 2, top); g.bezierCurveTo(bx + bw / 2 + 1, top, bx + bw - 0.8, top + 3, bx + bw - 0.8, neck); g.closePath(); g.fill(); g.stroke();
      // 탄피 (황동)
      const br = g.createLinearGradient(bx, 0, bx + bw, 0); br.addColorStop(0, '#9A7420'); br.addColorStop(0.35, '#F7D774'); br.addColorStop(0.7, '#D4A63A'); br.addColorStop(1, '#8A661A');
      g.fillStyle = br; g.beginPath(); g.rect(bx, neck, bw, bot - neck - 2.5); g.fill(); g.stroke();
      g.beginPath(); g.rect(bx - 0.8, bot - 2.5, bw + 1.6, 2.5); g.fill(); g.stroke(); // 테두리(림)
      g.restore();
      if (!on) { g.strokeStyle = 'rgba(74,50,34,.45)'; g.lineWidth = 1.2; g.beginPath(); g.arc(bx + bw / 2, (top + bot) / 2, bw * 0.55, 0, 7); g.stroke(); } // 빈 약실
    }
  }

  function info(t, tu, u, left) {
    const deadMe = meIdx >= 0 && turnOf.has(meIdx) && turnOf.get(meIdx).hit && t >= turnOf.get(meIdx).fireAt;
    let hud, msg;
    if (t < T.intro) { hud = `참가자 ${n}명`; msg = `🎯 ${n}명이 둘러앉았어요!`; }
    else if (t < T.intro + T.spin) { hud = '자리 섞는 중…'; msg = '🌀 빙글빙글~ 자리를 섞어요!'; }
    else if (tu && t < P.tEnd) {
      hud = `${REVOLVER} 남은 총알 ${left}발`;
      const name = roster[tu.p].n, after = u >= PRE, nx = P.turns[tu.i + 1];
      if (tu.p === meIdx) msg = !after ? '😱 내 차례…!' : tu.hit ? '💥 탕! 맞았어요… (0점)' : '😮‍💨 딸깍! 불발이에요, 휴~';
      else if (!after && nx && nx.p === meIdx && meIdx >= 0) msg = `😨 ${esc(name)} 다음은 나…!`;
      else msg = !after ? `${REVOLVER} ${esc(name)} 차례…` : tu.hit ? `💥 탕! ${esc(name)} 탈락!` : `😮‍💨 딸깍! ${esc(name)} 불발, 휴~`;
    } else {
      const out = P.turns.length < n;
      hud = `생존 ${n - P.dead.size}명`;
      msg = meIdx >= 0 ? (deadMe ? '💥 아쉽게 맞았어요 (0점)' : '🎉 살아남았어요! +2점') : out ? `🎉 총알이 다 떨어졌어요! ${n - P.dead.size}명 생존` : `🎉 ${n - P.dead.size}명이 살아남았어요!`;
    }
    if (meIdx < 0 && meId) msg = '👀 이번 판은 구경만 해요 (시작한 뒤에 들어왔어요)';
    if (msg !== lastMsg) { lastMsg = msg; msgEl.innerHTML = msg; msgEl.classList.toggle('bad', deadMe); }
    onInfo && onInfo(hud, t);
  }

  function draw() {
    if (!W) return;
    const t = now(), pn = performance.now(), tT = T.intro + T.spin;
    let k = -1; for (let j = 0; j < P.turns.length && P.turns[j].t0 <= t; j++) k = j;
    const tu = k >= 0 ? P.turns[k] : null, u = tu ? t - tu.t0 : 0, inTurns = !!tu && t < P.tEnd;
    let left = P.K; for (const x of P.turns) if (x.hit && t >= x.fireAt) left--;
    const sp = ease((t - T.intro) / T.spin);
    // 권총이 가리키는 자리 (계속 커지는 수라 끊김 없이 돎)
    let gs;
    if (t < tT) gs = P.s0 - 2 * n + 2 * n * sp;
    else if (!tu) gs = P.s0;
    else if (!inTurns) gs = P.turns[P.turns.length - 1].slot;
    else gs = k === 0 ? tu.slot : tu.slot - 1 + easeOut(u / TURN.rot);
    const st = { spin: 0, cock: 0, flash: 0, smoke: -1, dud: -1, recoil: 0, wob: 0 };
    let turning = t >= T.intro && t < tT ? Math.sin(Math.PI * sp) : 0;
    if (t >= T.intro && t < tT) st.spin = Math.min(1, Math.sin(Math.PI * sp) * 1.5);
    if (sfx && t >= T.intro && t < tT) { // 자리 섞기: 휘익 + 권총이 칸을 지날 때 딸깍딸깍
      if (!played.has('w')) { played.add('w'); if (t - T.intro < 700) sfx.rlWhoosh(); }
      const tick = Math.floor(gs), pn0 = performance.now();
      if (tick !== shuffleTick && pn0 - shuffleTickAt > 55) { shuffleTick = tick; shuffleTickAt = pn0; sfx.rlTick(); }
    }
    if (inTurns) {
      const c1 = TURN.rot, c2 = c1 + TURN.cyl, f = u - PRE;
      if (k > 0 && u < c1) turning = Math.sin(Math.PI * u / c1);
      if (u >= c1 && u < c2) st.spin = Math.sin(Math.PI * (u - c1) / TURN.cyl);
      if (u >= c2 && f < 0) st.cock = Math.min(1, (u - c2) / TURN.cock);
      if (f >= 0) {
        if (tu.hit) { st.flash = f < 230 ? 1 - f / 230 : 0; st.recoil = f < 180 ? 1 - f / 180 : 0; st.smoke = f; }
        else { st.dud = f; st.wob = f < 450 ? Math.sin(f / 32) * 0.07 * (1 - f / 450) : 0; }
      }
      // 소리
      if (sfx) {
        const ev = (key, at, fn) => { if (t >= at && !played.has(key)) { played.add(key); if (t - at < 700) fn(); } };
        if (k > 0) ev(k + 'r', tu.t0, () => sfx.rlTick());
        ev(k + 'c', tu.t0 + c1, () => sfx.rlSpin());
        ev(k + 'k', tu.t0 + c2, () => { sfx.rlCock(); sfx.rlHeart(tu.p === meIdx || left <= 2 || P.turns.length - k <= left + 1); });
        ev(k + 'f', tu.fireAt, () => { if (tu.hit) { sfx.rlShot(); if (tu.p === meIdx) setTimeout(() => sfx.bad(), 450); } else { sfx.rlDry(); if (tu.p === meIdx) setTimeout(() => sfx.good(), 250); } });
      }
    }
    if (!ended && t >= P.dur) { ended = true; if (sfx && meIdx >= 0 && !P.dead.has(meIdx)) sfx.win(); onEnd && onEnd(); }
    const shx = st.recoil ? (Math.random() - 0.5) * 7 * st.recoil : 0, shy = st.recoil ? (Math.random() - 0.5) * 7 * st.recoil : 0;
    g.setTransform(dpr, 0, 0, dpr, shx * dpr, shy * dpr); g.clearRect(-12, -12, W + 24, H + 24);
    // 둘레 자리(바닥 원)
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = d * 1.12; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    const gunAng = ang(gs);
    // 조준선 (공이치기~결과 직전)
    if (inTurns && u >= TURN.rot + TURN.cyl && u < PRE + 120) {
      const [x, y] = pos(tu.slot);
      g.strokeStyle = 'rgba(226,64,47,.8)'; g.lineWidth = 3; g.setLineDash([5, 6]);
      g.beginPath(); g.moveTo(cx + Math.cos(gunAng) * R0 * 0.95, cy + Math.sin(gunAng) * R0 * 0.95); g.lineTo(x - Math.cos(gunAng) * d * 0.5, y - Math.sin(gunAng) * d * 0.5); g.stroke(); g.setLineDash([]);
    }
    // 카드
    const order = [...Array(n).keys()].sort((a, b) => (a === meIdx) - (b === meIdx));
    for (const i of order) {
      const slot = t < T.intro ? i : i + (P.slotOf[i] + n * 2 - i) * sp;
      const [x, y] = pos(slot), pop = Math.min(1, Math.max(0, (t - i * 35) / 350));
      if (pop <= 0) continue;
      const tt = turnOf.get(i), done = tt && t >= tt.fireAt, dead = done && tt.hit, safe = done && !tt.hit, ht = dead ? t - tt.fireAt : -1;
      let ox = 0, sc = pop < 1 ? 0.5 + 0.5 * easeOut(pop) + Math.sin(pop * Math.PI) * 0.12 : 1;
      if (ht >= 0 && ht < 500) { ox = Math.sin(ht / 25) * d * 0.1 * (1 - ht / 500); sc *= 1 + 0.12 * (1 - ht / 500); }
      const aimed = inTurns && tu.p === i && u >= TURN.rot && u < PRE + 150;
      if (aimed) sc *= 1 + 0.06 * Math.sin(pn / 70);
      const im = sprite(i, dead), w = im.width / dpr;
      g.save(); g.translate(x + ox, y); g.scale(sc, sc);
      if (t >= P.tEnd && !dead) { g.fillStyle = `rgba(255,230,120,${0.35 + 0.25 * Math.sin(pn / 160)})`; g.beginPath(); g.arc(0, 0, d * 0.58, 0, 7); g.fill(); }
      g.drawImage(im, -w / 2, -w / 2, w, w);
      if (i === meIdx) { g.strokeStyle = '#F6C85F'; g.lineWidth = Math.max(3, d * 0.08); g.beginPath(); g.arc(0, 0, d * 0.5, 0, 7); g.stroke(); }
      if (aimed) { g.strokeStyle = '#E2402F'; g.lineWidth = Math.max(3, d * 0.07); g.beginPath(); g.arc(0, 0, d * 0.5, 0, 7); g.stroke(); }
      if (safe) { // 불발로 살아남은 친구: 초록 체크
        const bx = d * 0.3, by = -d * 0.3, br = Math.max(6, d * 0.12);
        g.fillStyle = '#5DBB63'; g.strokeStyle = '#2F5E2F'; g.lineWidth = 1.5; g.beginPath(); g.arc(bx, by, br, 0, 7); g.fill(); g.stroke();
        g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.6, br * 0.3); g.beginPath(); g.moveTo(bx - br * 0.45, by); g.lineTo(bx - br * 0.1, by + br * 0.38); g.lineTo(bx + br * 0.5, by - br * 0.35); g.stroke();
      }
      if (i === meIdx) { const fs = Math.max(10, d * 0.2); g.font = `${fs}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#F6C85F'; g.strokeStyle = '#3A2618'; g.lineWidth = 2; rr(-d * 0.42, -d * 0.48, fs * 1.5, fs * 1.15, fs * 0.5); g.fill(); g.stroke(); g.fillStyle = '#3A2618'; g.fillText('나', -d * 0.42 + fs * 0.75, -d * 0.48 + fs * 0.62); }
      if (ht >= 0 && ht < 900) { g.globalAlpha = 1 - ht / 900; g.font = `${d * 0.55}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💥', 0, -d * 0.05 - ht / 40); g.globalAlpha = 1; }
      g.restore();
    }
    // 총알 궤적
    if (inTurns && tu.hit && u >= PRE && u < PRE + 200) {
      const [x, y] = pos(tu.slot); g.strokeStyle = `rgba(255,213,74,${1 - (u - PRE) / 200})`; g.lineWidth = 5;
      g.beginPath(); g.moveTo(cx + Math.cos(gunAng) * R0, cy + Math.sin(gunAng) * R0); g.lineTo(x, y); g.stroke();
    }
    disc(turning);
    gun(gunAng, st);
    // 가운데 큰 글자
    const f = inTurns ? u - PRE : -1;
    if (f >= 0 && f < 750) {
      const al = f < 550 ? 1 : 1 - (f - 550) / 200, txt = tu.hit ? '탕!' : '딸깍!', fs = Math.max(20, R0 * 0.36) * (1 + 0.25 * Math.max(0, 1 - f / 150));
      g.globalAlpha = al; g.font = `${fs}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#fff';
      const side = Math.cos(gunAng) >= 0 ? -1 : 1, ty = cy + Math.sin(gunAng + side * Math.PI / 2) * R0 * 0.55, tx = cx + Math.cos(gunAng + side * Math.PI / 2) * R0 * 0.55; // 권총 옆쪽 빈 곳
      g.strokeText(txt, tx, ty); g.fillStyle = tu.hit ? '#E2402F' : '#3F5F78'; g.fillText(txt, tx, ty); g.globalAlpha = 1;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    counter(left);
    info(t, tu, u, left);
  }
  function loop() { if (gone) return; raf = requestAnimationFrame(loop); draw(); }
  raf = requestAnimationFrame(loop);
  window.__roulette = { P, roster };
  return { plan: P, destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); } };
}

/** 학생 화면: 선생님이 시작한 판을 같은 시각에 함께 봄 */
export function liveRoulette(root, { roster, seed, t0, meId, sfx, emoji = '🔫' }) {
  root.innerHTML = `<div class="hud"><span class="title">${emoji} 러시안 룰렛</span><span class="prog"></span><span class="timer">준비</span></div><div class="tbar"><i></i></div><div class="stage"></div>`;
  const timerEl = root.querySelector('.timer'), barEl = root.querySelector('.tbar i');
  let dur = 1;
  const m = mountRoulette(root.querySelector('.stage'), {
    roster, seed, meId, sfx, now: () => Date.now() - t0,
    onInfo: (hud, t) => { if (timerEl.dataset.h !== hud) { timerEl.dataset.h = hud; timerEl.innerHTML = hud; } barEl.style.transform = `scaleX(${Math.max(0, 1 - t / dur)})`; },
  });
  dur = m.plan.dur;
  return { destroy: m.destroy };
}

// 미리보기: 가짜 친구 31명 + 나
const DEMO = ['산타곰', '루돌프', '눈사람', '진저쿠키', '별빛', '호호', '양말', '썰매', '종소리', '트리', '선물상자', '캔디케인', '눈송이', '벙어리장갑', '코코아', '마시멜로', '겨울잠', '포근이', '반짝이', '솜사탕', '귤까기', '붕어빵', '호빵맨', '군고구마', '털모자', '목도리', '눈썰매', '얼음땡', '팥죽', '떡국', '해돋이'];
export default function create(stage, ctx) {
  const roster = [{ id: 'me', n: '나' }, ...DEMO.map((n, i) => ({ id: 'd' + i, n }))];
  let t0 = 0, running = false, done = false;
  const m = mountRoulette(stage, {
    roster, seed: ctx.seed, meId: 'me', sfx: ctx.sfx, now: () => (running ? ctx.elapsed() : 0),
    onInfo: (hud) => { const el = stage.parentElement && stage.parentElement.querySelector('.prog'); if (el && el.dataset.h !== hud) { el.dataset.h = hud; el.hidden = false; el.innerHTML = hud; } },
    onEnd: () => { if (done) return; done = true; const alive = !m.plan.dead.has(0); setTimeout(() => ctx.finish({ score: alive ? 1 : 0, cleared: alive }), 1200); },
  });
  return {
    start() { running = true; t0 = 0; },
    snapshot: () => ({ score: m.plan.dead.has(0) ? 0 : 1, cleared: !m.plan.dead.has(0) }),
    stop() { running = false; },
    destroy: m.destroy,
  };
}
