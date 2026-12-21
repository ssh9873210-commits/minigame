// 🚂 기차 선로 바꾸기: 갈림길을 눌러 방향을 바꿔서 색깔 기차를 같은 색 도착역으로 보내기
// - 선로 3줄이 화면 밖에서 이어져 들어오고, 기차가 화면 밖에서 나타남 → 갈림길 5개 → 도착역 4곳(빨강·파랑·노랑·초록)
// - 어느 출발역에서든 모든 도착역으로 갈 수 있음 (가운데에서 선로가 X자로 엇갈림)
// - 기차는 갈림길에 닿는 순간의 화살표 방향으로 감. 갈수록 자주 출발하고 빨라짐 (모든 기차가 같은 속도)
// - 기차 순서·출발역·색은 시드로 정해져 모든 학생이 같은 기차를 받음. 제 역에 보낸 기차 수로 순위
// - 화면은 선생님이 준 참고 그림(풀밭·나무·울타리·자갈 선로·신호등·레버·차양 달린 역) 느낌으로 캔버스에 그림. 세로 화면은 위→아래로 돌려 그림
// - 갈림길: 고른 선로를 따라 휘어지는 굵은 초록 화살표 + 막힌 선로엔 빨강·흰 차단 막대 + 옆 레버가 기울어짐
// - 출발 쪽(왼쪽/위쪽)은 화면 끝에 붙여서, 기차가 늘 화면 밖에서 들어오게 함 (남는 공간은 도착역 쪽으로)
import { rng, randInt } from '../rng.js';

export const COLORS = [
  { c: '#D9483B', d: '#A12E25', l: '#F07A6C', name: '빨강', mark: '★' },
  { c: '#3F73C8', d: '#284F90', l: '#76A0E2', name: '파랑', mark: '■' },
  { c: '#F0B92E', d: '#B78510', l: '#FAD66E', name: '노랑', mark: '●' },
  { c: '#4FA046', d: '#33702D', l: '#80C477', name: '초록', mark: '▲' },
];
const LW = 1000, LH = 620; // 가로 화면 기준 논리 좌표

const NODES = {
  A: [-90, 120], B: [-90, 310], C: [-90, 500], // 출발점 (화면 밖)
  SB: [250, 310], H1: [480, 215], H2: [480, 405], F1: [760, 165], F2: [760, 455], // 갈림길
  TR: [875, 105], TB: [875, 245], TY: [875, 380], TG: [875, 520], // 도착역 (건물은 선로 끝 오른쪽)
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
  E('F1', 'TR', [[790, 165], [830, 105]]),
  E('F1', 'TB', [[790, 165], [830, 245]]),
  E('F2', 'TY', [[790, 455], [830, 380]]),
  E('F2', 'TG', [[790, 455], [830, 520]]),
];
const ei = (f, t) => EDGES.findIndex((e) => e.from === f && e.to === t);
const SWITCHES = [['SB', 'H1', 'H2'], ['H1', 'F1', 'F2'], ['H2', 'F1', 'F2'], ['F1', 'TR', 'TB'], ['F2', 'TY', 'TG']].map(([n, a, b]) => ({ node: n, outs: [ei(n, a), ei(n, b)] }));
const STARTS = [{ node: 'A' }, { node: 'B' }, { node: 'C' }];
const STATION = { TR: 0, TB: 1, TY: 2, TG: 3 };
const CAR_GAP = 66; // 기관차 중심 ~ 객차 중심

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
// 화면 밖으로 길게 이어지는 선로 (그림만)
const LEADS = STARTS.map(({ node }) => smooth([[-900, NODES[node][1]], NODES[node]]));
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

