// 🐍 스네이크: 먹이를 먹으면 길어지고, 내 몸을 가로지르면 닿은 곳부터 꼬리가 모두 잘림 (죽지 않고 계속)
// - 벽을 지나면 반대편으로 나옴. 길어질수록 조금씩 빨라짐
// - 점수 = 시간이 끝난 순간의 길이 (같으면 먼저 그 길이가 된 사람이 앞섬). 먹이 자리는 같은 시드로 정함
import { pixelRatio, watchSize } from '../perf.js';
import { rng } from '../rng.js';

export const GW = 20, GH = 14, START = 4;
export const speed = (len) => Math.min(11, 6.2 + len * 0.055); // 1초에 가는 칸
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // 0 위 · 1 오른쪽 · 2 아래 · 3 왼쪽
const mod = (v, n) => ((v % n) + n) % n;

/** 게임 규칙 (화면과 무관). s: { body: [[x,y]…머리부터], dir, eaten, food } */
export function newSnake(seed) { const s = { body: [], dir: 1, eaten: 0, food: null }; for (let i = 0; i < START; i++) s.body.push([6 - i, 7]); putFood(s, seed); return s; }
export function putFood(s, seed) {
  const r = rng((seed ^ Math.imul(s.eaten + 1, 0x9E3779B1)) >>> 0), on = new Set(s.body.map(([x, y]) => y * GW + x)), h = s.body[0];
  for (let k = 0; k < 500; k++) { const x = Math.floor(r() * GW), y = Math.floor(r() * GH); if (!on.has(y * GW + x) && (k > 60 || Math.abs(x - h[0]) + Math.abs(y - h[1]) > 3)) { s.food = [x, y]; return; } }
}
/** 한 칸 전진 → { ate, cut: 잘린 칸들, tail: 비운 꼬리 칸 } */
export function step(s, dir, seed) {
  s.dir = dir; const h = [mod(s.body[0][0] + DX[dir], GW), mod(s.body[0][1] + DY[dir], GH)], ate = h[0] === s.food[0] && h[1] === s.food[1];
  const tail = ate ? null : s.body.pop(); // 비켜나는 꼬리 끝에는 부딪히지 않음
  const k = s.body.findIndex(([x, y]) => x === h[0] && y === h[1]), cut = k >= 0 ? s.body.splice(k) : [];
  s.body.unshift(h); if (ate) { s.eaten++; putFood(s, seed); }
  return { ate, cut, tail: cut.length ? null : tail };
}

