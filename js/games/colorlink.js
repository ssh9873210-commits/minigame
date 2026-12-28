// 컬러 링크: 같은 글자(색)의 동그라미 두 개를 선으로 잇기. 선끼리 겹치면 안 됨. 칸을 다 채울 필요는 없음.
import { pixelRatio, watchSize } from '../perf.js';
import { rng, shuffle, randInt } from '../rng.js';
import { burst } from '../fx.js';
import { COLORLINK, LINK_N } from './colorlink-puzzles.js';

const N = LINK_N;
const COLORS = [
  // 곰 캐릭터 화풍: 채도를 낮춘 웜 파스텔 + 코코아 글자
  { c: '#EC7D6B', t: '#4A3222' }, { c: '#7FA6DA', t: '#4A3222' }, { c: '#8DB860', t: '#4A3222' },
  { c: '#F7D064', t: '#4A3222' }, { c: '#B08ED6', t: '#4A3222' }, { c: '#F2A45C', t: '#4A3222' },
  { c: '#7CC6C0', t: '#4A3222' }, // 7번째 쌍: 민트
];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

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
  const cv = stage.querySelector('canvas'); let g = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, C = 60, OX = 0, OY = 0, boardCv = null, lastSig = '';
  function layout() {
    dpr = pixelRatio(); W = stage.clientWidth; H = stage.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    C = Math.floor(Math.min((W - 24) / N, (H - 84) / N, 90));
    OX = Math.floor((W - C * N) / 2); OY = Math.floor((H - 64 - C * N) / 2);
    boardCv = null; lastSig = '';
  }
  const ro = watchSize(stage, layout); layout();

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
  const grain = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 96; const q = c.getContext('2d');
    for (let i = 0; i < 900; i++) { const d = Math.random() < 0.6; q.fillStyle = d ? `rgba(74,50,34,${0.04 + Math.random() * 0.07})` : `rgba(255,246,223,${0.08 + Math.random() * 0.14})`; q.fillRect(Math.random() * 96, Math.random() * 96, 1 + Math.random() * 1.6, 1 + Math.random() * 1.2); }
    return g.createPattern(c, 'repeat');
  })();
  function draw(now) {
    if (gone) return;
    raf = requestAnimationFrame(draw);
    // 바뀐 게 없고 반짝일 것도 없으면 그리지 않음 (태블릿 렉 줄이기)
    const sig = paths.map((p) => p.join(',')).join('|'), pulse = paths.some((_, k) => done(k));
    if (sig === lastSig && !pulse && boardCv) return;
    lastSig = sig;
    if (!boardCv) {
      boardCv = document.createElement('canvas'); boardCv.width = cv.width; boardCv.height = cv.height;
      const main = g; g = boardCv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); drawBoard(); g = main;
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(boardCv, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 칠해진 칸
    paths.forEach((p, k) => {
      if (!p.length) return; g.fillStyle = COLORS[k].c + (done(k) ? '55' : '30');
      for (const c of p) { const x = OX + (c % N) * C, y = OY + Math.floor(c / N) * C; g.beginPath(); g.roundRect(x + 2, y + 2, C - 4, C - 4, C * 0.2); g.fill(); }
    });
    drawRest(now);
  }
  function drawBoard() {
    g.fillStyle = 'rgba(74,50,34,.3)'; g.beginPath(); g.roundRect(OX - 12, OY - 4, C * N + 24, C * N + 24, 22); g.fill();
    g.fillStyle = '#E8C38E'; g.beginPath(); g.roundRect(OX - 12, OY - 12, C * N + 24, C * N + 24, 22); g.fill();
    g.save(); g.clip(); g.fillStyle = grain; g.fillRect(OX - 12, OY - 12, C * N + 24, C * N + 24); g.restore();
    g.strokeStyle = '#4A3222'; g.lineWidth = 4; g.stroke();
    for (let c = 0; c < N * N; c++) {
      const x = OX + (c % N) * C, y = OY + Math.floor(c / N) * C;
      g.fillStyle = '#FFF6DF'; g.beginPath(); g.roundRect(x + 2, y + 2, C - 4, C - 4, C * 0.2); g.fill();
      g.strokeStyle = 'rgba(74,50,34,.45)'; g.lineWidth = 1.5; g.stroke();
    }
  }
  function drawRest(now) {
    // 선
    g.lineCap = 'round'; g.lineJoin = 'round';
    paths.forEach((p, k) => {
      if (p.length < 2) return;
      g.beginPath(); g.moveTo(cx(p[0]), cy(p[0])); for (const c of p.slice(1)) g.lineTo(cx(c), cy(c));
      g.strokeStyle = '#4A3222'; g.lineWidth = C * 0.3 + 5; g.stroke(); // 코코아 테두리
      g.strokeStyle = COLORS[k].c; g.lineWidth = C * 0.3; g.stroke();
    });
    // 동그라미
    pairs.forEach(([a, b], k) => {
      const ok = done(k);
      for (const c of [a, b]) {
        const x = cx(c), y = cy(c), r = C * 0.36;
        if (ok) { g.fillStyle = COLORS[k].c + '55'; g.beginPath(); g.arc(x, y, r + C * 0.08 + Math.sin(now / 250) * 2, 0, 7); g.fill(); }
        g.fillStyle = COLORS[k].c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.lineWidth = Math.max(2.5, C * 0.05); g.strokeStyle = '#4A3222'; g.stroke();
        g.fillStyle = 'rgba(255,246,223,.7)'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.45, r * 0.28, r * 0.13, -0.5, 0, 7); g.fill();
        g.fillStyle = COLORS[k].t; g.font = `${Math.round(C * 0.36)}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(LETTERS[k], x, y + 1);
      }
    });
  }
  raf = requestAnimationFrame(draw);
  document.fonts?.ready.then(() => { boardCv = null; });
  progress();
  window.__lk = { pairs, paths, geo: () => { const rc = cv.getBoundingClientRect(); return { x: rc.left + OX, y: rc.top + OY, C }; } };

  return {
    start() { active = true; stage.classList.remove('lk-hidden'); },
    snapshot: () => ({ score: nDone(), cleared: false }),
    stop() { active = false; drawing = -1; },
    destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
