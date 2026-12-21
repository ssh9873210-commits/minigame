// 🚂 기차 선로 바꾸기: 갈림길을 눌러 방향을 바꿔서 색깔 기차를 같은 색 도착역으로 보내기
// - 출발역 3곳(빨강·파랑·노랑)에서 기차가 출발 → 갈림길 5개 → 도착역 4곳(빨강·파랑·노랑·초록)
// - 어느 출발역에서든 모든 도착역으로 갈 수 있음 (가운데에서 선로가 X자로 엇갈림)
// - 기차는 갈림길에 닿는 순간의 화살표 방향으로 감. 갈수록 자주 출발하고 빨라짐 (모든 기차가 같은 속도)
// - 기차 순서·출발역·색은 시드로 정해져 모든 학생이 같은 기차를 받음. 제 역에 보낸 기차 수로 순위
// - 화면은 참고 그림(풀밭·나무 침목 선로·지붕 있는 역) 느낌으로 캔버스에 그림. 세로 화면은 위→아래로 돌려 그림
import { rng, randInt } from '../rng.js';

export const COLORS = [
  { c: '#D9483B', d: '#A12E25', l: '#F07A6C', name: '빨강', mark: '★' },
  { c: '#3F73C8', d: '#284F90', l: '#76A0E2', name: '파랑', mark: '■' },
  { c: '#F0B92E', d: '#B78510', l: '#FAD66E', name: '노랑', mark: '●' },
  { c: '#4FA046', d: '#33702D', l: '#80C477', name: '초록', mark: '▲' },
];
const LW = 1000, LH = 620; // 가로 화면 기준 논리 좌표

const NODES = {
  A: [60, 120], B: [60, 310], C: [60, 500], // 출발역 (빨강·파랑·노랑 지붕)
  SB: [250, 310], H1: [480, 215], H2: [480, 405], F1: [760, 165], F2: [760, 455], // 갈림길
  TR: [925, 95], TB: [925, 240], TY: [925, 380], TG: [925, 525], // 도착역
};
const E = (from, to, pts) => ({ from, to, pts: [NODES[from], ...pts, NODES[to]] });
const EDGES = [
  E('A', 'H1', [[300, 120], [400, 215]]),
  E('B', 'SB', []),
  E('SB', 'H1', [[300, 310], [400, 215]]),
  E('SB', 'H2', [[300, 310], [400, 405]]),
  E('C', 'H2', [[300, 500], [400, 405]]),
  E('H1', 'F1', [[540, 215], [640, 165]]),
  E('H1', 'F2', [[540, 215], [690, 455]]),
  E('H2', 'F1', [[540, 405], [690, 165]]),
  E('H2', 'F2', [[540, 405], [640, 455]]),
  E('F1', 'TR', [[800, 165], [845, 95]]),
  E('F1', 'TB', [[800, 165], [845, 240]]),
  E('F2', 'TY', [[800, 455], [845, 380]]),
  E('F2', 'TG', [[800, 455], [845, 525]]),
];
const ei = (f, t) => EDGES.findIndex((e) => e.from === f && e.to === t);
const SWITCHES = [['SB', 'H1', 'H2'], ['H1', 'F1', 'F2'], ['H2', 'F1', 'F2'], ['F1', 'TR', 'TB'], ['F2', 'TY', 'TG']].map(([n, a, b]) => ({ node: n, outs: [ei(n, a), ei(n, b)] }));
const STARTS = [{ node: 'A', c: 0 }, { node: 'B', c: 1 }, { node: 'C', c: 2 }];
const STATION = { TR: 0, TB: 1, TY: 2, TG: 3 };
const CAR_GAP = 60; // 기관차 중심 ~ 객차 중심

