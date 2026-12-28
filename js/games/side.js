// 🐻 니편내편: 줄 맨 앞 동물을 제 편(왼쪽·오른쪽)으로 보내기. 맞으면 +1점, 틀리면 -1점
// - 40초까지는 왼쪽 1마리·오른쪽 1마리, 그 뒤로는 2마리씩
// - 줄 순서는 모두 같은 규칙으로 만들되, 어느 동물이 어느 편인지와 좌우는 학생마다 다름 (옆 화면을 보고 따라 할 수 없게)
// - 그림은 선생님이 준 그림에서 오려 씀 (tools/make_side_art.py)
import { rng } from '../rng.js';
import { pixelRatio, watchSize } from '../perf.js';

export const SWITCH = 40000, STUN = 400, MAX = 3000; // 틀리면 0.4초 쉼 (마구 누르기 방지)
/** 줄 순서: [편(0 왼쪽·1 오른쪽), 그 편의 몇 번째 동물(0·1)] — 같은 편은 4번까지만 이어짐 */
export function makeLine(seed, n = MAX) {
  const r = rng(seed), out = []; let run = 0, prev = -1;
  for (let i = 0; i < n; i++) { let d = r() < 0.5 ? 0 : 1; const w = r() < 0.5 ? 0 : 1; if (d === prev && run >= 4) d = 1 - d; run = d === prev ? run + 1 : 1; prev = d; out.push([d, w]); }
  return out;
}

const img = (n) => { const im = new Image(); im.src = new URL(`../../img/side/${n}.webp`, import.meta.url).href; return im; };
const C = [0, 1, 2, 3].map((i) => img('c' + i)), F = [0, 1, 2, 3].map((i) => img('f' + i)), ART = { al: img('al'), ar: img('ar'), sign: img('sign') };
const GLOW = ['#A9D98B', '#F9AFC4', '#F9B867', '#9CC8F0'], PALE = ['#E4F3D6', '#FDE1E9', '#FFE9CC', '#DDEDFB']; // 곰 · 토끼 · 다람쥐 · 고슴도치
const LINE = '#4A3222', ICE = '#7FA3BD';
// 줄에 선 자리: 앞에서부터 발 높이(0 동굴 입구 ~ 1 맨 앞)와 키
const FOOT = [1, 0.745, 0.59, 0.455, 0.338, 0.237, 0.15, 0.08, 0.02], TALL = [235, 158, 142, 126, 110, 95, 80, 67, 56], SHOW = 8;
const mix = (a, i, t) => a[i] + ((a[i + 1] ?? a[i]) - a[i]) * t;

