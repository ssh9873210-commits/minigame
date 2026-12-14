// 컬러 링크: 같은 글자(색)의 동그라미 두 개를 선으로 잇기. 선끼리 겹치면 안 됨. 칸을 다 채울 필요는 없음.
import { rng, shuffle, randInt } from '../rng.js';
import { burst } from '../fx.js';
import { COLORLINK, LINK_N } from './colorlink-puzzles.js';

const N = LINK_N;
const COLORS = [
  { c: '#e53935', t: '#fff' }, { c: '#1e88e5', t: '#fff' }, { c: '#43a047', t: '#fff' },
  { c: '#fbc02d', t: '#5a3d00' }, { c: '#8e24aa', t: '#fff' }, { c: '#ff7f0e', t: '#fff' },
];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** 시드로 퍼즐 고르기 + 회전/뒤집기 (같은 시드 → 모든 학생 같은 퍼즐) */
export function pickPuzzle(seed) {
  const r = rng(seed ^ 0x7c15e3);
  const base = COLORLINK[randInt(r, COLORLINK.length)], sym = randInt(r, 8);
  const tf = (c) => {
    let x = c % N, y = Math.floor(c / N);
    if (sym & 1) x = N - 1 - x;
    if (sym & 2) y = N - 1 - y;
    if (sym & 4) [x, y] = [y, x];
    return y * N + x;
  };
  return shuffle(r, base.map(([a, b]) => [tf(a), tf(b)]));
}

