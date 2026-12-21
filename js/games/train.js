// 🚂 기차 선로 바꾸기: 갈림길을 눌러 방향을 바꿔서 색깔 기차를 같은 색 역으로 보내기
// - 터널에서 기차가 하나씩 나와요. 갈림길 3개 → 역 4개 (빨강·노랑·초록·파랑, 모양 표시도 함께)
// - 기차가 갈림길에 닿는 순간의 방향으로 지나감. 갈수록 기차가 자주 나오고 빨라짐 (모든 기차가 같은 속도라 서로 겹치지 않음)
// - 기차 순서·색은 시드로 정해져 모든 학생이 같은 기차를 받음. 제 역에 보낸 기차 수로 순위
// - 캔버스로 그림. 가로 화면은 왼쪽→오른쪽, 세로 화면(휴대폰)은 위→아래로 선로를 돌려 그림
import { rng, randInt } from '../rng.js';

export const COLORS = [
  { c: '#E0604E', d: '#9E3A2C', name: '빨강', mark: '★' },
  { c: '#F2BC3C', d: '#A87A14', name: '노랑', mark: '●' },
  { c: '#6FA244', d: '#3F6524', name: '초록', mark: '▲' },
  { c: '#5B8FD0', d: '#2F5A90', name: '파랑', mark: '■' },
];
const LW = 1000, LH = 620; // 가로 화면 기준 논리 좌표

// 선로: 터널 → 갈림길1 → (갈림길2 | 갈림길3) → 역 4개
const NODES = { E: [10, 310], S1: [270, 310], S2: [520, 160], S3: [520, 460], T0: [880, 70], T1: [880, 250], T2: [880, 370], T3: [880, 550] };
const EDGES = [
  { from: 'E', to: 'S1', pts: [[10, 310], [270, 310]] },
  { from: 'S1', to: 'S2', pts: [[270, 310], [330, 310], [430, 160], [520, 160]] },
  { from: 'S1', to: 'S3', pts: [[270, 310], [330, 310], [430, 460], [520, 460]] },
  { from: 'S2', to: 'T0', pts: [[520, 160], [580, 160], [660, 70], [880, 70]] },
  { from: 'S2', to: 'T1', pts: [[520, 160], [580, 160], [660, 250], [880, 250]] },
  { from: 'S3', to: 'T2', pts: [[520, 460], [580, 460], [660, 370], [880, 370]] },
  { from: 'S3', to: 'T3', pts: [[520, 460], [580, 460], [660, 550], [880, 550]] },
];
const SWITCHES = [{ node: 'S1', outs: [1, 2] }, { node: 'S2', outs: [3, 4] }, { node: 'S3', outs: [5, 6] }];
const STATION = { T0: 0, T1: 1, T2: 2, T3: 3 };

// 모서리를 둥글게 다듬은 선로 → 촘촘한 점 + 누적 거리
function smooth(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], R = 40;
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r1 = Math.min(R, l1 / 2) / l1, r2 = Math.min(R, l2 / 2) / l2;
    const p = [b[0] + (a[0] - b[0]) * r1, b[1] + (a[1] - b[1]) * r1], q = [b[0] + (c[0] - b[0]) * r2, b[1] + (c[1] - b[1]) * r2];
    for (let t = 0; t <= 1; t += 0.1) out.push([(1 - t) ** 2 * p[0] + 2 * (1 - t) * t * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * (1 - t) * t * b[1] + t * t * q[1]]);
  }
  out.push(pts[pts.length - 1]);
  const cum = [0]; for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { p: out, cum, len: cum[cum.length - 1] };
}
const PATHS = EDGES.map((e) => smooth(e.pts));
function at(path, d) { // 거리 d 위치와 방향
  const { p, cum } = path; let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
  const t = Math.max(0, Math.min(1, (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)));
  return { x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, y: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, a: Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]) };
}

/** 기차 출발 시각·색 (시드 → 모든 학생 같음) */
export function makeSchedule(seed, limitMs) {
  const r = rng(seed ^ 0x7a11), out = []; let t = 1200, last = -1;
  while (t < limitMs - 7500) {
    let c = randInt(r, 4); if (c === last && r() < 0.5) c = randInt(r, 4);
    out.push({ t, c }); last = c;
    const f = t / limitMs; t += (3300 - 1950 * f) * (0.8 + 0.4 * r());
  }
  return out;
}
const speedAt = (t, limitMs) => 115 + 95 * Math.min(1, t / limitMs); // 논리 px/초