export default function create(stage, ctx) {
  const KEY = ctx.storeKey ? ctx.storeKey + '_side' : null; let sv = null;
  try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  if (!sv) { const p = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } sv = { i: 0, score: 0, at: 0, p, flip: Math.random() < 0.5 ? 1 : 0, sw: null }; }
  const line = makeLine(ctx.seed), save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  const side = (i) => line[i % MAX][0] ^ sv.flip; // 0 왼쪽 · 1 오른쪽
  const who = (i) => sv.p[side(i) + (sv.sw != null && i >= sv.sw ? line[i % MAX][1] * 2 : 0)]; // p: [왼1, 오1, 왼2, 오2]

  stage.classList.add('g-side'); stage.innerHTML = '<canvas class="game"></canvas>';
  const cv = stage.firstChild, g = cv.getContext('2d');
  let active = false, dead = false, raf = 0, last = 0, W = 1, H = 1, U = 1, VH = 900, dx = 260, back = null, dirty = true, seen = 0;
  let slide = 0, stun = 0, join = sv.sw != null ? 1 : 0, tip = 0, outs = [], pops = [], hit = [0, 0, 0, 0], push = [0, 0];
  const info = () => ctx.setProgress(`⭐ ${sv.score}점`);

  function send(d) {
    if (!active) return; push[d] = 1; dirty = true;
    if (stun > 0) return;
    const i = sv.i, ok = side(i) === d, c = who(i); sv.i++; sv.score += ok ? 1 : -1; sv.at = Math.round(ctx.elapsed());
    outs.push({ c, d, ok, t: 0, y: sv.p.indexOf(c) >= 2 ? 1 : 0 }); slide = 1;
    pops = pops.filter((p) => p.d !== d); pops.push({ d, ok, t: 0 }); if (ok) { hit[sv.p.indexOf(c)] = 1; ctx.sfx.tap(); } else { stun = STUN / 1000; ctx.sfx.bad(); }
    info(); save();
  }
  stage.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.button > 0) return; const b = cv.getBoundingClientRect(); send(e.clientX - b.left < b.width / 2 ? 0 : 1); });
  const DIR = { ArrowLeft: 0, ArrowRight: 1, KeyA: 0, KeyD: 1 }; // e.code: 한글 상태에서도 자판 위치 그대로
  const onKey = (e) => { const d = DIR[e.code] ?? DIR[e.key]; if (d == null) return; e.preventDefault(); if (!e.repeat) send(d); };
  window.addEventListener('keydown', onKey);

  // ---------- 그리기 (단위: U = 그림 1칸) ----------
  const TOP = () => VH * 0.2, MOUTH = () => TOP() + 62, FRONT = () => VH - 42, K = () => Math.min(1.12, Math.max(0.9, VH / 1000));
  function layout() {
    W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return;
    const d = pixelRatio(); cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    U = Math.min(W / 800, H / 900); VH = H / U; dx = Math.min(W / U * 0.335, 400); g.setTransform(d * U, 0, 0, d * U, d * W / 2, 0); back = null; dirty = true; // 가로 0 = 화면 가운데
  }
  // 동그라미 반지름과 높이: 물가와 화살표 단추 사이에 2개가 겹치지 않게 (k: 2마리씩이면 1)
  const RAD = () => Math.min(112, (VH - 200 - TOP() - 42 - 10) / 4 - 13);
  const cy2 = (row, k) => { const a = TOP() + 42, b = VH - 200, m = (a + b) / 2, h = Math.min(RAD() + 18 + (b - a - 4 * (RAD() + 13)) / 6, 150); return m + (row ? h : -h * k); };
  /** 바뀌지 않는 풍경은 한 번만 그려 둠 */
  function scenery() {
    back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height; const q = back.getContext('2d'); q.setTransform(g.getTransform());
    const X = W / U / 2 + 2, T = TOP(), r = rng(77), F0 = FRONT(), M = MOUTH(); q.lineJoin = q.lineCap = 'round';
    const sky = q.createLinearGradient(0, 0, 0, T); sky.addColorStop(0, '#9CCBEA'); sky.addColorStop(1, '#D9EDF7'); q.fillStyle = sky; q.fillRect(-X, 0, X * 2, T + 5);
    for (let x = -Math.ceil(X / 250) * 250, n = 0; x < X + 250; x += 125, n++) { // 눈 덮인 산
      const h = T * (0.5 + ((n * 37) % 10) / 28), w = 150 + (n * 53) % 60, c = ['#8FB4A4', '#9DB7CC', '#7FA796'][n % 3];
      q.beginPath(); q.moveTo(x - w, T + 6); q.quadraticCurveTo(x - w * 0.35, T - h * 0.7, x - 14, T - h); q.quadraticCurveTo(x, T - h - 8, x + 14, T - h); q.quadraticCurveTo(x + w * 0.35, T - h * 0.7, x + w, T + 6); q.closePath(); q.fillStyle = c; q.fill(); q.strokeStyle = '#6C8FA3'; q.lineWidth = 3; q.stroke();
      q.save(); q.clip(); q.fillStyle = '#FBFDFE'; q.beginPath(); q.moveTo(x - 90, T - h - 20); q.lineTo(x - 62, T - h * 0.62); q.lineTo(x - 34, T - h * 0.74); q.lineTo(x - 8, T - h * 0.55); q.lineTo(x + 24, T - h * 0.72); q.lineTo(x + 62, T - h * 0.6); q.lineTo(x + 90, T - h - 20); q.fill(); q.restore();
    }
    q.fillStyle = '#86BEDF'; q.fillRect(-X, T - 6, X * 2, 34); q.strokeStyle = '#5F93B5'; q.lineWidth = 3; q.beginPath(); q.moveTo(-X, T - 6); q.lineTo(X, T - 6); q.stroke();
    q.fillStyle = '#FBFCFB'; q.beginPath(); q.moveTo(-X, T + 26); for (let x = -X; x < X; x += 80) q.quadraticCurveTo(x + 40, T + 14 + r() * 22, x + 80, T + 24); q.lineTo(X + 80, VH + 5); q.lineTo(-X, VH + 5); q.closePath(); q.fill(); q.strokeStyle = ICE; q.stroke();
    q.fillStyle = '#DCE9F1'; for (let i = 0; i < 46; i++) { const x = (r() * 2 - 1) * X, y = T + 60 + r() * (VH - T - 70); q.beginPath(); q.arc(x, y, 4 + r() * 6, 0, 7); q.fill(); }
    q.strokeStyle = '#BBD6E8'; q.lineWidth = 4; for (let i = 0; i < 9; i++) { const x = (i % 2 ? 1 : -1) * (165 + r() * Math.max(60, X - 200)), y = T + 90 + (i / 9) * (VH - T - 150), n = 13 + r() * 10; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + 0.5; q.beginPath(); q.moveTo(x - Math.cos(a) * n, y - Math.sin(a) * n); q.lineTo(x + Math.cos(a) * n, y + Math.sin(a) * n); q.stroke(); } }
    // 눈길: 동굴에서 앞으로 넓어짐
    const edge = (s, e) => { q.bezierCurveTo(s * (78 + e), M + (F0 - M) * 0.3, s * (96 + e), M + (F0 - M) * 0.62, s * (142 + e), F0 - 60); q.quadraticCurveTo(s * (160 + e), F0, s * (225 + e), VH + 10); };
    for (const [e, c] of [[26, '#D3E2EC'], [0, '#C3D0D9']]) {
      q.fillStyle = c; q.beginPath(); q.moveTo(-68 - e, M - 40); edge(-1, e); q.lineTo(225 + e, VH + 10); const L = [[68 + e, M - 40]]; q.quadraticCurveTo(160 + e, F0, 142 + e, F0 - 60); q.bezierCurveTo(96 + e, M + (F0 - M) * 0.62, 78 + e, M + (F0 - M) * 0.3, ...L[0]); q.closePath(); q.fill(); q.strokeStyle = e ? '#A9C5D8' : ICE; q.lineWidth = 3.5; q.stroke();
    }
    // 동굴 지붕
    q.fillStyle = '#4F5D6B'; q.beginPath(); q.moveTo(-86, M + 6); q.quadraticCurveTo(-80, M - 78, 0, M - 82); q.quadraticCurveTo(80, M - 78, 86, M + 6); q.closePath(); q.fill();
    const sh = q.createLinearGradient(0, M - 20, 0, M + 60); sh.addColorStop(0, 'rgba(79,93,107,.9)'); sh.addColorStop(1, 'rgba(79,93,107,0)'); q.fillStyle = sh; q.fillRect(-74, M, 148, 60);
  }
  /** 동굴 지붕은 줄 뒤쪽 동물을 가려야 해서 나중에 그림 */
  function roof() {
    const M = MOUTH(), top = () => { g.moveTo(-215, M + 4); g.quadraticCurveTo(-130, M - 24, -100, M - 60); g.quadraticCurveTo(-62, M - 108, 0, M - 110); g.quadraticCurveTo(62, M - 108, 100, M - 60); g.quadraticCurveTo(130, M - 24, 215, M + 4); };
    g.fillStyle = '#FBFCFB'; g.strokeStyle = ICE; g.lineWidth = 3.5; g.lineCap = 'round';
    g.beginPath(); top(); g.quadraticCurveTo(130, M + 16, 96, M + 14); g.quadraticCurveTo(84, M - 52, 0, M - 58); g.quadraticCurveTo(-84, M - 52, -96, M + 14); g.quadraticCurveTo(-130, M + 16, -215, M + 4); g.fill();
    g.beginPath(); top(); g.moveTo(96, M + 14); g.quadraticCurveTo(84, M - 52, 0, M - 58); g.quadraticCurveTo(-84, M - 52, -96, M + 14); g.stroke();
  }
  const pic = (im, x, foot, h, rot = 0) => { if (!im.naturalWidth) return; const w = h * im.naturalWidth / im.naturalHeight; if (rot) { g.save(); g.translate(x, foot - h / 2); g.rotate(rot); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); } else g.drawImage(im, x - w / 2, foot - h, w, h); };
  const text = (t, x, y, n, c, o = 0, oc = '#fff') => { g.font = `${n}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (o) { g.lineWidth = o; g.strokeStyle = oc; g.strokeText(t, x, y); } g.fillStyle = c; g.fillText(t, x, y); };
  function badge(s, k) { // 어느 동물이 어느 편인지 알려 주는 동그라미
    const c = sv.p[s], x = (s % 2 ? 1 : -1) * dx, y = cy2(s >> 1, join), q = hit[s], z = RAD() / 112, r = 112 * z * (1 + q * 0.08) * k; if (r < 2) return;
    g.globalAlpha = 0.45; g.fillStyle = GLOW[c]; g.beginPath(); g.arc(x, y, r + 13, 0, 7); g.fill(); g.globalAlpha = 1;
    g.fillStyle = PALE[c]; g.strokeStyle = GLOW[c]; g.lineWidth = 10; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, r - 9, 0, 7); g.stroke();
    pic(C[c], x, y + 88 * z * k * (1 + q * 0.08), 172 * z * k * (1 + q * 0.08));
  }
  function draw() {
    if (!back) scenery();
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.restore();
    const M = MOUTH(), L = FRONT() - M, k = K();
    // 줄: 뒤에서부터
    const jig = stun > 0 ? Math.sin(stun * 70) * 7 : 0;
    for (let d = SHOW; d >= 0; d--) {
      const at = d + slide, a = Math.floor(at), t = at - a; if (a >= SHOW) continue;
      const foot = M + L * mix(FOOT, a, t), h = mix(TALL, a, t) * k, c = who(sv.i + d), front = d === 0 && slide < 0.5;
      if (front) { g.fillStyle = 'rgba(70,95,115,.2)'; g.beginPath(); g.ellipse(0, foot - 4, h * 0.42, h * 0.08, 0, 0, 7); g.fill(); pic(F[c], jig, foot + h * 0.05, h * 1.1); }
      else { if (at > 5.5) g.globalAlpha = Math.max(0.25, 1 - (at - 5.5) * 0.3); pic(C[c], 0, foot, h); g.globalAlpha = 1; }
    }
    roof();
    badge(0, 1); badge(1, 1); if (join > 0) { const e = 1 - (1 - join) ** 3; badge(2, e); badge(3, e); }
    // 화살표 단추
    for (const d of [0, 1]) { const im = d ? ART.ar : ART.al, n = 160 * (1 - push[d] * 0.1); if (im.naturalWidth) g.drawImage(im, (d ? 1 : -1) * dx - n / 2, VH - 108 - n / 2 + push[d] * 5, n, n); }
    // 날아가는 동물
    for (const o of outs) { const t = o.t / 0.26, e = 1 - (1 - t) ** 2, ty = o.ok ? cy2(o.y, join) + 80 : VH - 120, x = (o.d ? 1 : -1) * (dx + (o.ok ? 0 : 120)) * e; g.globalAlpha = 1 - t * t * 0.8; pic(C[o.c], x, FRONT() + (ty - FRONT()) * e - Math.sin(t * Math.PI) * 40, 225 * k * (1 - e * 0.35), (o.d ? 1 : -1) * e * (o.ok ? 0.3 : 1.6)); } g.globalAlpha = 1;
    for (const p of pops) { const t = p.t / 0.6; g.globalAlpha = Math.min(1, (1 - t) * 2.5); text(p.ok ? '+1' : '-1', (p.d ? 1 : -1) * 150, FRONT() - 235 - t * 60, 66, p.ok ? '#3F7A45' : '#C2493E', 11); } g.globalAlpha = 1;
    // 점수판
    const sw = Math.min(290, TOP() * 1.55), sh = sw * 162 / 291, sx = Math.min(W / U / 2 - sw / 2 - 14, dx + 10), sy = Math.max(6, (TOP() - sh) / 2); if (ART.sign.naturalWidth) g.drawImage(ART.sign, sx - sw / 2, sy, sw, sh); text(String(sv.score), sx, sy + sh * 0.63, sh * 0.42, '#FFF6DF', 9, '#6B4226');
    if (tip > 0) { const a = Math.min(1, tip * 3), y = TOP() + 96; g.globalAlpha = a; g.fillStyle = '#FFF6DF'; g.strokeStyle = LINE; g.lineWidth = 5; g.beginPath(); g.roundRect(-250, y - 42, 500, 84, 42); g.fill(); g.stroke(); text('새 친구 등장! 이제 2마리씩', 0, y + 3, 38, LINE); g.globalAlpha = 1; }
  }
  const pics = [...C, ...F, ...Object.values(ART)]; let fonts = false; document.fonts && document.fonts.load('20px Jua', '점수0').then(() => { fonts = dirty = true; }).catch(() => {});
  function loop(ts) {
    if (dead) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
    if (active && sv.sw == null && ctx.elapsed() >= SWITCH) { sv.sw = sv.i + 2; tip = 2.2; ctx.sfx.good(); save(); } // 바로 앞 2마리는 그대로 두고 그 뒤부터 섞임
    const n = pics.filter((im) => im.complete).length; if (n !== seen) { seen = n; dirty = true; }
    const move = slide > 0 || stun > 0 || tip > 0 || outs.length || pops.length || (sv.sw != null && join < 1) || hit.some((v) => v > 0) || push.some((v) => v > 0);
    if (!move && !dirty) return; // 움직이는 것이 없으면 다시 그리지 않음
    slide = Math.max(0, slide - dt / 0.12); stun = Math.max(0, stun - dt); tip = Math.max(0, tip - dt); if (sv.sw != null) join = Math.min(1, join + dt / 0.45);
    hit = hit.map((v) => Math.max(0, v - dt * 5)); push = push.map((v) => Math.max(0, v - dt * 8)); for (const o of outs) o.t += dt; outs = outs.filter((o) => o.t < 0.26); for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 0.6);
    dirty = false; if (W > 1) draw();
  }
  const ro = watchSize(stage, layout); info(); layout(); raf = requestAnimationFrame(loop);
  window.__side = { sv, side, who, send, get stun() { return stun; }, front: () => side(sv.i) };
  return {
    start() { active = true; save(); },
    snapshot: () => ({ score: sv.score, cleared: false, at: sv.at }),
    stop() { active = false; dirty = true; save(); },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); },
  };
}