// 선로까지 거리 (직선 구간은 점이 양 끝뿐이라 선분 거리로 잼)
const ALL = [...LEADS, ...PATHS];
function distTo(P, x, y) {
  let m = 1e9;
  for (let i = 1; i < P.p.length; i++) {
    const [ax, ay] = P.p[i - 1], [bx, by] = P.p[i], dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    m = Math.min(m, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return m;
}
const trackDist = (x, y) => Math.min(...ALL.map((P) => distTo(P, x, y)));
const inStation = (x, y) => x > 820 && x < 1030 && [105, 245, 380, 520].some((sy) => y > sy - 112 && y < sy + 62);
// 갈림길 옆 레버·신호등 자리 (선로와 안 겹치는 곳을 차례로 찾음)
const LEVERS = [], SIGNALS = [];
for (const s of SWITCHES) {
  const [x, y] = NODES[s.node];
  const L = [[-30, -46], [-30, 46], [-55, -40], [-55, 40], [0, -52], [0, 52], [20, -58], [20, 58], [-70, 0]].map(([dx, dy]) => [x + dx, y + dy]).find(([a, b]) => trackDist(a, b) > 27 && !inStation(a, b));
  LEVERS.push(L ? { x: L[0], y: L[1] } : null);
  const S = [[60, -62], [60, 62], [90, -50], [90, 50], [-90, -50], [-90, 50], [30, -78], [30, 78]].map(([dx, dy]) => [x + dx, y + dy]).find(([a, b]) => trackDist(a, b) > 26 && !inStation(a, b) && (!L || Math.hypot(a - L[0], b - L[1]) > 40));
  if (S) SIGNALS.push({ t: 'signal', x: S[0], y: S[1], s: 1, big: true });
}
// 풀밭 장식: 나무·울타리·덤불·꽃·클로버·풀 (시드 고정)
const DECO = (() => {
  const r = rng(4242), out = [...SIGNALS];
  const blockers = () => out.filter((o) => o.big).concat(LEVERS.filter(Boolean));
  const put = (t, x, y, clr, extra = {}) => {
    if (trackDist(x, y) <= clr || inStation(x, y) || blockers().some((o) => Math.hypot(o.x - x, o.y - y) < (extra.big ? 62 : 26))) return false;
    out.push({ t, x, y, s: 1, ...extra }); return true;
  };
  [[40, 40], [122, 20], [36, 598], [560, 606], [690, 16], [1070, 30], [1080, 600], [1200, 310]].forEach(([x, y]) => put('tree', x, y, 48, { big: true }));
  [[40, 218, 80], [40, 408, 80], [175, 588, 70]].forEach(([x, y, w]) => put('fence', x, y, 26, { w, big: true }));
  let n = 0; for (let k = 0; k < 500 && n < 10; k++) if (put('bush', 20 + r() * 1380, 15 + r() * 590, 44, { s: 0.85 + r() * 0.35, big: true })) n++;
  n = 0; for (let k = 0; k < 900 && n < 36; k++) if (put('flower', 15 + r() * 1390, 12 + r() * 596, 30, { c: ['#F6C85F', '#F29BB0', '#FFFFFF', '#B79CE8'][randInt(r, 4)], s: 0.8 + r() * 0.4 })) n++;
  n = 0; for (let k = 0; k < 600 && n < 18; k++) if (put('clover', 15 + r() * 1390, 12 + r() * 596, 28, { s: 0.8 + r() * 0.4 })) n++;
  n = 0; for (let k = 0; k < 1500 && n < 120; k++) if (put('tuft', 10 + r() * 1400, 10 + r() * 600, 26, { s: 0.8 + r() * 0.5 })) n++;
  return out;
})();

export default function create(stage, ctx) {
  const limitMs = ctx.def.limitMs, sched = makeSchedule(ctx.seed, limitMs);
  stage.classList.add('g-train');
  // 캔버스 2장: 아래(.tr-bg)는 안 움직이는 풀밭·선로·역 → 갈림길을 바꿀 때만 다시 그림. 위는 기차·연기·갈림길 표시만 매 프레임 그림
  stage.innerHTML = '<canvas class="tr-cv tr-bg"></canvas><canvas class="tr-cv"></canvas>';
  const [bgc, cv] = stage.querySelectorAll('canvas'), main = cv.getContext('2d'), bgx = bgc.getContext('2d', { alpha: false });
  const grain = new Image(); grain.onload = () => { bgDirty = true; }; grain.src = 'img/grain.png';
  const grainOk = () => !!(grain.complete && grain.naturalWidth);
  let g = main, bgDirty = true; const sprites = new Map(); // 기차 그림은 미리 그려 둔 이미지를 돌려서 붙이기만 함
  const sw = SWITCHES.map(() => 0), trains = [], pops = [], smoke = [];
  let next = 0, ok = 0, miss = 0, lastT = 0, raf = 0, gone = false, running = false;
  let land = true, sc = 1, ox = 0, oy = 0, dpr = 1;
  const progress = () => ctx.setProgress(`✅ ${ok}  ❌ ${miss}`);

  function resize() {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    dpr = Math.min(1.5, window.devicePixelRatio || 1); // 태블릿 고해상도에서도 1.5배까지만 (그리는 양 절반 가까이 줄어듦)
    for (const c of [cv, bgc]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px'; }
    land = W >= H * 0.85;
    const lw = land ? LW : LH, lh = land ? LH : LW;
    bgDirty = true; sprites.clear();
    sc = Math.min(W / lw, H / lh); ox = (W - lw * sc) / 2; oy = (H - lh * sc) / 2;
    if (land) ox = 0; else oy = 0; // 출발 쪽은 화면 끝에 붙임 → 기차가 늘 화면 밖에서 나옴
  }
  const ro = new ResizeObserver(() => { resize(); draw(); }); ro.observe(stage);
  const tx = (x, y) => (land ? [ox + x * sc, oy + y * sc] : [ox + y * sc, oy + x * sc]);
  const ta = (a) => (land ? a : Math.PI / 2 - a);
  // 논리 좌표 (x,y) 로 옮겨서 그리기 시작 (세로 화면은 축이 바뀜). 건물은 회전 없이 늘 똑바로 섬
  function local(x, y, a) { const [X, Y] = tx(x, y); g.save(); g.translate(X, Y); g.scale(sc, sc); if (a !== undefined) g.rotate(ta(a)); }

  function toggle(i) {
    if (!running) return;
    sw[i] ^= 1; bgDirty = true; ctx.sfx.tap();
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
      if (tr.puff <= 0) { tr.puff = 0.22; const p = onRoute(tr.route, tr.s); smoke.push({ x: p.x + Math.cos(p.a) * 16, y: p.y + Math.sin(p.a) * 16, life: 1 }); }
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
  // 자갈 깔린 선로 바닥 (테두리 + 자갈 점)
  function ballast(P) {
    stroke(P.p, 46, '#BDAF95'); stroke(P.p, 41, '#D9CFBB');
    P.dots ||= (() => { const r = rng(Math.round(P.len)), d = []; for (let k = 0; k < P.len; k += 2.6) { const q = at(P, k), o = (r() - 0.5) * 38; d.push([q.x - Math.sin(q.a) * o, q.y + Math.cos(q.a) * o, r() < 0.55 ? 0 : 1]); } return d; })();
    for (const col of [0, 1]) {
      g.fillStyle = col ? '#F1ECE1' : '#A99B82'; g.beginPath();
      for (const [x, y, c] of P.dots) if (c === col) { const [X, Y] = tx(x, y); g.moveTo(X + 1.3 * sc, Y); g.arc(X, Y, 1.3 * sc, 0, 7); }
      g.fill();
    }
  }
  function rails(P, alpha) {
    g.globalAlpha = alpha;
    stroke(P.p, 28, '#5E3F26', [5.5, 7]); // 나무 침목 (테두리)
    stroke(P.p, 24, '#8A5F3C', [4, 8.5]);
    P.rl ||= [offset(P, -8), offset(P, 8)]; // 레일 두 줄 좌표는 한 번만 계산
    for (const L of P.rl) { stroke(L, 5, '#55524E'); stroke(L, 2, '#D2CFC8'); } // 쇠 레일
    g.globalAlpha = 1;
  }
  // 풀밭 장식
  function deco(d) {
    local(d.x, d.y); g.scale(d.s, d.s);
    const ink = '#4E6E2E';
    if (d.t === 'tuft') {
      g.strokeStyle = '#78AE46'; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath();
      g.moveTo(-4, 0); g.lineTo(-6, -6); g.moveTo(0, 0); g.lineTo(0, -8); g.moveTo(4, 0); g.lineTo(6, -6); g.stroke();
    } else if (d.t === 'clover') {
      g.fillStyle = '#5E9E3A'; [[-3, -2], [3, -2], [0, 3]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); });
    } else if (d.t === 'flower') {
      g.fillStyle = d.c; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(Math.cos(k * 1.256) * 3.6, Math.sin(k * 1.256) * 3.6, 3, 0, 7); g.fill(); }
      g.fillStyle = '#F2A93B'; g.beginPath(); g.arc(0, 0, 2.2, 0, 7); g.fill();
    } else if (d.t === 'bush') {
      g.fillStyle = 'rgba(60,90,30,.18)'; g.beginPath(); g.ellipse(2, 8, 22, 6, 0, 0, 7); g.fill();
      g.fillStyle = '#6CAE44'; g.strokeStyle = ink; g.lineWidth = 1.5;
      g.beginPath(); [[-11, 1, 10], [0, -5, 13], [12, 1, 10]].forEach(([x, y, r]) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }); g.fill(); g.stroke();
      g.fillStyle = '#6CAE44'; g.fillRect(-14, -2, 28, 8);
      g.fillStyle = '#8CC862'; g.beginPath(); g.arc(-3, -9, 5, 0, 7); g.arc(9, -3, 3.5, 0, 7); g.fill();
    } else if (d.t === 'tree') {
      g.fillStyle = 'rgba(60,90,30,.2)'; g.beginPath(); g.ellipse(4, 30, 30, 8, 0, 0, 7); g.fill();
      g.fillStyle = '#8A5A34'; g.strokeStyle = '#5A3A22'; g.lineWidth = 2; g.beginPath(); g.roundRect(-5, 0, 10, 30, 2); g.fill(); g.stroke();
      g.fillStyle = '#5E9E3A'; g.strokeStyle = ink; g.lineWidth = 2;
      g.beginPath(); [[-16, -6, 15], [0, -18, 18], [16, -6, 15], [0, 2, 14]].forEach(([x, y, r]) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }); g.fill(); g.stroke();
      g.beginPath(); [[-16, -6, 13.5], [0, -18, 16.5], [16, -6, 13.5], [0, 2, 12.5]].forEach(([x, y, r]) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }); g.fill();
      g.fillStyle = '#7DBB52'; g.beginPath(); g.arc(-5, -22, 8, 0, 7); g.arc(-17, -9, 6, 0, 7); g.fill();
    } else if (d.t === 'fence') {
      g.fillStyle = '#C98E56'; g.strokeStyle = '#6E4A2A'; g.lineWidth = 1.6;
      g.beginPath(); g.roundRect(-d.w / 2, -12, d.w, 4, 1); g.roundRect(-d.w / 2, -3, d.w, 4, 1); g.fill(); g.stroke();
      for (let px = -d.w / 2 + 2; px <= d.w / 2 - 2; px += 13) { g.beginPath(); g.moveTo(px - 3, 6); g.lineTo(px - 3, -15); g.lineTo(px, -19); g.lineTo(px + 3, -15); g.lineTo(px + 3, 6); g.closePath(); g.fill(); g.stroke(); }
    } else if (d.t === 'signal') {
      g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.ellipse(2, 4, 9, 3, 0, 0, 7); g.fill();
      g.fillStyle = '#6E6A66'; g.strokeStyle = '#2E2A28'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(-6, 0, 12, 4, 1); g.fill(); g.stroke();
      g.fillStyle = '#4A4643'; g.fillRect(-1.5, -26, 3, 27);
      g.fillStyle = '#2E2A28'; g.beginPath(); g.roundRect(-6, -42, 12, 20, 4); g.fill();
      g.fillStyle = '#E8473A'; g.beginPath(); g.arc(0, -36, 3.2, 0, 7); g.fill();
      g.fillStyle = '#3F6B45'; g.beginPath(); g.arc(0, -28, 3.2, 0, 7); g.fill();
    }
    g.restore();
  }
  // 갈림길 옆 레버 (갈림길 방향에 따라 왼쪽/오른쪽으로 기울어짐)
  function lever(i) {
    const L = LEVERS[i]; if (!L) return;
    local(L.x, L.y);
    g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.ellipse(2, 5, 16, 4, 0, 0, 7); g.fill();
    g.fillStyle = '#9A958E'; g.strokeStyle = '#3A3633'; g.lineWidth = 1.6; g.beginPath(); g.roundRect(-14, -2, 28, 7, 2); g.fill(); g.stroke();
    g.fillStyle = '#6E6A66'; g.beginPath(); g.roundRect(-6, -8, 12, 8, 2); g.fill(); g.stroke();
    const a = (sw[i] ? 1 : -1) * 0.5;
    g.save(); g.translate(0, -6); g.rotate(a);
    g.strokeStyle = '#3A3633'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -18); g.stroke();
    g.fillStyle = '#E04A3A'; g.beginPath(); g.arc(0, -19, 4, 0, 7); g.fill(); g.stroke();
    g.restore(); g.restore();
  }
  // 갈림길 표시: 고른 선로를 따라 굵은 초록 화살표 + 안 고른 선로에는 빨강·흰 막대(통행 금지)
  function switchArrow(i) {
    const s = SWITCHES[i], P = PATHS[s.outs[sw[i]]], Q = PATHS[s.outs[1 - sw[i]]], ink = '#2A1C10';
    // 막힌 쪽: 선로를 가로지르는 차단 막대
    const b = at(Q, Math.min(52, Q.len * 0.4)); local(b.x, b.y, b.a);
    g.fillStyle = '#fff'; g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.roundRect(-4.5, -19, 9, 38, 3); g.fill(); g.stroke();
    g.fillStyle = '#E2402F'; [-15, -3, 9].forEach((yy) => g.fillRect(-3.3, yy, 6.6, 6));
    g.restore();
    // 열린 쪽: 선로 모양 그대로 휘어지는 화살표
    const Lr = Math.min(62, P.len - 28), pts = []; // 짧고 굵게: 갈림길 바로 앞에서 선로가 휘는 방향만 보여 줌
    for (let d = 4; d <= Lr - 12; d += 3) pts.push(at(P, d));
    const h = at(P, Lr), [hx, hy] = tx(h.x, h.y), pre = at(P, Lr - 6), [px, py] = tx(pre.x, pre.y), a = Math.atan2(hy - py, hx - px);
    const path = () => { g.beginPath(); pts.forEach((q, k) => { const [X, Y] = tx(q.x, q.y); k ? g.lineTo(X, Y) : g.moveTo(X, Y); }); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    const head = (grow) => { g.beginPath(); g.moveTo(hx + Math.cos(a) * (9 + grow) * sc, hy + Math.sin(a) * (9 + grow) * sc);
      for (const sgn of [1, -1]) g.lineTo(hx - Math.cos(a) * (8 + grow * 0.5) * sc - Math.sin(a) * sgn * (13 + grow) * sc, hy - Math.sin(a) * (8 + grow * 0.5) * sc + Math.cos(a) * sgn * (13 + grow) * sc);
      g.closePath(); };
    g.strokeStyle = ink; g.lineWidth = 15 * sc; path(); g.stroke();
    g.fillStyle = ink; head(3.5); g.fill(); g.lineWidth = 3.5 * sc; g.strokeStyle = ink; g.stroke();
    g.strokeStyle = '#3CC05A'; g.lineWidth = 9 * sc; path(); g.stroke();
    g.fillStyle = '#3CC05A'; head(0); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.5 * sc; g.beginPath(); pts.slice(0, -2).forEach((q, k) => { const o = 2.5; const [X, Y] = tx(q.x - Math.sin(q.a) * o, q.y + Math.cos(q.a) * o - 0); k ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke();
    // 갈림길 버튼
    const [nx, ny] = tx(...NODES[s.node]);
    g.fillStyle = '#FFD23F'; g.strokeStyle = ink; g.lineWidth = 3 * sc; g.beginPath(); g.arc(nx, ny, 14 * sc, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(nx - 4 * sc, ny - 4 * sc, 4.5 * sc, 0, 7); g.fill();
  }
  // 기차가 다가오는 갈림길은 노란 테두리가 반짝임 (매 프레임, 가벼운 원 하나)
  function switchGlow(i) {
    const s = SWITCHES[i];
    const near = trains.some((tr) => !tr.done && EDGES[tr.route[tr.route.length - 1]].to === s.node && PATHS[tr.route[tr.route.length - 1]].len - (tr.s - baseOf(tr)) < 180);
    if (!near) return;
    const [x, y] = tx(...NODES[s.node]), k = 0.5 + 0.5 * Math.sin(performance.now() / 110);
    g.strokeStyle = `rgba(255,210,63,${0.55 + 0.45 * k})`; g.lineWidth = 5 * sc; g.beginPath(); g.arc(x, y, (24 + 6 * k) * sc, 0, 7); g.stroke();
  }
  // 도착역: 돌 받침 + 크림색 역 건물 + 색 기와지붕 + 박공 속 색 표지 + 깃발 + 옆 차양 + 역장 곰 + 시계 기둥
  function endStation(node) {
    const C = COLORS[STATION[node]], [x, y] = NODES[node], ink = '#3A2618';
    if (land) { local(x, y); g.fillStyle = '#C0392B'; g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.roundRect(-2, -10, 8, 20, 2); g.fill(); g.stroke(); g.translate(52, 0); }
    else { local(x + 82, y); g.scale(0.8, 0.8); }
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = 'rgba(60,90,30,.2)'; g.beginPath(); g.ellipse(10, 30, 68, 8, 0, 0, 7); g.fill();
    // 옆 차양 (오른쪽)
    g.fillStyle = '#8A5A34'; [44, 66].forEach((px) => g.fillRect(px - 2, -30, 4, 36));
    g.fillStyle = '#C98E56'; g.strokeStyle = '#6E4A2A'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(40, -6, 30, 4, 1); g.fill(); g.stroke();
    for (let px = 44; px <= 68; px += 6) g.fillRect(px - 1, -6, 2, 10);
    g.fillStyle = C.c; g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(36, -40); g.lineTo(72, -34); g.lineTo(72, -27); g.lineTo(36, -31); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = C.d; g.lineWidth = 1.2; g.beginPath(); for (let px = 44; px < 72; px += 7) { g.moveTo(px, -38.5 + (px - 36) / 6); g.lineTo(px, -30 + (px - 36) / 9); } g.stroke();
    // 돌 받침
    g.fillStyle = '#A8A29A'; g.strokeStyle = '#5E5850'; g.lineWidth = 2; g.beginPath(); g.roundRect(-50, 6, 100, 22, 3); g.fill(); g.stroke();
    g.fillStyle = '#CBC6BD'; g.fillRect(-48, 7, 96, 6);
    g.strokeStyle = 'rgba(80,70,60,.4)'; g.lineWidth = 1; g.beginPath(); for (let k = -36; k < 50; k += 16) { g.moveTo(k, 13); g.lineTo(k, 27); } g.moveTo(-49, 20); g.lineTo(49, 20); g.stroke();
    // 벽 + 모서리 벽돌
    g.fillStyle = '#F8EEDA'; g.strokeStyle = ink; g.lineWidth = 2.8; g.beginPath(); g.roundRect(-42, -46, 84, 54, 2); g.fill(); g.stroke();
    g.fillStyle = '#E2C29E'; for (let k = 0; k < 5; k++) { const yy = -42 + k * 10; g.fillRect(-41, yy, k % 2 ? 6 : 9, 5); g.fillRect(k % 2 ? 35 : 32, yy, k % 2 ? 6 : 9, 5); }
    // 창문
    for (const wx of [-31, 17]) {
      g.fillStyle = '#7FA6C9'; g.strokeStyle = '#FFF7E6'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(wx, -12); g.lineTo(wx, -28); g.arc(wx + 7, -28, 7, Math.PI, 0); g.lineTo(wx + 14, -12); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = ink; g.lineWidth = 1.3; g.beginPath(); g.moveTo(wx - 1.5, -12); g.lineTo(wx - 1.5, -28); g.arc(wx + 7, -28, 8.5, Math.PI, 0); g.lineTo(wx + 15.5, -12); g.closePath(); g.stroke();
      g.strokeStyle = '#FFF7E6'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(wx + 7, -35); g.lineTo(wx + 7, -12); g.moveTo(wx, -22); g.lineTo(wx + 14, -22); g.stroke();
      g.fillStyle = '#C98E56'; g.fillRect(wx - 3, -12, 20, 3);
    }
    // 문
    g.fillStyle = '#8A5230'; g.strokeStyle = ink; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(-9, 8); g.lineTo(-9, -16); g.arc(0, -16, 9, Math.PI, 0); g.lineTo(9, 8); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#5E361C'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, -24); g.lineTo(0, 8); g.stroke();
    g.fillStyle = '#F6C85F'; g.beginPath(); g.arc(4, -4, 1.6, 0, 7); g.fill();
    // 역장 곰 (모자는 역 색)
    g.fillStyle = '#9C6B42'; g.strokeStyle = ink; g.lineWidth = 1.5; g.beginPath(); g.ellipse(-19, 2, 6.5, 7.5, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#E9CFA6'; g.beginPath(); g.ellipse(-19, 3, 3.6, 4.5, 0, 0, 7); g.fill();
    bearFace(-19, -9, 5.6);
    g.fillStyle = C.d; g.beginPath(); g.roundRect(-24.5, -17.5, 11, 4.5, 2); g.fill(); g.fillRect(-23, -16, 11, 2);
    g.strokeStyle = '#9C6B42'; g.lineWidth = 3; g.beginPath(); g.moveTo(-13, 0); g.lineTo(-9.5, -7); g.stroke(); // 손 흔들기
    // 지붕
    g.fillStyle = C.c; g.strokeStyle = ink; g.lineWidth = 2.8;
    g.beginPath(); g.moveTo(-54, -42); g.lineTo(-38, -72); g.lineTo(38, -72); g.lineTo(54, -42); g.closePath(); g.fill(); g.stroke();
    g.save(); g.clip(); g.strokeStyle = C.d; g.lineWidth = 1.3; g.globalAlpha = 0.7; g.beginPath();
    for (let ry = -64; ry < -42; ry += 7) { g.moveTo(-60, ry); g.lineTo(60, ry); }
    for (let ry = -71; ry < -42; ry += 7) for (let rx = -60 + ((ry + 71) % 14 ? 5 : 0); rx < 60; rx += 10) { g.moveTo(rx, ry); g.lineTo(rx, ry + 7); }
    g.stroke(); g.globalAlpha = 1; g.fillStyle = C.l; g.globalAlpha = 0.35; g.fillRect(-60, -72, 120, 6); g.restore();
    g.fillStyle = C.d; g.strokeStyle = ink; g.lineWidth = 2.4; g.beginPath(); g.roundRect(-56, -45, 112, 6, 2); g.fill(); g.stroke();
    // 굴뚝
    g.fillStyle = '#A65E3E'; g.lineWidth = 2.2; g.beginPath(); g.roundRect(24, -86, 10, 16, 1.5); g.fill(); g.stroke();
    g.fillStyle = '#7E4029'; g.fillRect(22.5, -88, 13, 4);
    // 박공 + 색 표지 + 깃발
    g.fillStyle = '#F8EEDA'; g.strokeStyle = ink; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-21, -52); g.lineTo(0, -84); g.lineTo(21, -52); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = C.d; g.lineWidth = 4; g.beginPath(); g.moveTo(-25, -50); g.lineTo(0, -88); g.lineTo(25, -50); g.stroke();
    g.strokeStyle = ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-27.5, -48.5); g.lineTo(0, -90.5); g.lineTo(27.5, -48.5); g.stroke();
    g.fillStyle = '#fff'; g.strokeStyle = C.c; g.lineWidth = 3; g.beginPath(); g.arc(0, -63, 9.5, 0, 7); g.fill(); g.stroke();
    g.fillStyle = C.c; g.font = '13px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(C.mark, 0, -62);
    g.strokeStyle = '#4A4643'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, -89); g.lineTo(0, -104); g.stroke();
    g.fillStyle = C.c; g.strokeStyle = ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -104); g.lineTo(13, -100); g.lineTo(0, -95); g.closePath(); g.fill(); g.stroke();
    // 벽에 달린 시계 (왼쪽)
    g.strokeStyle = '#4A4643'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-42, -32); g.lineTo(-47, -32); g.stroke();
    g.fillStyle = '#fff'; g.strokeStyle = ink; g.lineWidth = 2.2; g.beginPath(); g.arc(-51, -32, 7, 0, 7); g.fill(); g.stroke();
    g.lineWidth = 1.5; g.beginPath(); g.moveTo(-51, -32); g.lineTo(-51, -36.5); g.moveTo(-51, -32); g.lineTo(-47.8, -30.5); g.stroke();
    g.restore();
  }
  function wheel(wx, wy, r, spin) {
    g.fillStyle = '#2E1E12'; g.beginPath(); g.arc(wx, wy, r, 0, 7); g.fill();
    g.fillStyle = '#C0392B'; g.beginPath(); g.arc(wx, wy, r - 2, 0, 7); g.fill();
    g.strokeStyle = '#2E1E12'; g.lineWidth = 1.2; g.beginPath();
    for (let k = 0; k < 3; k++) { const a = spin + (k * Math.PI) / 3; g.moveTo(wx - Math.cos(a) * (r - 2), wy - Math.sin(a) * (r - 2)); g.lineTo(wx + Math.cos(a) * (r - 2), wy + Math.sin(a) * (r - 2)); }
    g.stroke();
    g.fillStyle = '#F6C85F'; g.beginPath(); g.arc(wx, wy, 1.8, 0, 7); g.fill();
  }
  function bearFace(bx, by, r) {
    g.fillStyle = '#B9814F'; g.strokeStyle = '#3A2618'; g.lineWidth = 1.2;
    g.beginPath(); g.arc(bx - r * 0.75, by - r * 0.75, r * 0.42, 0, 7); g.arc(bx + r * 0.75, by - r * 0.75, r * 0.42, 0, 7); g.fill();
    g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#F1D2A6'; g.beginPath(); g.ellipse(bx + r * 0.25, by + r * 0.3, r * 0.48, r * 0.36, 0, 0, 7); g.fill();
    g.fillStyle = '#2E1E12'; g.beginPath(); g.arc(bx - r * 0.2, by - r * 0.18, r * 0.14, 0, 7); g.arc(bx + r * 0.55, by - r * 0.18, r * 0.14, 0, 7); g.arc(bx + r * 0.32, by + r * 0.2, r * 0.16, 0, 7); g.fill();
  }
  const SPR_W = 88, SPR_H = 64, SPR_X = 44, SPR_Y = 40, FRAMES = 8; // 기차 그림 이미지 범위(논리 단위)·바퀴 프레임 수
  function sprite(c, loco, f) {
    const key = c * 100 + (loco ? 10 : 0) + f; let im = sprites.get(key);
    if (!im) {
      const k = sc * dpr; im = document.createElement('canvas');
      im.width = Math.ceil(SPR_W * k); im.height = Math.ceil(SPR_H * k);
      const sx = im.getContext('2d'); sx.setTransform(k, 0, 0, k, SPR_X * k, SPR_Y * k);
      const keep = g; g = sx; carBody(COLORS[c], loco, (f * Math.PI * 2) / FRAMES); g = keep;
      sprites.set(key, im);
    }
    return im;
  }
  function car(p, c, loco, alpha, s) {
    const f = Math.floor(s / 7 / (Math.PI * 2 / FRAMES)) % FRAMES, im = sprite(c, loco, f), [X, Y] = tx(p.x, p.y);
    g.save(); g.translate(X, Y); g.rotate(ta(p.a));
    if (Math.cos(ta(p.a)) < -0.01) g.scale(1, -1); // 뒤집혀 보이지 않게
    g.globalAlpha = alpha; g.drawImage(im, -SPR_X * sc, -SPR_Y * sc, SPR_W * sc, SPR_H * sc);
    g.restore();
  }
  function carBody(C, loco, spin) {
    const ink = '#2E1E12';
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(0, 15, loco ? 36 : 30, 5, 0, 0, 7); g.fill();
    if (loco) {
      // 바닥 틀 + 앞 배장기
      g.fillStyle = '#3A2E28'; g.beginPath(); g.roundRect(-34, 3, 64, 6, 2); g.fill();
      g.fillStyle = '#C0392B'; g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(29, 3); g.lineTo(38, 14); g.lineTo(28, 14); g.closePath(); g.fill(); g.stroke();
      // 보일러 (원통 느낌 그라데이션) + 띠
      const bo = g.createLinearGradient(0, -14, 0, 5); bo.addColorStop(0, C.l); bo.addColorStop(0.45, C.c); bo.addColorStop(1, C.d);
      g.fillStyle = bo; g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.roundRect(-10, -13, 36, 17, 4); g.fill(); g.stroke();
      g.fillStyle = '#F6C85F'; [0, 12].forEach((bx) => g.fillRect(bx, -12, 3, 15));
      // 앞 연기통 + 앞등
      g.fillStyle = '#4A4440'; g.beginPath(); g.roundRect(24, -14, 8, 19, [2, 5, 5, 2]); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,230,140,.45)'; g.beginPath(); g.arc(33, -17, 7, 0, 7); g.fill();
      g.fillStyle = '#FFE08A'; g.strokeStyle = ink; g.lineWidth = 1.8; g.beginPath(); g.roundRect(28, -21, 7, 7, 2); g.fill(); g.stroke();
      // 굴뚝 (나팔 모양)
      g.fillStyle = '#3A2E28'; g.lineWidth = 2; g.beginPath(); g.moveTo(12, -13); g.lineTo(13, -22); g.lineTo(9, -29); g.lineTo(23, -29); g.lineTo(19, -22); g.lineTo(20, -13); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = C.c; g.fillRect(10, -29, 12, 3);
      // 증기 돔 (금색)
      g.fillStyle = '#F6C85F'; g.beginPath(); g.moveTo(-3, -13); g.quadraticCurveTo(-3, -21, 3, -21); g.quadraticCurveTo(9, -21, 9, -13); g.closePath(); g.fill(); g.stroke();
      // 운전실 + 지붕 + 창문 속 곰 기관사
      const cb = g.createLinearGradient(0, -28, 0, 8); cb.addColorStop(0, C.c); cb.addColorStop(1, C.d);
      g.fillStyle = cb; g.lineWidth = 2.5; g.beginPath(); g.roundRect(-34, -26, 26, 34, 3); g.fill(); g.stroke();
      g.fillStyle = '#3A2E28'; g.beginPath(); g.roundRect(-38, -32, 34, 7, 3); g.fill(); g.stroke();
      g.fillStyle = '#FFF2D2'; g.lineWidth = 1.8; g.beginPath(); g.roundRect(-30, -22, 18, 15, 3); g.fill(); g.stroke();
      bearFace(-21, -14, 5.2);
      g.fillStyle = '#F6C85F'; g.fillRect(-34, -3, 26, 3); // 금색 띠
      // 바퀴 + 연결봉
      wheel(-22, 9, 7.5, spin); wheel(-5, 9, 7.5, spin); wheel(18, 11, 5, spin * 1.5);
      const rx = Math.cos(spin) * 4, ry = Math.sin(spin) * 4;
      g.strokeStyle = '#D8D4CC'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-22 + rx, 9 + ry); g.lineTo(-5 + rx, 9 + ry); g.stroke();
    } else {
      // 객차: 둥근 지붕(눈) + 몸통 그라데이션 + 불빛 창문 속 곰 승객 + 바퀴 2쌍
      g.strokeStyle = '#4A4440'; g.lineWidth = 3; g.beginPath(); g.moveTo(27, 4); g.lineTo(34, 4); g.stroke(); // 연결기
      const bd = g.createLinearGradient(0, -20, 0, 8); bd.addColorStop(0, C.l); bd.addColorStop(0.35, C.c); bd.addColorStop(1, C.d);
      g.fillStyle = bd; g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.roundRect(-27, -19, 54, 27, 4); g.fill(); g.stroke();
      g.fillStyle = '#9A9590'; g.beginPath(); g.roundRect(-30, -25, 60, 7, [6, 6, 2, 2]); g.fill(); g.stroke();
      g.fillStyle = '#F6C85F'; g.fillRect(-26, 1, 52, 3);
      [-21, -5, 11].forEach((wx, k) => {
        g.fillStyle = '#FFE7A3'; g.strokeStyle = ink; g.lineWidth = 1.6; g.beginPath(); g.roundRect(wx, -15, 11, 11, 2.5); g.fill(); g.stroke();
        if (k !== 1) bearFace(wx + 5.5, -8, 3.4);
      });
      g.fillStyle = '#3A2E28'; g.beginPath(); g.roundRect(-24, 7, 16, 4, 2); g.roundRect(8, 7, 16, 4, 2); g.fill();
      [-19, -12, 12, 19].forEach((wx) => wheel(wx, 11, 4.5, spin * 1.6));
    }
  }
  // 안 바뀌는 그림(풀밭·흙길·들어오는 선로 / 도착역)은 화면 크기가 바뀔 때 한 번만 그려 두고,
  // 갈림길을 누르면 '밑그림 붙이기 → 선로만 다시 → 역 붙이기' 만 함
  let baseC = null, stC = null;
  function layer(opaque, paint) {
    const c = document.createElement('canvas'); c.width = bgc.width; c.height = bgc.height;
    const keep = g; g = c.getContext('2d', { alpha: !opaque }); g.setTransform(dpr, 0, 0, dpr, 0, 0); paint(bgc.width / dpr, bgc.height / dpr); g = keep;
    return c;
  }
  function drawBg() {
    bgDirty = false;
    if (!baseC || baseC.width !== bgc.width || baseC.height !== bgc.height || baseC.grain !== grainOk()) {
      baseC = layer(true, (W, H) => {
        // 풀밭 배경(그라데이션 + 종이 결)도 캔버스에 한 번만 그림 → 화면 겹 수를 줄여 태블릿에서 가볍게
        const bgGrad = g.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, Math.max(W, H) * 0.75);
        bgGrad.addColorStop(0, '#C9E69A'); bgGrad.addColorStop(0.6, '#B8DC84'); bgGrad.addColorStop(1, '#A3CE6E');
        g.fillStyle = bgGrad; g.fillRect(0, 0, W, H);
        if (grainOk()) { g.globalAlpha = 0.22; g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
        ALL.forEach(ballast); // 자갈 바닥
        LEADS.forEach((P) => rails(P, 1));
        [...DECO].sort((a, b) => (land ? a.y - b.y : a.x - b.x)).forEach(deco);
      });
      baseC.grain = grainOk();
      stC = layer(false, () => Object.keys(STATION).forEach(endStation));
    }
    g = bgx; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(baseC, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const live = new Set(EDGES.map((_, i) => i)); SWITCHES.forEach((s, i) => live.delete(s.outs[1 - sw[i]]));
    PATHS.forEach((P, i) => { if (!live.has(i)) rails(P, 0.35); }); // 안 고른 갈래는 흐리게
    PATHS.forEach((P, i) => { if (live.has(i)) rails(P, 1); });
    SWITCHES.forEach((_, i) => { switchArrow(i); lever(i); });
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(stC, 0, 0);
    g = main;
  }
  function draw() {
    const W = cv.width / dpr, H = cv.height / dpr; if (!W) return;
    if (bgDirty) drawBg();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    SWITCHES.forEach((_, i) => switchGlow(i));
    for (const tr of trains) {
      const a = tr.done ? Math.max(0, tr.fade) : 1;
      if (tr.s - CAR_GAP > 0) car(onRoute(tr.route, tr.s - CAR_GAP), tr.c, false, a, tr.s);
      car(onRoute(tr.route, tr.s), tr.c, true, a, tr.s);
    }
    for (const s of smoke) {
      const [x, y] = tx(s.x, s.y), k = 1 - s.life;
      g.fillStyle = `rgba(255,255,255,${0.6 * s.life})`; g.beginPath(); g.arc(x, y - (28 + 26 * k) * sc, (6 + 9 * k) * sc, 0, 7); g.fill();
    }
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
  window.__train = { sched, sw, toggle, get ok() { return ok; }, get miss() { return miss; }, get trains() { return trains; }, SWITCHES, EDGES, STARTS, LEN: PATHS.map((p) => p.len), pos: (tr) => { const q = onRoute(tr.route, tr.s); return tx(q.x, q.y); } };
  return {
    start(resume = 0) { lastT = resume; while (next < sched.length && sched[next].t < resume - 10000) next++; running = true; },
    snapshot: () => ({ score: ok, cleared: false }),
    stop() { running = false; },
    destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); },
  };
}