// 모서리를 둥글게 다듬은 선로 → 촘촘한 점 + 누적 거리
function smooth(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], R = 45;
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r1 = Math.min(R, l1 / 2) / l1, r2 = Math.min(R, l2 / 2) / l2;
    const p = [b[0] + (a[0] - b[0]) * r1, b[1] + (a[1] - b[1]) * r1], q = [b[0] + (c[0] - b[0]) * r2, b[1] + (c[1] - b[1]) * r2];
    for (let t = 0; t <= 1.001; t += 0.1) out.push([(1 - t) ** 2 * p[0] + 2 * (1 - t) * t * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * (1 - t) * t * b[1] + t * t * q[1]]);
  }
  out.push(pts[pts.length - 1]);
  const cum = [0]; for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { p: out, cum, len: cum[cum.length - 1] };
}
const PATHS = EDGES.map((e) => smooth(e.pts));
function at(path, d) {
  const { p, cum } = path; d = Math.max(0, Math.min(path.len, d));
  let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
  const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
  return { x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, y: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, a: Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]) };
}
// 지나온 선로(route)를 따라 거리 q 지점 (객차 위치용)
function onRoute(route, q) {
  for (const e of route) { const L = PATHS[e].len; if (q <= L) return at(PATHS[e], q); q -= L; }
  const last = PATHS[route[route.length - 1]]; return at(last, last.len);
}
const baseOf = (tr) => tr.route.slice(0, -1).reduce((a, e) => a + PATHS[e].len, 0);

/** 기차 출발 시각·출발역·색 (시드 → 모든 학생 같음) */
export function makeSchedule(seed, limitMs) {
  const r = rng(seed ^ 0x7a11), out = []; let t = 1500, lastS = -1;
  while (t < limitMs - 8000) {
    let s = randInt(r, 3); if (s === lastS) s = randInt(r, 3); // 같은 역에서 연달아 덜 나오게
    out.push({ t, s, c: randInt(r, 4) }); lastS = s;
    const f = t / limitMs; t += (3400 - 1900 * f) * (0.85 + 0.3 * r());
  }
  return out;
}
const speedAt = (t, limitMs) => 105 + 85 * Math.min(1, t / limitMs); // 논리 px/초

// 풀밭 장식 (꽃·덤불) — 선로·역과 떨어진 곳에만
const DECO = (() => {
  const r = rng(4242), out = [];
  const far = (x, y) => PATHS.every((P) => P.p.every(([a, b]) => Math.hypot(a - x, b - y) > 40)) && x > 200 && x < 880;
  for (let k = 0; k < 600 && out.length < 34; k++) {
    const x = 20 + r() * 960, y = 15 + r() * 590;
    if (far(x, y)) out.push({ x, y, t: r() < 0.3 ? 'bush' : 'flower', c: ['#F6C85F', '#F29BB0', '#FFFFFF', '#B79CE8'][randInt(r, 4)], s: 0.8 + r() * 0.5 });
  }
  return out;
})();

