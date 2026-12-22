// 🔫 러시안 룰렛: 반 전체가 함께 보는 운 게임 (학생은 아무것도 누르지 않음)
// - 시작할 때 방에 있던 학생(rp)이 가운데 장난감 권총을 둘러싸고 원(타원)으로 앉음
// - 자리가 빙글빙글 섞이고 → 권총이 몇 칸씩 돌아가며 한 발씩 쏨 (32명이면 12발, 인원이 적으면 비율대로 줄어듦)
// - 맞으면 탈락 0점, 끝까지 살아남으면 +2점
// - 통신 최소화: 자리 섞기·권총 움직임·맞는 사람이 모두 '시드'로 정해져서, 선생님 화면과 학생 화면이
//   같은 시각(rlT0)부터 각자 똑같은 장면을 그림. 방 상태는 시작 1번·결과 1번만 바뀜
import { rng, randInt, shuffle } from '../rng.js';

export const T = { intro: 2500, spin: 5200, aim: 1500, hold: 800, fire: 900, outro: 3500 };
export const SHOT_MS = T.aim + T.hold + T.fire;
export const shotsFor = (n) => (n < 2 ? 0 : Math.min(12, Math.max(1, Math.round(n * 0.375))));

/** 시드 → 자리 순서, 권총이 쏠 사람·움직임, 전체 길이 (모든 화면에서 같음) */
export function plan(seed, n) {
  const r = rng((seed ^ 0x5eed1) >>> 0);
  const order = shuffle(r, [...Array(n).keys()]); // order[자리] = 명단 번호
  const slotOf = []; order.forEach((pi, s) => (slotOf[pi] = s));
  const K = shotsFor(n), gun0 = randInt(r, Math.max(1, n));
  let cur = gun0; const alive = [...Array(n).keys()], shots = [];
  for (let k = 0; k < K; k++) {
    const target = alive.splice(randInt(r, alive.length), 1)[0];
    let steps = (((slotOf[target] - cur) % n) + n) % n;
    if (steps < 3) steps += n; // 너무 조금 움직이면 긴장감이 없어서 한 바퀴 더
    else if (r() < 0.3) steps += n;
    shots.push({ target, from: cur, to: cur + steps }); cur += steps;
  }
  const dur = T.intro + T.spin + K * SHOT_MS + T.outro;
  return { n, order, slotOf, shots, dead: new Set(shots.map((s) => s.target)), K, gun0, dur };
}

const FUR = ['#C68B59', '#A97142', '#E0B07A', '#8D6E63', '#F2D3A8', '#B5835A', '#D9A066'];
const BGS = ['#FBD6CF', '#D6E8FB', '#FFF0B8', '#D5F0CF', '#EADCF8', '#FFE1C2', '#CFEFEA'];
const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 3);

/**
 * 룰렛 장면을 stage 안에 그림. now() 는 시작부터 지난 ms. roster = [{id, n(닉네임)}]
 * onShot(k, target), onEnd() 는 소리·메시지용
 */