const LINE = '#4A3222';
export default function create(stage, ctx) {
  const KEY = ctx.storeKey ? ctx.storeKey + '_snk' : null; let sv = null;
  try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  if (!sv) sv = { s: newSnake(ctx.seed), at: 0 };
  const s = sv.s, save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  let active = false, dead = false, raf = 0, last = 0, q = 0, tail = null, turns = [], rot = false, C = 20, W = 0, H = 0, wait = 0, chunks = [], pops = [], shake = 0;

  stage.classList.add('g-snk');
  stage.innerHTML = `<div class="sn-box"><canvas class="game"></canvas><div class="sn-tip">화면을 밀거나 방향 버튼을 눌러요</div></div>
    <div class="sn-side"><div class="sn-info"><span>길이 <b class="now"></b></span></div><div class="cv-pad sn-pad">${['▲', '▶', '▼', '◀'].map((t) => `<i>${t}</i>`).join('')}</div></div>`;
  const $ = (x) => stage.querySelector(x), cv = $('canvas'), g = cv.getContext('2d'), pad = $('.sn-pad'), tip = $('.sn-tip');
  const info = () => { $('.now').textContent = s.body.length; ctx.setProgress(`🐍 ${s.body.length}`); };

  // ---------- 조작: 화면 방향(0~3) → 판 방향 (세로 화면에서는 판을 눕혀 그림) ----------
  const flip = [3, 2, 1, 0]; // 가로·세로를 맞바꿀 때: 위↔왼쪽, 오른쪽↔아래
  function turn(k) {
    if (!active) return; const d = rot ? flip[k] : k, prev = turns.length ? turns[turns.length - 1] : s.dir;
    tip.classList.add('off'); [...pad.children].forEach((a, i) => a.classList.toggle('on', i === k));
    if (d === prev || d === (prev + 2) % 4 || turns.length >= 2) return; turns.push(d);
  }
  const KD = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3, Numpad8: 0, Numpad6: 1, Numpad2: 2, Numpad4: 3 }; // e.code: 한글 상태에서도 자판 위치 그대로
  const onKey = (e) => { const k = KD[e.key] ?? KD[e.code]; if (k == null) return; e.preventDefault(); if (!e.repeat) turn(k); };
  window.addEventListener('keydown', onKey);
  const main = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
  const aim = (e) => { const b = pad.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2; if (Math.hypot(dx, dy) > b.width * 0.08) turn(main(dx, dy)); };
  let sw = null, pid = null;
  stage.addEventListener('pointerdown', (e) => { e.preventDefault(); if (pad.contains(e.target)) { pid = e.pointerId; try { pad.setPointerCapture(pid); } catch {} aim(e); } else sw = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerId === pid) return aim(e); if (!sw || e.pointerId !== sw.id) return; // 손을 떼지 않고 계속 밀며 꺾을 수 있음
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y; if (Math.hypot(dx, dy) < 22) return; turn(main(dx, dy)); sw.x = e.clientX; sw.y = e.clientY;
  });
  for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, (e) => { if (e.pointerId === pid) pid = null; if (sw && e.pointerId === sw.id) sw = null; });

  function advance() {
    const r = step(s, turns.length ? turns.shift() : s.dir, ctx.seed); tail = r.tail;
    if (r.ate || r.cut.length) sv.at = Math.round(ctx.elapsed()); // 지금 길이가 된 시각
    if (r.ate) { ctx.sfx.pop(); pops.push({ p: s.body[0], t: 0 }); save(); }
    if (r.cut.length) { ctx.sfx.bad(); shake = 0.35; r.cut.forEach((p, i) => chunks.push({ p, t: -i * 0.012 })); pops.push({ p: s.body[0], t: 0, txt: `-${r.cut.length}` }); save(); }
    if (r.ate || r.cut.length) info();
  }

  // ---------- 그리기 ----------
  function layout() {
    const a = stage.clientWidth, b = stage.clientHeight; rot = b > a; stage.classList.toggle('tall', rot);
    const side = $('.sn-side'), w = rot ? a - 16 : a - side.offsetWidth - 34, h = rot ? b - side.offsetHeight - 24 : b - 14, cols = rot ? GH : GW, rows = rot ? GW : GH;
    C = Math.max(8, Math.floor(Math.min((w - 8) / cols, (h - 8) / rows))); W = C * cols; H = C * rows;
    const d = pixelRatio(); cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; g.setTransform(d, 0, 0, d, 0, 0);
  }
  const X = (p) => ((rot ? p[1] : p[0]) + 0.5) * C, Y = (p) => ((rot ? p[0] : p[1]) + 0.5) * C;
  /** a→b 한 칸 이동 (벽을 지나면 양쪽에 나눠 그리도록 조각으로) */
  function link(a, b) {
    let dx = b[0] - a[0], dy = b[1] - a[1]; if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) return [[a, b]];
    if (Math.abs(dx) > 1) dx = -Math.sign(dx); if (Math.abs(dy) > 1) dy = -Math.sign(dy); return [[a, [a[0] + dx, a[1] + dy]], [[b[0] - dx, b[1] - dy], b]];
  }
  const mix = (l, t) => l.map(([a, b]) => [a, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]]);
  function draw(ts) {
    const cols = rot ? GH : GW, rows = rot ? GW : GH; g.save(); if (shake > 0) g.translate(Math.sin(ts / 18) * shake * 14, 0);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { g.fillStyle = (x + y) % 2 ? '#C9DEB0' : '#D6E8C0'; g.fillRect(x * C, y * C, C + 1, C + 1); }
    // 잘린 꼬리
    for (const c of chunks) { const t = Math.max(0, c.t) / 0.7; g.globalAlpha = Math.max(0, 1 - t); g.fillStyle = '#B7C6A0'; g.strokeStyle = LINE; g.lineWidth = C * 0.07; g.beginPath(); g.arc(X(c.p), Y(c.p) + t * C * 0.5, C * 0.34 * (1 - t * 0.5), 0, 7); g.fill(); g.stroke(); } g.globalAlpha = 1;
    // 먹이: 사과
    const fx = X(s.food), fy = Y(s.food), k = C * (1 + Math.sin(ts / 220) * 0.06);
    g.fillStyle = 'rgba(74,50,34,.2)'; g.beginPath(); g.ellipse(fx, fy + C * 0.38, C * 0.28, C * 0.08, 0, 0, 7); g.fill();
    g.fillStyle = '#E0584F'; g.strokeStyle = LINE; g.lineWidth = Math.max(1.5, C * 0.07); g.beginPath(); g.moveTo(fx, fy - k * 0.2); g.bezierCurveTo(fx + k * 0.2, fy - k * 0.38, fx + k * 0.48, fy - k * 0.15, fx + k * 0.33, fy + k * 0.17); g.bezierCurveTo(fx + k * 0.22, fy + k * 0.42, fx + k * 0.08, fy + k * 0.36, fx, fy + k * 0.32); g.bezierCurveTo(fx - k * 0.08, fy + k * 0.36, fx - k * 0.22, fy + k * 0.42, fx - k * 0.33, fy + k * 0.17); g.bezierCurveTo(fx - k * 0.48, fy - k * 0.15, fx - k * 0.2, fy - k * 0.38, fx, fy - k * 0.2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(fx, fy - k * 0.2); g.lineTo(fx + k * 0.04, fy - k * 0.4); g.stroke(); g.fillStyle = '#7FA36B'; g.beginPath(); g.ellipse(fx + k * 0.17, fy - k * 0.36, k * 0.13, k * 0.07, -0.4, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(fx - k * 0.17, fy - k * 0.03, k * 0.06, k * 0.1, 0.4, 0, 7); g.fill();
    // 몸: 꼬리 → 머리로 이어진 굵은 선
    const b = s.body, segs = []; if (tail) segs.push(...mix(link(b[b.length - 1], tail).slice(0, 1), 1 - q));
    for (let i = b.length - 1; i > 1; i--) segs.push(...link(b[i], b[i - 1]));
    const hs = b.length > 1 ? link(b[1], b[0]) : [[b[0], b[0]]], heads = mix(hs, q); segs.push(...heads);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const line = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const [p, r] of segs) { g.moveTo(X(p), Y(p)); g.lineTo(X(r) + 0.01, Y(r)); } g.stroke(); };
    line(C * 0.8, LINE); line(C * 0.66, '#6FAE6A');
    g.fillStyle = '#F6DF8E'; for (let i = 1; i < b.length; i++) if (i % 2) { g.beginPath(); g.arc(X(b[i]), Y(b[i]), C * 0.13, 0, 7); g.fill(); }
    for (const [, p] of heads) { // 머리
      const x = X(p), y = Y(p), d = rot ? flip[s.dir] : s.dir; g.save(); g.translate(x, y); g.rotate((d - 1) * Math.PI / 2);
      if (Math.floor(ts / 420) % 3 === 0) { g.strokeStyle = '#D9483B'; g.lineWidth = C * 0.07; g.beginPath(); g.moveTo(C * 0.4, 0); g.lineTo(C * 0.62, 0); g.lineTo(C * 0.72, -C * 0.08); g.moveTo(C * 0.62, 0); g.lineTo(C * 0.72, C * 0.08); g.stroke(); }
      g.fillStyle = '#7FC078'; g.strokeStyle = LINE; g.lineWidth = C * 0.08; g.beginPath(); g.ellipse(C * 0.04, 0, C * 0.48, C * 0.44, 0, 0, 7); g.fill(); g.stroke();
      for (const v of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(C * 0.14, v * C * 0.22, C * 0.14, 0, 7); g.fill(); g.lineWidth = C * 0.04; g.stroke(); g.fillStyle = LINE; g.beginPath(); g.arc(C * 0.19, v * C * 0.22, C * 0.07, 0, 7); g.fill(); g.fillStyle = 'rgba(240,140,130,.7)'; g.beginPath(); g.arc(-C * 0.1, v * C * 0.3, C * 0.07, 0, 7); g.fill(); }
      g.restore();
    }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const p of pops) { g.globalAlpha = Math.max(0, 1 - p.t / 0.9); g.font = `${Math.max(16, C * (p.txt ? 1.1 : 0.8))}px Jua, sans-serif`; g.strokeStyle = '#fff'; g.lineWidth = 5; g.fillStyle = p.txt ? '#C2493E' : '#3F7A45'; const x = Math.max(C, Math.min(W - C, X(p.p))), y = Math.max(C, Y(p.p) - C * (0.8 + p.t)); g.strokeText(p.txt || '+1', x, y); g.fillText(p.txt || '+1', x, y); }
    g.globalAlpha = 1; g.restore();
  }
  function loop(ts) {
    if (dead) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (ts - last) / 1000 || 0); last = ts;
    if (active) { if (wait > 0) wait -= dt; else { q += dt * speed(s.body.length); while (q >= 1) { q -= 1; advance(); } } }
    shake = Math.max(0, shake - dt); chunks = chunks.filter((c) => (c.t += dt) < 0.7); pops = pops.filter((c) => (c.t += dt) < 0.9); draw(ts);
  }
  const ro = watchSize(stage, layout); info(); layout(); q = 1; raf = requestAnimationFrame(loop);
  const result = () => ({ score: s.body.length, cleared: false, at: sv.at });
  window.__snk = { s, sv, turn, get rot() { return rot; }, flip };
  return {
    start(resumed) { active = true; if (resumed) wait = 1; save(); }, // 새로고침하면 1초 뒤 그 자리에서 이어짐
    snapshot: result,
    stop() { active = false; save(); },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); },
  };
}
