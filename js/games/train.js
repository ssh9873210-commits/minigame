// 🚂 기차 선로 바꾸기: 갈림길을 눌러 방향을 바꿔서 색깔 기차를 같은 색 도착역으로 보내기
// - 선로 3줄이 화면 밖에서 이어져 들어오고, 기차가 화면 밖에서 나타남 → 갈림길 5개 → 도착역 4곳(빨강·파랑·노랑·초록)
// - 어느 출발역에서든 모든 도착역으로 갈 수 있음 (가운데에서 선로가 X자로 엇갈림)
// - 기차는 갈림길에 닿는 순간의 화살표 방향으로 감. 갈수록 자주 출발하고 빨라짐 (모든 기차가 같은 속도)
// - 기차 순서·출발역·색은 시드로 정해져 모든 학생이 같은 기차를 받음. 제 역에 보낸 기차 수로 순위
// - 화면은 참고 그림(풀밭·나무 침목 선로·역 건물) 느낌으로 캔버스에 그림. 세로 화면은 위→아래로 돌려 그림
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

// 풀밭 장식 (꽃·덤불) — 선로·역과 떨어진 곳에만
const DECO = (() => {
  const r = rng(4242), out = [];
  const far = (x, y) => PATHS.every((P) => P.p.every(([a, b]) => Math.hypot(a - x, b - y) > 40)) && Math.min(...[120, 310, 500].map((sy) => Math.abs(sy - y))) > 40 && (x < 840 || x > 1010);
  for (let k = 0; k < 900 && out.length < 46; k++) {
    const x = 20 + r() * 1380, y = 15 + r() * 590;
    if (far(x, y)) out.push({ x, y, t: r() < 0.3 ? 'bush' : 'flower', c: ['#F6C85F', '#F29BB0', '#FFFFFF', '#B79CE8'][randInt(r, 4)], s: 0.8 + r() * 0.5 });
  }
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
  function rails(P, alpha) {
    g.globalAlpha = alpha;
    stroke(P.p, 24, '#7B4F2C', [6, 8]); // 나무 침목
    P.rl ||= [offset(P, -7), offset(P, 7)]; // 레일 두 줄 좌표는 한 번만 계산
    for (const L of P.rl) { stroke(L, 4.5, '#5E5A56'); stroke(L, 1.8, '#D6D3CC'); } // 쇠 레일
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
  // 도착역: 돌 플랫폼 + 벽돌 아랫단 크림색 역 건물 + 색 지붕(기와 줄·눈) + 시계 박공 + 굴뚝 + 화환 + 가로등 + 색 모양 간판
  function endStation(node) {
    const C = COLORS[STATION[node]], [x, y] = NODES[node];
    local(x, y);
    if (!land) g.scale(0.8, 0.8);
    const ink = '#3A2618';
    g.lineJoin = 'round'; g.lineCap = 'round';
    // 그림자
    g.fillStyle = 'rgba(40,60,20,.18)'; g.beginPath(); g.ellipse(4, 30, 66, 9, 0, 0, 7); g.fill();
    // 플랫폼 (돌)
    g.fillStyle = '#A9A196'; g.strokeStyle = '#6B5B4B'; g.lineWidth = 2; g.beginPath(); g.roundRect(-62, 12, 120, 17, 3); g.fill(); g.stroke();
    g.fillStyle = '#CFC8BC'; g.fillRect(-60, 13, 116, 5);
    g.strokeStyle = 'rgba(90,75,60,.45)'; g.lineWidth = 1; g.beginPath(); for (let k = -42; k < 56; k += 20) { g.moveTo(k, 18); g.lineTo(k, 28); } g.stroke();
    // 선로 끝 멈춤 막이
    g.fillStyle = '#C0392B'; g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.roundRect(8, -2, 9, 16, 2); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(9, 3, 7, 3);
    // 굴뚝 (지붕 뒤)
    g.fillStyle = '#9A5A3C'; g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.roundRect(22, -96, 13, 26, 2); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(20, -100, 17, 6, 3); g.fill();
    // 벽
    const wall = g.createLinearGradient(0, -50, 0, 8); wall.addColorStop(0, '#FFF4DC'); wall.addColorStop(1, '#EED9B2');
    g.fillStyle = wall; g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.roundRect(-48, -50, 92, 58, 3); g.fill(); g.stroke();
    // 벽돌 아랫단
    g.fillStyle = '#B5654A'; g.fillRect(-46.5, -4, 89, 10.5);
    g.strokeStyle = 'rgba(255,230,210,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-46, 1); g.lineTo(42, 1);
    for (let k = -40; k < 42; k += 10) { g.moveTo(k, -4); g.lineTo(k, 1); g.moveTo(k + 5, 1); g.lineTo(k + 5, 6); } g.stroke();
    // 나무 기둥 장식
    g.fillStyle = '#8C5A34'; [-48, 40].forEach((px) => g.fillRect(px, -50, 4, 50));
    // 아치 창문 (따뜻한 불빛)
    for (const wx of [-36, 22]) {
      g.fillStyle = '#FFE39A'; g.strokeStyle = '#fff'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(wx, -10); g.lineTo(wx, -30); g.arc(wx + 7, -30, 7, Math.PI, 0); g.lineTo(wx + 14, -10); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(wx - 1.5, -10); g.lineTo(wx - 1.5, -30); g.arc(wx + 7, -30, 8.5, Math.PI, 0); g.lineTo(wx + 15.5, -10); g.closePath(); g.stroke();
      g.strokeStyle = '#C99A55'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(wx + 7, -37); g.lineTo(wx + 7, -10); g.moveTo(wx, -22); g.lineTo(wx + 14, -22); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(wx - 3, -11, 20, 4, 2); g.fill(); // 창턱 눈
    }
    // 문 + 화환
    g.fillStyle = '#7A4A2A'; g.strokeStyle = ink; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(-10, 6); g.lineTo(-10, -18); g.arc(-1, -18, 9, Math.PI, 0); g.lineTo(8, 6); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#5E361C'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-1, -26); g.lineTo(-1, 6); g.stroke();
    g.fillStyle = '#F6C85F'; g.beginPath(); g.arc(4, -6, 1.8, 0, 7); g.arc(-6, -6, 1.8, 0, 7); g.fill();
    g.strokeStyle = '#3E8A3A'; g.lineWidth = 3.5; g.beginPath(); g.arc(-1, -36, 5.5, 0, 7); g.stroke();
    g.fillStyle = '#D9483B'; g.beginPath(); g.moveTo(-1, -31); g.lineTo(-5, -28); g.lineTo(-5, -33); g.moveTo(-1, -31); g.lineTo(3, -28); g.lineTo(3, -33); g.fill();
    // 지붕 (처마가 넓은 색 지붕 + 기와 줄)
    const roof = g.createLinearGradient(0, -82, 0, -44); roof.addColorStop(0, C.l); roof.addColorStop(1, C.c);
    g.fillStyle = roof; g.strokeStyle = ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-62, -44); g.lineTo(-44, -80); g.lineTo(40, -80); g.lineTo(58, -44); g.closePath(); g.fill(); g.stroke();
    g.save(); g.clip();
    g.strokeStyle = C.d; g.lineWidth = 1.5; g.globalAlpha = 0.6; g.beginPath();
    for (let ry = -70; ry < -44; ry += 9) { g.moveTo(-70, ry); g.lineTo(70, ry); for (let rx = -64 + (ry % 2 ? 6 : 0); rx < 64; rx += 12) { g.moveTo(rx, ry); g.lineTo(rx, ry + 9); } }
    g.stroke(); g.restore();
    g.fillStyle = C.d; g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.roundRect(-64, -47, 124, 7, 3); g.fill(); g.stroke(); // 처마
    // 지붕 위 눈 (고드름처럼 흘러내림)
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-46, -80); g.lineTo(42, -80); g.lineTo(44, -76);
    for (let k = 40; k > -46; k -= 11) { g.quadraticCurveTo(k - 2, -68 - (k % 3 ? 2 : 6), k - 5.5, -75); g.quadraticCurveTo(k - 8, -77, k - 11, -76); }
    g.lineTo(-48, -76); g.closePath(); g.fill();
    // 시계 박공
    g.fillStyle = '#FFF4DC'; g.strokeStyle = ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-20, -78); g.lineTo(-2, -102); g.lineTo(16, -78); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = C.c; g.beginPath(); g.moveTo(-26, -76); g.lineTo(-2, -108); g.lineTo(22, -76); g.lineTo(16, -76); g.lineTo(-2, -100); g.lineTo(-20, -76); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-2, -110); g.lineTo(-10, -100); g.lineTo(-2, -103); g.lineTo(6, -100); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.arc(-2, -85, 7.5, 0, 7); g.fill(); g.stroke();
    g.lineWidth = 1.8; g.beginPath(); g.moveTo(-2, -85); g.lineTo(-2, -90); g.moveTo(-2, -85); g.lineTo(2, -83); g.stroke();
    // 가로등
    g.strokeStyle = '#2E2A28'; g.lineWidth = 3; g.beginPath(); g.moveTo(-56, 12); g.lineTo(-56, -26); g.stroke();
    g.fillStyle = 'rgba(255,226,140,.35)'; g.beginPath(); g.arc(-56, -31, 10, 0, 7); g.fill();
    g.fillStyle = '#FFE08A'; g.strokeStyle = '#2E2A28'; g.lineWidth = 2; g.beginPath(); g.roundRect(-60, -36, 8, 10, 2); g.fill(); g.stroke();
    g.fillStyle = '#2E2A28'; g.beginPath(); g.moveTo(-62, -36); g.lineTo(-56, -41); g.lineTo(-50, -36); g.closePath(); g.fill();
    // 색 모양 간판
    g.fillStyle = '#fff'; g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.arc(-72, -8, 12, 0, 7); g.fill(); g.stroke();
    g.fillStyle = C.c; g.font = '18px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(C.mark, -72, -7);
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
  // 옆에서 본 증기 기관차 / 객차 (진행 방향 = +x, 바퀴 아래 = +y)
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
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-37, -35, 32, 4, 2); g.fill(); // 지붕 눈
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
      g.fillStyle = '#3A2E28'; g.beginPath(); g.roundRect(-30, -25, 60, 7, [6, 6, 2, 2]); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-28, -28, 56, 4, 2); g.fill();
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
        const bgGrad = g.createRadialGradient(W * 0.5, H * 0.4, 0, W * 0.5, H * 0.4, Math.max(W, H) * 0.75);
        bgGrad.addColorStop(0, '#DDEAC4'); bgGrad.addColorStop(0.6, '#CFE0B4'); bgGrad.addColorStop(1, '#BCD29C');
        g.fillStyle = bgGrad; g.fillRect(0, 0, W, H);
        if (grainOk()) { g.globalAlpha = 0.35; g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
        DECO.forEach(flower);
        const BEDS = [...LEADS, ...PATHS];
        BEDS.forEach((P) => { stroke(P.p, 40, '#CDB98C'); }); // 흙 길
        BEDS.forEach((P) => { stroke(P.p, 32, '#E2D0A6'); });
        LEADS.forEach((P) => rails(P, 1));
      });
      baseC.grain = grainOk();
      stC = layer(false, () => Object.keys(STATION).forEach(endStation));
    }
    g = bgx; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(baseC, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const live = new Set(EDGES.map((_, i) => i)); SWITCHES.forEach((s, i) => live.delete(s.outs[1 - sw[i]]));
    PATHS.forEach((P, i) => { if (!live.has(i)) rails(P, 0.4); }); // 안 고른 갈래는 흐리게
    PATHS.forEach((P, i) => { if (live.has(i)) rails(P, 1); });
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(stC, 0, 0);
    g = main;
  }
  function draw() {
    const W = cv.width / dpr, H = cv.height / dpr; if (!W) return;
    if (bgDirty) drawBg();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    SWITCHES.forEach((_, i) => switchMark(i));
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
