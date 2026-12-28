// 큐브 세기: 천천히 회전하는 큐브 모형을 보고 큐브 개수를 맞히기 (한 번만 제출, 정답 여부는 끝난 뒤 공개)
import { pixelRatio, watchSize } from '../perf.js';
import { confirmBox } from './spot.js';

// 위에서 본 칸별 높이 (행 1~5, 열 1~5) — 계단 + (5,5) 기둥, 3열은 1층만 남김
// 유형 A: 계단 + (5,5) 기둥, 3열은 1층만 남김 (69개)
// 유형 B: 1층 6×6 전체, 2층 (1,1)~(5,5) 25개, 3층 (2,2)~(4,4) 9개, 4층 (3,3) 1개, (1,1)은 4층까지 기둥 (73개)
export const CUBE_TYPES = [
  { name: '계단 모형', heights: [
    [5, 5, 1, 5, 5],
    [4, 4, 1, 4, 4],
    [3, 3, 1, 3, 3],
    [2, 2, 1, 2, 2],
    [1, 1, 1, 1, 5],
  ] },
  { name: '피라미드 + 기둥 모형', heights: [
    [4, 2, 2, 2, 2, 1],
    [2, 3, 3, 3, 2, 1],
    [2, 3, 4, 3, 2, 1],
    [2, 3, 3, 3, 2, 1],
    [2, 2, 2, 2, 2, 1],
    [1, 1, 1, 1, 1, 1],
  ] },
];
const typeOf = (v) => CUBE_TYPES[v] || CUBE_TYPES[0];
export const answerOf = (v) => typeOf(v).heights.flat().reduce((a, b) => a + b, 0); // A 69 · B 73
export const HEIGHTS = CUBE_TYPES[0].heights, ANSWER = answerOf(0);
const ROTATE_MS = 20000, TILT = (27 * Math.PI) / 180;

function buildCubes(H) {
  const cubes = [], set = new Set(), k = (x, y, z) => `${x},${y},${z}`;
  H.forEach((row, r) => row.forEach((h, c) => { for (let y = 0; y < h; y++) { cubes.push({ x: c, y, z: r }); set.add(k(c, y, r)); } }));
  return { n: H.length, cubes, has: (x, y, z) => set.has(k(x, y, z)) };
}
const FACES = [ // 법선, 꼭짓점(단위 큐브 기준)
  { n: [0, 1, 0], v: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]] },
  { n: [0, -1, 0], v: [[0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0]] },
  { n: [1, 0, 0], v: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], v: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];

/** 모형 그리기. layers: 몇 층까지 보일지, hi: 강조할 층 */
export function drawModel(g, W, H, model, theta, { layers = 99, hi = -1, hiT = 1 } = {}) {
  const n = model.n, cx = n / 2, cy = 2.5, cz = n / 2, diag = n * Math.SQRT2, cs = Math.cos(theta), sn = Math.sin(theta), ct = Math.cos(TILT), st = Math.sin(TILT);
  const projH = 5 * ct + diag * st;
  const S = Math.min(W / (diag + 0.73), H / (projH + 0.9));
  const rot = (x, y, z) => { const X = x * cs - z * sn, Z = x * sn + z * cs; return [X, y, Z]; };
  const proj = (x, y, z) => { const [X, Y, Z] = rot(x - cx, y - cy, z - cz); return [W / 2 + X * S, H / 2 + 0.2 * S - (Y * ct - Z * st) * S, Z * ct + Y * st]; };
  const list = model.cubes.filter((c) => c.y < layers).map((c) => ({ c, d: proj(c.x + 0.5, c.y + 0.5, c.z + 0.5)[2] }));
  list.sort((a, b) => a.d - b.d);
  const L = [0.35, 0.85, 0.45]; const ln = Math.hypot(...L);
  // 바닥 그림자
  g.fillStyle = 'rgba(74,50,34,.16)'; g.beginPath();
  [[-0.3, -0.3], [n + 0.3, -0.3], [n + 0.3, n + 0.3], [-0.3, n + 0.3]].forEach(([x, z], i) => { const p = proj(x, 0, z); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); });
  g.fill();
  g.lineJoin = 'round';
  for (const { c } of list) {
    const isHi = c.y === hi;
    for (const f of FACES) {
      const [nx, ny, nz] = rot(...f.n);
      if (ny * st + nz * ct <= 0.001) continue; // 뒤쪽 면
      if (model.has(c.x + f.n[0], c.y + f.n[1], c.z + f.n[2]) && c.y + f.n[1] < layers) continue; // 맞닿은 면
      const light = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / ln);
      // 곰 캐릭터 화풍: 위쪽 빛 → 소프트 아이보리, 그늘 → 따뜻한 샌드 한 단계 (강조 층은 피치 코랄)
      const lo = isHi ? [226, 120, 100] : [222, 172, 120], up = isHi ? [252, 200, 188] : [255, 246, 223];
      const col = lo.map((v, k) => Math.round(v + (up[k] - v) * Math.pow(light, 0.8)));
      g.beginPath();
      f.v.forEach(([x, y, z], i) => { const p = proj(c.x + x, c.y + y, c.z + z); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); });
      g.closePath();
      g.globalAlpha = isHi ? Math.min(1, hiT) : 1;
      g.fillStyle = `rgb(${col})`; g.fill();
      g.strokeStyle = '#4A3222'; g.lineWidth = Math.max(1.2, S * 0.035); g.stroke();
      g.globalAlpha = 1;
    }
  }
}