export default function create(stage, ctx) {
  const pairs = pickPuzzle(ctx.seed), K = pairs.length;
  const dotAt = new Map(); pairs.forEach(([a, b], k) => { dotAt.set(a, k); dotAt.set(b, k); });
  const paths = pairs.map(() => []);
  let active = false, drawing = -1, won = false, raf = 0, gone = false;

  stage.classList.add('g-link', 'lk-hidden'); // 시작 전에는 판을 숨김
  stage.innerHTML = `<canvas class="g-canvas"></canvas><div class="lk-bar"><button class="btn small" data-a="reset">🔄 처음부터</button></div>`;
  const cv = stage.querySelector('canvas'), g = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, C = 60, OX = 0, OY = 0;
  function layout() {
    dpr = Math.min(2, devicePixelRatio || 1); W = stage.clientWidth; H = stage.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    C = Math.floor(Math.min((W - 24) / N, (H - 84) / N, 90));
    OX = Math.floor((W - C * N) / 2); OY = Math.floor((H - 64 - C * N) / 2);
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  const owner = (c) => paths.findIndex((p) => p.includes(c));
  const done = (k) => { const p = paths[k]; return p.length > 1 && dotAt.get(p[p.length - 1]) === k && p[p.length - 1] !== p[0]; };
  const nDone = () => paths.filter((_, k) => done(k)).length;
  const adj = (a, b) => Math.abs((a % N) - (b % N)) + Math.abs(Math.floor(a / N) - Math.floor(b / N)) === 1;
  const cellAt = (e) => {
    const rc = cv.getBoundingClientRect(), x = Math.floor((e.clientX - rc.left - OX) / C), y = Math.floor((e.clientY - rc.top - OY) / C);
    return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x;
  };

  function progress() { ctx.setProgress(`🔗 ${nDone()} / ${K}`); }

  // 선 한 칸 늘리기
  function step(k, c) {
    const p = paths[k], i = p.indexOf(c);
    if (i >= 0) { p.length = i + 1; return true; } // 되돌아가기
    if (done(k)) return false; // 이미 이어졌으면 더 못 감
    const d = dotAt.get(c);
    if (d !== undefined && d !== k) return false; // 다른 색 동그라미는 못 지나감
    const j = owner(c);
    if (j >= 0 && j !== k) { const q = paths[j]; q.length = q.indexOf(c); } // 지나가면 다른 색 선은 그 자리에서 끊김
    p.push(c);
    if (done(k)) {
      ctx.sfx.pop();
      const x = OX + ((c % N) + 0.5) * C, y = OY + (Math.floor(c / N) + 0.5) * C;
      burst(stage, x, y, COLORS[k].c, 14);
    } else ctx.sfx.tap();
    return true;
  }
  function moveTo(c) {
    const k = drawing, p = paths[k]; if (c < 0 || !p.length) return;
    // 빠르게 움직여 칸을 건너뛰면 한 칸씩 따라감 (가로 먼저, 다음 세로)
    for (let guard = 0; guard < 12; guard++) {
      const last = p[p.length - 1]; if (last === c) return;
      let nx = last % N, ny = Math.floor(last / N); const tx = c % N, ty = Math.floor(c / N);
      if (nx !== tx) nx += Math.sign(tx - nx); else ny += Math.sign(ty - ny);
      if (!step(k, ny * N + nx)) return;
    }
  }

  cv.addEventListener('pointerdown', (e) => {
    if (!active || won) return;
    const c = cellAt(e); if (c < 0) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const d = dotAt.get(c);
    if (d !== undefined) { paths[d] = [c]; drawing = d; ctx.sfx.tap(); }
    else { const j = owner(c); if (j < 0) return; paths[j].length = paths[j].indexOf(c) + 1; drawing = j; }
    progress();
  });
  cv.addEventListener('pointermove', (e) => { if (drawing < 0 || !active) return; moveTo(cellAt(e)); progress(); });
  const up = () => {
    if (drawing < 0) return;
    if (paths[drawing].length === 1) paths[drawing] = [];
    drawing = -1; progress();
    if (nDone() === K && active) { won = true; active = false; ctx.finish({ score: K, cleared: true }); }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  stage.querySelector('[data-a="reset"]').onclick = () => { if (!active) return; paths.forEach((p) => (p.length = 0)); drawing = -1; progress(); ctx.sfx.tap(); };

  // ---------- 그리기 ----------
  const cx = (c) => OX + ((c % N) + 0.5) * C, cy = (c) => OY + (Math.floor(c / N) + 0.5) * C;
  function draw(now) {
    if (gone) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    // 판
    g.fillStyle = '#1f3b33'; g.beginPath(); g.roundRect(OX - 10, OY - 10, C * N + 20, C * N + 20, 18); g.fill();
    for (let c = 0; c < N * N; c++) {
      const x = OX + (c % N) * C, y = OY + Math.floor(c / N) * C, k = owner(c);
      g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(x + 2, y + 2, C - 4, C - 4, C * 0.14); g.fill();
      if (k >= 0) { g.fillStyle = COLORS[k].c + (done(k) ? '40' : '22'); g.fill(); }
    }
    // 선
    g.lineCap = 'round'; g.lineJoin = 'round';
    paths.forEach((p, k) => {
      if (p.length < 2) return;
      g.strokeStyle = COLORS[k].c; g.lineWidth = C * 0.3;
      g.beginPath(); g.moveTo(cx(p[0]), cy(p[0])); for (const c of p.slice(1)) g.lineTo(cx(c), cy(c)); g.stroke();
    });
    // 동그라미
    pairs.forEach(([a, b], k) => {
      const ok = done(k);
      for (const c of [a, b]) {
        const x = cx(c), y = cy(c), r = C * 0.36;
        if (ok) { g.fillStyle = COLORS[k].c + '55'; g.beginPath(); g.arc(x, y, r + C * 0.08 + Math.sin(now / 250) * 2, 0, 7); g.fill(); }
        g.fillStyle = COLORS[k].c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.25)'; g.stroke();
        g.fillStyle = COLORS[k].t; g.font = `${Math.round(C * 0.36)}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(LETTERS[k], x, y + 1);
      }
    });
    raf = requestAnimationFrame(draw);
  }
  raf = requestAnimationFrame(draw);
  progress();
  window.__lk = { pairs, paths, geo: () => { const rc = cv.getBoundingClientRect(); return { x: rc.left + OX, y: rc.top + OY, C }; } };

  return {
    start() { active = true; stage.classList.remove('lk-hidden'); },
    snapshot: () => ({ score: nDone(), cleared: false }),
    stop() { active = false; drawing = -1; },
    destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