export function mountRoulette(stage, { roster, seed, now, meId = null, sfx = null, onInfo = null, onEnd = null }) {
  const P = plan(seed, roster.length), n = roster.length, meIdx = roster.findIndex((p) => p.id === meId);
  stage.classList.add('g-roulette');
  stage.innerHTML = '<canvas class="rl-cv"></canvas><div class="rl-msg"></div>';
  const cv = stage.querySelector('canvas'), g = cv.getContext('2d'), msgEl = stage.querySelector('.rl-msg');
  let arc = { xs: [0, 1], cum: [0, 1], L: 1, N: 1 };
  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, rx = 0, ry = 0, cs = 50, R0 = 80, raf = 0, gone = false;
  const sprites = new Map();
  let lastFired = -1, lastTick = -1, lastTickAt = 0, ended = false, lastMsg = '';

  function resize() {
    W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return;
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const MB = 62; // 아래 안내 글자 자리
    cx = W / 2; cy = (H - MB) / 2 + 4;
    // 카드 크기 ↔ 타원 크기를 두 번 맞춰 봄 (사람이 많으면 카드가 작아짐)
    cs = Math.min(84, Math.min(W, H) * 0.16);
    for (let k = 0; k < 3; k++) {
      rx = W / 2 - cs * 0.85; ry = (H - MB) / 2 - cs * 0.8;
      const per = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
      cs = Math.max(30, Math.min(84, Math.min(W, H) * 0.16, (per / Math.max(n, 1)) * 0.8));
    }
    rx = W / 2 - cs * 0.85; ry = (H - MB) / 2 - cs * 0.8;
    // 둘레를 같은 길이로 나눈 자리 (각도로 나누면 타원 양 끝에 카드가 몰림)
    const N = 720, xs = [], cum = [0];
    for (let j = 0; j <= N; j++) xs.push(-Math.PI / 2 + (2 * Math.PI * j) / N);
    for (let j = 1; j <= N; j++) cum.push(cum[j - 1] + Math.hypot(rx * (Math.cos(xs[j]) - Math.cos(xs[j - 1])), ry * (Math.sin(xs[j]) - Math.sin(xs[j - 1]))));
    arc = { xs, cum, L: cum[N], N };
    R0 = Math.max(50, Math.min(rx, ry) * 0.5);
    sprites.clear();
  }
  const ro = new ResizeObserver(resize); ro.observe(stage); resize();

  // 자리 번호(소수 가능) → 타원 위 점. 둘레 길이로 고르게 나눔
  function pos(slot) {
    const f = (((slot / Math.max(n, 1)) % 1) + 1) % 1, d = f * arc.L;
    let lo = 0, hi = arc.N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arc.cum[m] < d) lo = m; else hi = m; }
    const k = (d - arc.cum[lo]) / (arc.cum[hi] - arc.cum[lo] || 1), a = arc.xs[lo] + (arc.xs[hi] - arc.xs[lo]) * k;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  }

  // ---------- 카드 (팔각형 + 곰 얼굴 + 닉네임) — 미리 그려 두고 붙이기만 함 ----------
  function sprite(i, dead) {
    const key = i * 2 + (dead ? 1 : 0); let im = sprites.get(key); if (im) return im;
    const h = hash(roster[i].n + roster[i].id), s = cs, w = s * 1.7, ht = s * 1.45, k = dpr;
    im = document.createElement('canvas'); im.width = Math.ceil(w * k); im.height = Math.ceil(ht * k);
    const c = im.getContext('2d'); c.scale(k, k); c.translate(w / 2, s * 0.52);
    const r = s * 0.5, ink = '#3A2618';
    const oct = (rr) => { c.beginPath(); for (let j = 0; j < 8; j++) { const a = Math.PI / 8 + (j * Math.PI) / 4; c[j ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); };
    c.fillStyle = dead ? '#8E8A86' : '#6B5A4E'; oct(r); c.fill();
    c.fillStyle = dead ? '#D9D6D2' : BGS[h % BGS.length]; oct(r * 0.86); c.fill();
    // 곰 얼굴
    const fur = dead ? '#B4AFA9' : FUR[(h >> 3) % FUR.length], f = r * 0.5;
    c.fillStyle = fur; c.strokeStyle = ink; c.lineWidth = Math.max(1, s * 0.03);
    c.beginPath(); c.arc(-f * 0.78, -f * 0.72, f * 0.36, 0, 7); c.arc(f * 0.78, -f * 0.72, f * 0.36, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.arc(0, 0, f, 0, 7); c.fill(); c.stroke();
    c.fillStyle = dead ? '#E4E1DD' : '#F4DDBB'; c.beginPath(); c.ellipse(0, f * 0.35, f * 0.45, f * 0.33, 0, 0, 7); c.fill();
    c.fillStyle = ink;
    if (dead) { // 눈 ✕
      c.lineWidth = Math.max(1.2, s * 0.035); c.beginPath();
      for (const ex of [-f * 0.4, f * 0.4]) { c.moveTo(ex - f * 0.14, -f * 0.25); c.lineTo(ex + f * 0.14, -f * 0.03); c.moveTo(ex + f * 0.14, -f * 0.25); c.lineTo(ex - f * 0.14, -f * 0.03); }
      c.stroke();
    } else {
      c.beginPath(); c.arc(-f * 0.4, -f * 0.14, f * 0.12, 0, 7); c.arc(f * 0.4, -f * 0.14, f * 0.12, 0, 7); c.fill();
      c.fillStyle = 'rgba(240,120,110,.45)'; c.beginPath(); c.arc(-f * 0.62, f * 0.2, f * 0.15, 0, 7); c.arc(f * 0.62, f * 0.2, f * 0.15, 0, 7); c.fill();
    }
    c.fillStyle = ink; c.beginPath(); c.ellipse(0, f * 0.22, f * 0.13, f * 0.09, 0, 0, 7); c.fill();
    // 닉네임 (길면 줄임)
    const fs = Math.max(10, Math.min(17, s * 0.27)); c.font = `${fs}px Jua, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    let name = roster[i].n; while (name.length > 1 && c.measureText(name).width > w - 12) name = name.slice(0, -1);
    if (name !== roster[i].n) name = name.slice(0, -1) + '…';
    const tw = c.measureText(name).width + 12, ty = r + fs * 0.62;
    c.fillStyle = dead ? '#8E8A86' : '#FFF6DF'; c.strokeStyle = ink; c.lineWidth = 1.5;
    c.beginPath(); c.roundRect(-tw / 2, ty - fs * 0.62, tw, fs * 1.24, fs * 0.6); c.fill(); c.stroke();
    c.fillStyle = dead ? '#F2F0EC' : ink; c.fillText(name, 0, ty + 1);
    sprites.set(key, im); return im;
  }

  // ---------- 가운데 원판 + 장난감 권총 ----------
  function gun(a, recoil, flash) {
    // 원판
    const grd = g.createRadialGradient(cx - R0 * 0.3, cy - R0 * 0.3, R0 * 0.1, cx, cy, R0);
    grd.addColorStop(0, '#A9E6FA'); grd.addColorStop(1, '#4FB8E6');
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.arc(cx + 4, cy + 6, R0, 0, 7); g.fill();
    g.fillStyle = grd; g.strokeStyle = '#2E6F8E'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, R0, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R0 * 0.86, 0, 7); g.stroke();
    // 권총 (오른쪽이 총구) — 만화풍 장난감 리볼버
    const u = R0 / 100; g.save(); g.translate(cx, cy); g.rotate(a); g.translate(-recoil * 10 * u, 0); g.scale(u, u);
    if (Math.cos(a) < 0) g.scale(1, -1); // 손잡이가 늘 아래로
    const ink = '#1F2A33';
    g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = ink; g.lineWidth = 3;
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(4, 34, 58, 8, 0, 0, 7); g.fill();
    // 손잡이
    g.fillStyle = '#8A5A34'; g.beginPath(); g.moveTo(-40, -2); g.lineTo(-22, -2); g.quadraticCurveTo(-18, 22, -12, 38); g.lineTo(-36, 42); g.quadraticCurveTo(-50, 18, -40, -2); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(-36 + k * 4, 8 + k * 7); g.lineTo(-24 + k * 3, 8 + k * 7); g.stroke(); }
    g.strokeStyle = ink; g.lineWidth = 3;
    // 방아쇠 울
    g.beginPath(); g.arc(-12, 6, 9, 0.2, Math.PI - 0.1); g.stroke();
    g.beginPath(); g.moveTo(-12, -1); g.lineTo(-14, 9); g.stroke();
    // 몸통
    const bd = g.createLinearGradient(0, -22, 0, 4); bd.addColorStop(0, '#5E7C93'); bd.addColorStop(1, '#2F4558');
    g.fillStyle = bd; g.beginPath(); g.roundRect(-44, -20, 50, 20, 5); g.fill(); g.stroke();
    // 탄창(실린더)
    g.fillStyle = '#4A6378'; g.beginPath(); g.roundRect(-14, -24, 26, 26, 6); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 2; [-6, 1, 8].forEach((x) => { g.beginPath(); g.moveTo(x, -20); g.lineTo(x, -2); g.stroke(); });
    g.strokeStyle = ink; g.lineWidth = 3;
    // 총열
    g.fillStyle = '#3B5568'; g.beginPath(); g.roundRect(6, -19, 60, 11, 4); g.fill(); g.stroke();
    g.fillStyle = '#2B3E4D'; g.beginPath(); g.roundRect(6, -10, 46, 7, 3); g.fill(); g.stroke();
    g.fillStyle = '#1F2A33'; g.fillRect(62, -24, 4, 6); // 가늠쇠
    g.fillStyle = '#F6C85F'; g.beginPath(); g.arc(-40, -12, 3, 0, 7); g.fill(); // 공이치기 장식
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.roundRect(10, -17, 50, 3, 1.5); g.fill();
    // 총구 불꽃
    if (flash > 0) {
      g.globalAlpha = flash; g.translate(74, -13);
      g.fillStyle = '#FFD54A'; g.beginPath();
      for (let k = 0; k < 16; k++) { const rr = k % 2 ? 10 : 26, aa = (k * Math.PI) / 8; g[k ? 'lineTo' : 'moveTo'](Math.cos(aa) * rr * 1.2 + 10, Math.sin(aa) * rr); }
      g.closePath(); g.fill(); g.fillStyle = '#FFF4C2'; g.beginPath(); g.arc(10, 0, 9, 0, 7); g.fill(); g.globalAlpha = 1;
    }
    g.restore();
  }

  function info(t) { // 단계 안내 (위 HUD) + 아래 메시지
    const ts = t - T.intro - T.spin, k = Math.floor(ts / SHOT_MS), firedNow = ts < 0 ? 0 : Math.min(P.K, Math.floor((ts - T.aim - T.hold) / SHOT_MS) + 1);
    const deadMe = meIdx >= 0 && P.shots.slice(0, Math.max(0, firedNow)).some((s) => s.target === meIdx);
    let hud, msg;
    if (t < T.intro) { hud = `참가자 ${n}명`; msg = `🎯 ${n}명이 둘러앉았어요!`; }
    else if (t < T.intro + T.spin) { hud = '자리 섞는 중…'; msg = '🌀 빙글빙글~ 자리를 섞어요!'; }
    else if (t < P.dur - T.outro) { hud = `💥 ${Math.min(P.K, k + 1)} / ${P.K}발`; msg = deadMe ? '💥 맞았어요… 다른 친구들을 응원해요!' : meIdx >= 0 ? '🙏 제발… 나만 아니면 돼!' : '두근두근… 누가 맞을까요?'; }
    else { hud = `생존 ${n - P.K}명`; msg = meIdx < 0 ? `🎉 ${n - P.K}명이 살아남았어요!` : deadMe ? '💥 아쉽게 맞았어요 (0점)' : '🎉 살아남았어요! +2점'; }
    if (meIdx < 0 && meId) msg = '👀 이번 판은 구경만 해요 (시작한 뒤에 들어왔어요)';
    if (msg !== lastMsg) { lastMsg = msg; msgEl.textContent = msg; msgEl.classList.toggle('bad', deadMe); }
    onInfo && onInfo(hud, t);
  }

  function draw() {
    if (!W) return;
    const t = now();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    // 카드 자리 (섞는 중에는 저마다 다른 속도로 돌다가 새 자리에 멈춤)
    const sp = ease((t - T.intro) / T.spin), ts = t - T.intro - T.spin;
    const k = Math.max(0, Math.min(P.K - 1, Math.floor(ts / SHOT_MS))), u = ts - k * SHOT_MS;
    // 권총 위치(자리 단위, 계속 커지는 수라 끊김 없이 돎)
    let gs, recoil = 0, flash = 0;
    if (t < T.intro) gs = P.gun0 - n * 2;
    else if (ts < 0) gs = P.gun0 - n * 2 + n * 2 * sp;
    else if (P.K === 0) gs = P.gun0;
    else {
      const S = P.shots[Math.min(k, P.K - 1)];
      gs = ts >= P.K * SHOT_MS ? P.shots[P.K - 1].to : S.from + (S.to - S.from) * easeOut(u / T.aim);
      const f = u - T.aim - T.hold;
      if (ts < P.K * SHOT_MS && f >= 0 && f < 260) { recoil = 1 - f / 260; flash = 1 - f / 260; }
    }
    // 소리: 권총이 한 칸 지날 때 '딸깍', 쏠 때 '탕'
    if (sfx && ts >= 0 && u < T.aim && ts < P.K * SHOT_MS) {
      const tick = Math.floor(gs); if (tick !== lastTick && performance.now() - lastTickAt > 70) { lastTick = tick; lastTickAt = performance.now(); sfx.tap(); }
    }
    const fired = ts < 0 ? 0 : Math.min(P.K, Math.floor((ts - T.aim - T.hold) / SHOT_MS) + 1);
    if (fired - 1 > lastFired) {
      for (let j = lastFired + 1; j < fired; j++) if (sfx && now() - (T.intro + T.spin + j * SHOT_MS + T.aim + T.hold) < 1500) { sfx.bang(); if (P.shots[j].target === meIdx) setTimeout(() => sfx.bad(), 250); }
      lastFired = fired - 1;
    }
    if (!ended && t >= P.dur) { ended = true; if (sfx && meIdx >= 0 && !P.dead.has(meIdx)) sfx.win(); onEnd && onEnd(); }
    const deadNow = new Set(P.shots.slice(0, fired).map((s) => s.target));
    const aimed = ts >= 0 && ts < P.K * SHOT_MS && u >= T.aim && u < T.aim + T.hold + 120 ? P.shots[k].target : -1;
    const hitAt = (i) => { const j = P.shots.findIndex((s) => s.target === i); return j < 0 ? 1e9 : T.intro + T.spin + j * SHOT_MS + T.aim + T.hold; };

    // 권총 → 과녁 레이저 점선 (조준 중)
    const gunAng = (() => { const [x, y] = pos(gs); return Math.atan2(y - cy, x - cx); })();
    if (ts >= 0 && ts < P.K * SHOT_MS) {
      const [x, y] = pos(gs);
      g.strokeStyle = aimed >= 0 ? 'rgba(226,64,47,.75)' : 'rgba(255,255,255,.55)'; g.lineWidth = aimed >= 0 ? 3 : 2; g.setLineDash([6, 8]);
      g.beginPath(); g.moveTo(cx + Math.cos(gunAng) * R0, cy + Math.sin(gunAng) * R0); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
    }
    // 카드
    const order = [...Array(n).keys()].sort((a, b) => (a === meIdx) - (b === meIdx));
    for (const i of order) {
      const slot = t < T.intro ? i : i + (P.slotOf[i] + n * 2 - i) * sp;
      const [x, y] = pos(slot), pop = Math.min(1, Math.max(0, (t - i * 35) / 350));
      if (pop <= 0) continue;
      const dead = deadNow.has(i), ht = t - hitAt(i);
      let ox = 0, sc = pop < 1 ? 0.5 + 0.5 * easeOut(pop) + Math.sin(pop * Math.PI) * 0.12 : 1;
      if (ht >= 0 && ht < 500) { ox = Math.sin(ht / 25) * 6 * (1 - ht / 500); sc *= 1 + 0.15 * (1 - ht / 500); }
      if (i === aimed) sc *= 1 + 0.07 * Math.sin(performance.now() / 70);
      const im = sprite(i, dead), w = im.width / dpr, h = im.height / dpr;
      g.save(); g.translate(x + ox, y); g.scale(sc, sc);
      if (i === meIdx) { g.strokeStyle = '#F6C85F'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, cs * 0.56, 0, 7); g.stroke(); }
      if (i === aimed) { g.strokeStyle = '#E2402F'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, cs * 0.6, 0, 7); g.stroke(); }
      if (t >= P.dur - T.outro && !dead) { g.fillStyle = `rgba(255,230,120,${0.35 + 0.25 * Math.sin(performance.now() / 160)})`; g.beginPath(); g.arc(0, 0, cs * 0.62, 0, 7); g.fill(); }
      g.drawImage(im, -w / 2, -cs * 0.52, w, h);
      if (i === meIdx) { const fs = Math.max(11, cs * 0.24); g.font = `${fs}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#F6C85F'; g.strokeStyle = '#3A2618'; g.lineWidth = 3; g.beginPath(); g.roundRect(-fs, -cs * 0.62 - fs * 0.9, fs * 2, fs * 1.2, fs * 0.5); g.fill(); g.stroke(); g.fillStyle = '#3A2618'; g.fillText('나', 0, -cs * 0.62 - fs * 0.28); }
      if (ht >= 0 && ht < 900) { g.globalAlpha = 1 - ht / 900; g.font = `${cs * 0.55}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💥', 0, -cs * 0.1 - ht / 30); g.globalAlpha = 1; }
      g.restore();
    }
    // 총알 궤적
    if (fired > 0) {
      const j = fired - 1, ft = t - (T.intro + T.spin + j * SHOT_MS + T.aim + T.hold);
      if (ft >= 0 && ft < 220) { const [x, y] = pos(P.shots[j].to); g.strokeStyle = `rgba(255,213,74,${1 - ft / 220})`; g.lineWidth = 5; g.beginPath(); g.moveTo(cx + Math.cos(gunAng) * R0 * 0.8, cy + Math.sin(gunAng) * R0 * 0.8); g.lineTo(x, y); g.stroke(); }
    }
    gun(gunAng, recoil, flash);
    // 가운데 글자 (탕! / 남은 총알)
    if (flash > 0) { g.font = `${R0 * 0.42}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#fff'; g.strokeText('탕!', cx, cy + R0 * 0.62); g.fillStyle = '#E2402F'; g.fillText('탕!', cx, cy + R0 * 0.62); }
    info(t);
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
    onInfo: (hud, t) => { if (timerEl.textContent !== hud) timerEl.textContent = hud; barEl.style.transform = `scaleX(${Math.max(0, 1 - t / dur)})`; },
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
    onInfo: (hud) => ctx.setProgress(hud),
    onEnd: () => { if (done) return; done = true; const alive = !m.plan.dead.has(0); setTimeout(() => ctx.finish({ score: alive ? 1 : 0, cleared: alive }), 1200); },
  });
  return {
    start() { running = true; t0 = 0; },
    snapshot: () => ({ score: m.plan.dead.has(0) ? 0 : 1, cleared: !m.plan.dead.has(0) }),
    stop() { running = false; },
    destroy: m.destroy,
  };
}