function setupCanvas(cv) {
  const g = cv.getContext('2d'); let W = 0, H = 0;
  function size() { const r = cv.getBoundingClientRect(), dpr = pixelRatio(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); }
  return { g, size, get W() { return W; }, get H() { return H; } };
}

export default function create(stage, ctx) {
  const v = ctx.def.variant || 0, model = buildCubes(typeOf(v).heights), ANS = answerOf(v);
  let active = false, submitted = false, val = '', dead = false, raf = 0;
  const t0 = performance.now();
  stage.classList.add('g-cube');
  stage.innerHTML = `<div class="cb-view"><canvas></canvas></div>
    <div class="cb-pad"><div class="cb-ans">큐브는 모두 <b class="cb-val">?</b> 개</div>
      <div class="cb-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="del">⌫</button><button data-k="0">0</button><button data-k="ok" class="ok">제출</button></div>
      <div class="cb-note">⚠️ 한 번 제출하면 바꿀 수 없어요</div></div>`;
  const cv = stage.querySelector('canvas'), C = setupCanvas(cv), valEl = stage.querySelector('.cb-val');
  const ro = watchSize(cv, () => C.size()); C.size();
  // 시작 전(카운트다운 동안)에는 모형을 숨김: 미리 추리하지 못하게
  const view = stage.querySelector('.cb-view'); view.classList.add('hidden-model');
  let tStart = 0;
  (function loop(t) {
    if (dead) return;
    C.g.clearRect(0, 0, C.W, C.H);
    if (active || submitted) drawModel(C.g, C.W, C.H, model, ((t - tStart) / ROTATE_MS) * Math.PI * 2 + 0.6);
    raf = requestAnimationFrame(loop);
  })(t0);
  function show() { valEl.textContent = val || '?'; }
  function press(k) {
    if (!active || submitted) return;
    if (k === 'del') { val = val.slice(0, -1); ctx.sfx.tap(); }
    else if (k === 'ok') {
      if (!val || Number(val) < 1) { ctx.sfx.bad(); return; }
      ctx.sfx.tap();
      confirmBox(`큐브 <b>${Number(val)}</b>개로 제출할까요?`, '한 번 제출하면 바꿀 수 없어요!', () => {
        if (!active || submitted) return;
        submitted = true; const n = Number(val);
        ctx.finish({ score: n, cleared: n === ANS, revealLater: true });
      });
    } else if (val.length < 3) { val = (val === '0' ? '' : val) + k; ctx.sfx.step(Number(k)); }
    show();
  }
  stage.querySelectorAll('.cb-keys button').forEach((b) => b.addEventListener('click', () => press(b.dataset.k)));
  const onKey = (e) => { if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); else if (e.key === 'Enter') press('ok'); };
  addEventListener('keydown', onKey);
  return {
    start() { active = true; tStart = performance.now(); view.classList.remove('hidden-model'); },
    snapshot: () => ({ score: 0, cleared: false }), // 시간 안에 제출 못 함
    stop() { active = false; document.querySelectorAll('.modal.cfm').forEach((x) => x.remove()); },
    reveal() { showKey(v); },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', onKey); },
  };
}

/** 정답 공개: 한 층씩 쌓으며 개수 세기 */
export function showKey(v = 0) {
  const T = typeOf(v), model = buildCubes(T.heights), ANSWER = answerOf(v);
  const NL = Math.max(...T.heights.flat()); // 층 수
  const per = Array.from({ length: NL }, (_, y) => model.cubes.filter((c) => c.y === y).length);
  const m = document.createElement('div'); m.className = 'answer-modal cb-key';
  m.innerHTML = `<div class="am-head"><span class="am-title">🧊 큐브 세기 ${'AB'[v] || 'A'} 정답</span><span class="mk-info"></span><button class="btn small">닫기 ✕</button></div>
    <div class="cb-keywrap"><div class="cb-kv"><canvas></canvas></div><div class="cb-steps"></div></div>`;
  document.body.appendChild(m);
  const cv = m.querySelector('canvas'), C = setupCanvas(cv), steps = m.querySelector('.cb-steps'), info = m.querySelector('.mk-info');
  C.size(); const onR = () => C.size(); addEventListener('resize', onR);
  const STEP = 1600, t0 = performance.now(); let dead = false, shown = -1;
  (function loop(t) {
    if (dead) return;
    const el = t - t0, k = Math.min(NL, Math.floor(el / STEP) + 1), frac = (el % STEP) / 500;
    if (k - 1 > shown && k <= NL) {
      shown = k - 1;
      const sum = per.slice(0, k).reduce((a, b) => a + b, 0);
      steps.insertAdjacentHTML('beforeend', `<div class="cb-step">${k}층 <b>${per[k - 1]}</b>개 <span>합계 ${sum}</span></div>`);
      if (k === NL) steps.insertAdjacentHTML('beforeend', `<div class="cb-total">정답 <b>${ANSWER}</b>개</div>`);
      info.innerHTML = k === NL ? `정답 <b>${ANSWER}</b>개` : '';
    }
    C.g.clearRect(0, 0, C.W, C.H);
    drawModel(C.g, C.W, C.H, model, (el / ROTATE_MS) * Math.PI * 2 + 0.6, el < NL * STEP ? { layers: k, hi: k - 1, hiT: frac + 0.2 } : {});
    requestAnimationFrame(loop);
  })(t0);
  m.querySelector('button').onclick = () => { dead = true; removeEventListener('resize', onR); m.remove(); };
}