export default function create(stage, ctx) {
  const limitMs = ctx.def.limitMs, sched = makeSchedule(ctx.seed, limitMs);
  stage.classList.add('g-train');
  stage.innerHTML = '<canvas class="tr-cv"></canvas>';
  const cv = stage.querySelector('canvas'), g = cv.getContext('2d');
  const sw = SWITCHES.map(() => 0), trains = [], pops = [], smoke = [];
  let next = 0, ok = 0, miss = 0, lastT = 0, raf = 0, gone = false, running = false;
  let land = true, sc = 1, ox = 0, oy = 0, dpr = 1;
  const progress = () => ctx.setProgress(`✅ ${ok}  ❌ ${miss}`);

  function resize() {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    land = W >= H * 0.85;
    const lw = land ? LW : LH, lh = land ? LH : LW;
    sc = Math.min(W / lw, H / lh); ox = (W - lw * sc) / 2; oy = (H - lh * sc) / 2;
  }
  const ro = new ResizeObserver(() => { resize(); draw(); }); ro.observe(stage);
  const tx = (x, y) => (land ? [ox + x * sc, oy + y * sc] : [ox + y * sc, oy + x * sc]);
  const ta = (a) => (land ? a : Math.PI / 2 - a);
  // 논리 좌표 (x,y) 로 옮겨서 그리기 시작 (세로 화면은 축이 바뀜). 건물은 회전 없이 늘 똑바로 섬
  function local(x, y, a) { const [X, Y] = tx(x, y); g.save(); g.translate(X, Y); g.scale(sc, sc); if (a !== undefined) g.rotate(ta(a)); }

  function toggle(i) {
    if (!running) return;
    sw[i] ^= 1; ctx.sfx.tap();
    const [x, y] = NODES[SWITCHES[i].node]; pops.push({ x, y, t: performance.now(), ring: true });
  }
  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    let best = -1, bd = 1e9;
    SWITCHES.forEach((s, i) => { const [x, y] = tx(...NODES[s.node]); const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = i; } });
    if (best >= 0 && bd < Math.max(44, 80 * sc)) toggle(best);
  });
  const onKey = (e) => { const k = Number(e.key); if (k >= 1 && k <= 5) toggle(k - 1); };
  window.addEventListener('keydown', onKey);

  function update(t) {
    const dt = Math.min(0.05, Math.max(0, t - lastT) / 1000); lastT = t;
    while (next < sched.length && sched[next].t <= t) {
      const S = sched[next], st = STARTS[S.s];
      trains.push({ route: [EDGES.findIndex((e) => e.from === st.node)], s: 0, c: S.c, puff: 0 }); next++; ctx.sfx.pop();
    }
    const v = speedAt(t, limitMs) * dt;
    for (const tr of trains) {
      if (tr.done) { tr.fade -= dt * 2.5; continue; }
      tr.s += v; tr.puff -= dt;
      if (tr.puff <= 0) { tr.puff = 0.22; const p = onRoute(tr.route, tr.s); smoke.push({ x: p.x + Math.cos(p.a) * 2, y: p.y + Math.sin(p.a) * 2, life: 1 }); }
      // 지금 선로 끝에 닿으면: 갈림길이면 화살표 방향대로, 도착역이면 판정
      let base = baseOf(tr), cur = tr.route[tr.route.length - 1];
      while (!tr.done && tr.s - base >= PATHS[cur].len) {
        const node = EDGES[cur].to, si = SWITCHES.findIndex((x) => x.node === node);
        if (node in STATION) {
          tr.done = true; tr.fade = 1; tr.s = base + PATHS[cur].len;
          const good = STATION[node] === tr.c, [x, y] = NODES[node];
          if (good) { ok++; ctx.sfx.good(); } else { miss++; ctx.sfx.bad(); }
          pops.push({ x: x - 50, y, t: performance.now(), txt: good ? '+1' : '✕', good });
          progress();
        } else {
          base += PATHS[cur].len;
          cur = si >= 0 ? SWITCHES[si].outs[sw[si]] : EDGES.findIndex((e) => e.from === node);
          tr.route.push(cur);
        }
      }
    }
    for (let i = trains.length - 1; i >= 0; i--) if (trains[i].done && trains[i].fade <= 0) trains.splice(i, 1);
    for (let i = smoke.length - 1; i >= 0; i--) { smoke[i].life -= dt * 1.4; if (smoke[i].life <= 0) smoke.splice(i, 1); }
  }

  // ---------- 그리기 ----------
  function stroke(path, w, col, dash) {
    g.strokeStyle = col; g.lineWidth = w * sc; g.lineCap = dash ? 'butt' : 'round'; g.lineJoin = 'round'; g.setLineDash(dash ? dash.map((x) => x * sc) : []);
    g.beginPath(); path.forEach(([x, y], i) => { const [a, b] = tx(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); g.setLineDash([]);
  }
  const offset = (P, o) => P.p.map((pt, i) => { const a = P.p[Math.max(0, i - 1)], b = P.p[Math.min(P.p.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [pt[0] - ((b[1] - a[1]) / L) * o, pt[1] + ((b[0] - a[0]) / L) * o]; });
  function rails(P, alpha) {
    g.globalAlpha = alpha;
    stroke(P.p, 24, '#7B4F2C', [6, 8]); // 나무 침목
    for (const o of [-7, 7]) { const L = offset(P, o); stroke(L, 4.5, '#5E5A56'); stroke(L, 1.8, '#D6D3CC'); } // 쇠 레일
    g.globalAlpha = 1;
  }
  function flower(d) {
    local(d.x, d.y); g.scale(d.s, d.s);
    if (d.t === 'bush') {
      g.fillStyle = '#6FA84C'; [[-9, 2, 10], [0, -4, 12], [10, 2, 10]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
      g.fillStyle = '#8CC064'; g.beginPath(); g.arc(-2, -7, 6, 0, 7); g.fill();
    } else {
      g.fillStyle = d.c; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(Math.cos(k * 1.256) * 4, Math.sin(k * 1.256) * 4, 3.2, 0, 7); g.fill(); }
      g.fillStyle = '#F2A93B'; g.beginPath(); g.arc(0, 0, 2.4, 0, 7); g.fill();
    }
    g.restore();
  }
  // 출발역: 플랫폼(기차 아래) + 기둥·색 지붕(기차 위) → 기차가 지붕 아래에서 나옴
  function startShed(k, top) {
    const C = COLORS[STARTS[k].c], [x, y] = NODES[STARTS[k].node];
    if (!top) {
      local(x + 30, y + 22, 0); g.fillStyle = '#BDB6AA'; g.strokeStyle = '#6B5B4B'; g.lineWidth = 2;
      g.beginPath(); g.roundRect(-80, 0, 160, 14, 3); g.fill(); g.stroke(); g.restore(); return;
    }
    local(x + 30, y);
    const H = land ? 1 : 0.62; // 세로 화면에서는 옆 역과 안 겹치게 조금 작게
    g.scale(H, H);
    g.fillStyle = '#5A3A22'; [-62, 0, 62].forEach((px) => g.fillRect(px - 3, -34, 6, 50));
    g.fillStyle = C.c; g.strokeStyle = '#3A2618'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-84, -28); g.lineTo(-70, -58); g.lineTo(70, -58); g.lineTo(84, -28); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = C.d; g.fillRect(-82, -33, 164, 6);
    g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.roundRect(-70, -64, 140, 9, 5); g.fill(); // 지붕 위 눈
    g.restore();
  }
  // 도착역: 플랫폼 + 크림색 건물 + 색 지붕 + 시계 + 색 모양
  function endStation(node) {
    const C = COLORS[STATION[node]], [x, y] = NODES[node];
    local(x, y);
    if (!land) g.scale(0.78, 0.78);
    g.fillStyle = '#BDB6AA'; g.strokeStyle = '#6B5B4B'; g.lineWidth = 2; g.beginPath(); g.roundRect(-52, 14, 98, 16, 3); g.fill(); g.stroke();
    g.fillStyle = '#F6E8CB'; g.strokeStyle = '#3A2618'; g.lineWidth = 3; g.beginPath(); g.roundRect(-44, -46, 82, 54, 4); g.fill(); g.stroke();
    g.fillStyle = '#9BC3E6'; g.lineWidth = 2; [[-36, -30], [18, -30]].forEach(([wx, wy]) => { g.beginPath(); g.roundRect(wx, wy, 13, 16, 2); g.fill(); g.stroke(); });
    g.fillStyle = '#8C5A34'; g.beginPath(); g.roundRect(-10, -22, 20, 30, [8, 8, 0, 0]); g.fill(); g.stroke();
    g.lineWidth = 3; g.fillStyle = C.c; g.beginPath(); g.moveTo(-58, -42); g.lineTo(-38, -76); g.lineTo(32, -76); g.lineTo(52, -42); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = C.d; g.fillRect(-56, -47, 106, 6);
    g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.roundRect(-40, -82, 74, 9, 5); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(-3, -60, 10, 0, 7); g.fill(); g.stroke(); // 시계
    g.lineWidth = 2; g.beginPath(); g.moveTo(-3, -60); g.lineTo(-3, -66); g.moveTo(-3, -60); g.lineTo(2, -58); g.stroke();
    g.fillStyle = C.c; g.strokeStyle = '#fff'; g.lineWidth = 4; g.font = '22px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeText(C.mark, -58, -6); g.fillText(C.mark, -58, -6); // 색 구별용 모양
    g.restore();
  }
  function switchMark(i) {
    const s = SWITCHES[i], [x, y] = NODES[s.node], p = at(PATHS[s.outs[sw[i]]], 70);
    const near = trains.some((tr) => !tr.done && EDGES[tr.route[tr.route.length - 1]].to === s.node && PATHS[tr.route[tr.route.length - 1]].len - (tr.s - baseOf(tr)) < 180);
    const pulse = near ? 1 + 0.1 * Math.sin(performance.now() / 90) : 1;
    local(x, y);
    g.fillStyle = near ? 'rgba(255,236,140,.6)' : 'rgba(255,248,210,.45)'; g.strokeStyle = '#F6D24A'; g.lineWidth = 5;
    g.beginPath(); g.arc(0, 0, 30 * pulse, 0, 7); g.fill(); g.stroke();
    // 고른 방향 화살표 (흰 테두리 + 초록)
    const [px, py] = tx(p.x, p.y), [X, Y] = tx(x, y); g.rotate(Math.atan2(py - Y, px - X));
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#fff'; g.lineWidth = 11; g.beginPath(); g.moveTo(-15, 0); g.lineTo(12, 0); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(25, 0); g.lineTo(7, -15); g.lineTo(7, 15); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#3E9B4F'; g.lineWidth = 6; g.beginPath(); g.moveTo(-14, 0); g.lineTo(12, 0); g.stroke();
    g.fillStyle = '#3E9B4F'; g.beginPath(); g.moveTo(21, 0); g.lineTo(9, -10); g.lineTo(9, 10); g.closePath(); g.fill();
    g.restore();
  }
  function car(p, C, loco, alpha) { // 옆에서 본 기관차 / 객차
    local(p.x, p.y, p.a); g.globalAlpha = alpha;
    if (Math.cos(ta(p.a)) < -0.01) g.scale(1, -1); // 뒤집혀 보이지 않게
    g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.ellipse(0, 13, 30, 6, 0, 0, 7); g.fill();
    g.strokeStyle = '#2E1E12'; g.lineWidth = 2.5;
    if (loco) {
      g.fillStyle = C.c; g.beginPath(); g.roundRect(-28, -10, 42, 20, 4); g.fill(); g.stroke(); // 몸통
      g.fillStyle = C.d; g.beginPath(); g.roundRect(-30, -26, 20, 36, [5, 5, 2, 2]); g.fill(); g.stroke(); // 운전실
      g.fillStyle = '#FFF2D2'; g.beginPath(); g.roundRect(-27, -22, 14, 12, 2); g.fill();
      g.fillStyle = '#B9814F'; g.beginPath(); g.arc(-20, -15, 5, 0, 7); g.fill(); // 기관사 곰
      g.beginPath(); g.arc(-24, -19, 2, 0, 7); g.arc(-16, -19, 2, 0, 7); g.fill();
      g.fillStyle = C.l; g.beginPath(); g.roundRect(8, -8, 20, 16, [2, 8, 8, 2]); g.fill(); g.stroke(); // 보일러 앞
      g.fillStyle = '#2E1E12'; g.beginPath(); g.roundRect(0, -24, 9, 15, 2); g.fill(); // 굴뚝
      g.fillStyle = '#FFE08A'; g.beginPath(); g.arc(28, -1, 3.5, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#3A2618'; [-20, -4, 14].forEach((wx) => { g.beginPath(); g.arc(wx, 10, 6, 0, 7); g.fill(); });
    } else {
      g.fillStyle = C.c; g.beginPath(); g.roundRect(-24, -16, 48, 26, 4); g.fill(); g.stroke();
      g.fillStyle = C.d; g.fillRect(-23, 4, 46, 5);
      g.fillStyle = '#FFF2D2'; [-18, -4, 10].forEach((wx) => { g.beginPath(); g.roundRect(wx, -11, 9, 9, 2); g.fill(); });
      g.fillStyle = '#3A2618'; [-14, 14].forEach((wx) => { g.beginPath(); g.arc(wx, 10, 5.5, 0, 7); g.fill(); });
    }
    g.globalAlpha = 1; g.restore();
  }
  function draw() {
    const W = cv.width / dpr, H = cv.height / dpr; if (!W) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    DECO.forEach(flower);
    PATHS.forEach((P) => { stroke(P.p, 40, '#CDB98C'); }); // 흙 길
    PATHS.forEach((P) => { stroke(P.p, 32, '#E2D0A6'); });
    const live = new Set(EDGES.map((_, i) => i)); SWITCHES.forEach((s, i) => live.delete(s.outs[1 - sw[i]]));
    PATHS.forEach((P, i) => { if (!live.has(i)) rails(P, 0.4); }); // 안 고른 갈래는 흐리게
    PATHS.forEach((P, i) => { if (live.has(i)) rails(P, 1); });
    STARTS.forEach((_, k) => startShed(k, false));
    Object.keys(STATION).forEach(endStation);
    SWITCHES.forEach((_, i) => switchMark(i));
    for (const tr of trains) {
      const a = tr.done ? Math.max(0, tr.fade) : 1, C = COLORS[tr.c];
      if (tr.s - CAR_GAP > 0) car(onRoute(tr.route, tr.s - CAR_GAP), C, false, a);
      car(onRoute(tr.route, tr.s), C, true, a);
    }
    for (const s of smoke) {
      const [x, y] = tx(s.x, s.y), k = 1 - s.life;
      g.fillStyle = `rgba(255,255,255,${0.6 * s.life})`; g.beginPath(); g.arc(x, y - (28 + 26 * k) * sc, (6 + 9 * k) * sc, 0, 7); g.fill();
    }
    STARTS.forEach((_, k) => startShed(k, true));
    const now = performance.now();
    for (let i = pops.length - 1; i >= 0; i--) {
      const q = pops[i], k = (now - q.t) / 700; if (k >= 1) { pops.splice(i, 1); continue; }
      const [x, y] = tx(q.x, q.y);
      if (q.ring) { g.strokeStyle = `rgba(246,210,74,${1 - k})`; g.lineWidth = 5 * sc; g.beginPath(); g.arc(x, y, (30 + 26 * k) * sc, 0, 7); g.stroke(); continue; }
      g.globalAlpha = 1 - k; g.font = `${40 * sc}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 6 * sc; g.strokeStyle = '#fff'; g.strokeText(q.txt, x, y - (20 + 40 * k) * sc);
      g.fillStyle = q.good ? '#2E7D32' : '#D2483A'; g.fillText(q.txt, x, y - (20 + 40 * k) * sc); g.globalAlpha = 1;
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
  window.__train = { sched, sw, toggle, get ok() { return ok; }, get miss() { return miss; }, get trains() { return trains; }, SWITCHES, EDGES, STARTS, LEN: PATHS.map((p) => p.len) };
  return {
    start(resume = 0) { lastT = resume; while (next < sched.length && sched[next].t < resume - 10000) next++; running = true; },
    snapshot: () => ({ score: ok, cleared: false }),
    stop() { running = false; },
    destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); },
  };
}