export default function create(stage, ctx) {
  const limitMs = ctx.def.limitMs, sched = makeSchedule(ctx.seed, limitMs);
  stage.classList.add('g-train');
  stage.innerHTML = '<canvas class="tr-cv"></canvas>';
  const cv = stage.querySelector('canvas'), g = cv.getContext('2d');
  const sw = SWITCHES.map(() => 0), trains = [], pops = [];
  let next = 0, ok = 0, miss = 0, lastT = 0, raf = 0, gone = false, running = false;
  let land = true, sc = 1, ox = 0, oy = 0, dpr = 1;
  const progress = () => ctx.setProgress(`✅ ${ok}  ❌ ${miss}`);

  function resize() {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    land = W >= H * 0.85;
    const lw = land ? LW : LH, lh = land ? LH : LW;
    sc = Math.min((W - 16) / lw, (H - 16) / lh); ox = (W - lw * sc) / 2; oy = (H - lh * sc) / 2;
  }
  const ro = new ResizeObserver(() => { resize(); draw(); }); ro.observe(stage);
  // 논리 좌표 → 화면 (세로 화면은 x·y를 바꿔 위→아래로)
  const tx = (x, y) => (land ? [ox + x * sc, oy + y * sc] : [ox + y * sc, oy + x * sc]);
  const ta = (a) => (land ? a : Math.PI / 2 - a);

  function toggle(i) {
    if (!running) return;
    sw[i] ^= 1; ctx.sfx.tap();
    const [x, y] = NODES[SWITCHES[i].node]; pops.push({ x, y, t: performance.now(), txt: '', ring: true });
  }
  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    let best = -1, bd = 1e9;
    SWITCHES.forEach((s, i) => { const [x, y] = tx(...NODES[s.node]); const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = i; } });
    if (best >= 0 && bd < Math.max(60, 90 * sc)) toggle(best);
  });
  const onKey = (e) => { const k = Number(e.key); if (k >= 1 && k <= 3) toggle(k - 1); };
  window.addEventListener('keydown', onKey);

  function update(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
    while (next < sched.length && sched[next].t <= t) { trains.push({ e: 0, d: 0, c: sched[next].c }); next++; ctx.sfx.pop(); }
    const v = speedAt(t, limitMs) * dt;
    for (const tr of trains) {
      if (tr.done) continue;
      tr.d += v;
      while (!tr.done && tr.d >= PATHS[tr.e].len) {
        tr.d -= PATHS[tr.e].len;
        const node = EDGES[tr.e].to, s = SWITCHES.findIndex((x) => x.node === node);
        if (s >= 0) tr.e = SWITCHES[s].outs[sw[s]];
        else { // 역 도착
          tr.done = true; const st = STATION[node], good = st === tr.c, [x, y] = NODES[node];
          if (good) { ok++; ctx.sfx.good(); } else { miss++; ctx.sfx.bad(); }
          pops.push({ x: x + 40, y, t: performance.now(), txt: good ? '+1' : '✕', good });
          progress();
        }
      }
    }
    for (let i = trains.length - 1; i >= 0; i--) if (trains[i].done) trains.splice(i, 1);
  }

  // ---------- 그리기 ----------
  function line(path, w, col, alpha = 1) {
    g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = w * sc; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); path.p.forEach(([x, y], i) => { const [a, b] = tx(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); g.globalAlpha = 1;
  }
  function rails(path, alpha) {
    g.setLineDash([5 * sc, 9 * sc]); line(path, 26, '#7A5232', alpha); g.setLineDash([]); // 침목
    line(path, 14, '#8E8A86', alpha); line(path, 8, '#CFE0B4', alpha); // 레일 두 줄 (가운데를 땅색으로 덮음)
  }
  function station(node) {
    const k = STATION[node], C = COLORS[k], [x, y] = tx(...NODES[node]), s = sc;
    g.save(); g.translate(x + 62 * s, y);
    g.fillStyle = '#FFF6DF'; g.strokeStyle = '#4A3222'; g.lineWidth = 3 * s;
    g.beginPath(); g.roundRect(-34 * s, -22 * s, 68 * s, 44 * s, 6 * s); g.fill(); g.stroke();
    g.fillStyle = C.c; g.beginPath(); g.moveTo(-44 * s, -18 * s); g.lineTo(0, -48 * s); g.lineTo(44 * s, -18 * s); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-30 * s, -27 * s); g.lineTo(0, -46 * s); g.lineTo(30 * s, -27 * s); g.lineTo(24 * s, -24 * s); g.lineTo(0, -39 * s); g.lineTo(-24 * s, -24 * s); g.closePath(); g.globalAlpha = .8; g.fill(); g.globalAlpha = 1; // 지붕 눈
    g.fillStyle = C.c; g.font = `${26 * s}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(C.mark, 0, 3 * s);
    g.restore();
  }
  function sw0(i) {
    const s = SWITCHES[i], [x, y] = tx(...NODES[s.node]), out = PATHS[s.outs[sw[i]]], p = at(out, 70);
    const [px, py] = tx(p.x, p.y), a = Math.atan2(py - y, px - x), R = 30 * sc;
    const near = trains.some((tr) => EDGES[tr.e].to === s.node && PATHS[tr.e].len - tr.d < 170);
    g.save(); g.translate(x, y);
    if (near) { g.fillStyle = 'rgba(246,200,95,.45)'; g.beginPath(); g.arc(0, 0, R * (1.45 + 0.12 * Math.sin(performance.now() / 90)), 0, 7); g.fill(); }
    g.fillStyle = '#FFF6DF'; g.strokeStyle = '#4A3222'; g.lineWidth = 4 * sc; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.stroke();
    g.rotate(a); g.fillStyle = '#E07A68'; g.beginPath(); g.moveTo(R * .62, 0); g.lineTo(-R * .2, -R * .45); g.lineTo(-R * .05, 0); g.lineTo(-R * .2, R * .45); g.closePath(); g.fill();
    g.restore();
    g.fillStyle = '#4A3222'; g.font = `${15 * sc}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), x, y + R + 12 * sc);
  }
  function train(tr) {
    const p = at(PATHS[tr.e], tr.d), [x, y] = tx(p.x, p.y), C = COLORS[tr.c], s = sc;
    g.save(); g.translate(x, y); g.rotate(ta(p.a));
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.roundRect(-30 * s, -15 * s, 60 * s, 34 * s, 9 * s); g.fill();
    g.fillStyle = C.c; g.strokeStyle = '#3A2618'; g.lineWidth = 3 * s;
    g.beginPath(); g.roundRect(-32 * s, -17 * s, 60 * s, 34 * s, 9 * s); g.fill(); g.stroke(); // 몸통
    g.fillStyle = C.d; g.beginPath(); g.roundRect(-30 * s, -17 * s, 22 * s, 34 * s, [9 * s, 0, 0, 9 * s]); g.fill(); // 운전실
    g.fillStyle = '#FFF6DF'; g.beginPath(); g.roundRect(-26 * s, -11 * s, 13 * s, 22 * s, 3 * s); g.fill(); // 창문
    g.fillStyle = '#3A2618'; g.beginPath(); g.arc(18 * s, 0, 7 * s, 0, 7); g.fill(); // 굴뚝
    g.fillStyle = '#FFE08A'; g.beginPath(); g.arc(29 * s, 0, 4 * s, 0, 7); g.fill(); // 앞 불빛
    g.restore();
    g.fillStyle = '#fff'; g.font = `${17 * s}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(C.mark, x, y + 1);
  }
  function draw() {
    const W = cv.width / dpr, H = cv.height / dpr; if (!W) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    // 고른 쪽 선로는 진하게, 아닌 쪽은 흐리게
    const live = new Set([0]); SWITCHES.forEach((s, i) => live.add(s.outs[sw[i]]));
    PATHS.forEach((p, i) => { if (!live.has(i)) rails(p, 0.35); });
    PATHS.forEach((p, i) => { if (live.has(i)) rails(p, 1); });
    // 터널
    const [ex, ey] = tx(...NODES.E); g.save(); g.translate(ex, ey); if (!land) g.rotate(Math.PI / 2);
    g.fillStyle = '#8C6A45'; g.strokeStyle = '#4A3222'; g.lineWidth = 3 * sc; g.beginPath(); g.roundRect(-14 * sc, -40 * sc, 34 * sc, 80 * sc, 10 * sc); g.fill(); g.stroke();
    g.fillStyle = '#2B1C12'; g.beginPath(); g.roundRect(4 * sc, -26 * sc, 14 * sc, 52 * sc, 6 * sc); g.fill(); g.restore();
    Object.keys(STATION).forEach(station);
    SWITCHES.forEach((_, i) => sw0(i));
    trains.forEach(train);
    const now = performance.now();
    for (let i = pops.length - 1; i >= 0; i--) {
      const q = pops[i], k = (now - q.t) / 700; if (k >= 1) { pops.splice(i, 1); continue; }
      const [x, y] = tx(q.x, q.y);
      if (q.ring) { g.strokeStyle = `rgba(246,200,95,${1 - k})`; g.lineWidth = 5 * sc; g.beginPath(); g.arc(x, y, (30 + 30 * k) * sc, 0, 7); g.stroke(); continue; }
      g.globalAlpha = 1 - k; g.fillStyle = q.good ? '#2E7D32' : '#D2483A'; g.font = `${34 * sc}px Jua, sans-serif`; g.textAlign = 'center'; g.fillText(q.txt, x, y - (20 + 40 * k) * sc); g.globalAlpha = 1;
    }
  }
  function loop() {
    if (gone) return;
    raf = requestAnimationFrame(loop);
    if (running) update(ctx.elapsed());
    draw();
  }

  resize(); progress();
  raf = requestAnimationFrame(loop);
  window.__train = { sched, sw, toggle, get ok() { return ok; }, get miss() { return miss; }, get trains() { return trains; }, SWITCHES, EDGES };
  return {
    start(resume = 0) { lastT = resume; while (next < sched.length && sched[next].t < resume - 9000) next++; running = true; },
    snapshot: () => ({ score: ok, cleared: false }),
    stop() { running = false; },
    destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); },
  };
}
