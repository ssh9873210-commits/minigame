// 주차장 탈출: 6x6 주차장에서 차를 앞뒤로 밀어 빨간 차를 오른쪽 출구로 빼내기
import { rng, randInt } from '../rng.js';
import { burst } from '../fx.js';
import { PARKING } from './parking-puzzles.js';

const N = 6, ROW = 2;
const COLORS = ['#7ec8e3', '#ffd166', '#8bd17c', '#c79bf2', '#ff9fb2', '#ffa94d', '#6fd3c4', '#9fb4ff', '#f6c28b', '#b8e06a', '#e7a6f0', '#89d3ff'];
const TRUCKS = ['#4a90e2', '#f2b632', '#2fb59a', '#9b6ad6'];

function mix(hex, t) { // 흰색과 섞기
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(v + (255 - v) * t);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function dark(hex, t) {
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(v * (1 - t));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** 위에서 본 귀여운 자동차 (가로 그림, 앞=오른쪽). 세로 차는 회전 */
export function carSVG({ len, h, color, hero, flip }) {
  const L = len * 100, ln = dark(color, 0.35), roof = mix(color, 0.4), glass = '#d8f3ff';
  let body = `
    <rect x="10" y="18" width="${L - 20}" height="76" rx="30" fill="rgba(0,0,0,.22)"/>
    ${[0.2, 0.74].map((f) => `<rect x="${L * f - 13}" y="5" width="26" height="14" rx="6" fill="#33333d"/><rect x="${L * f - 13}" y="81" width="26" height="14" rx="6" fill="#33333d"/>`).join('')}
    <rect x="6" y="11" width="${L - 12}" height="78" rx="30" fill="${color}" stroke="${ln}" stroke-width="4"/>
    <rect x="22" y="18" width="${L - 56}" height="9" rx="4.5" fill="#fff" opacity=".4"/>`;
  if (len === 2) {
    body += `<rect x="${L * 0.24}" y="23" width="${L * 0.42}" height="54" rx="18" fill="${roof}" stroke="${ln}" stroke-width="3"/>
      <rect x="${L * 0.58}" y="27" width="${L * 0.07}" height="46" rx="6" fill="${glass}"/>
      <rect x="${L * 0.26}" y="29" width="${L * 0.05}" height="42" rx="5" fill="${glass}"/>`;
  } else {
    body += `<rect x="22" y="22" width="${L - 92}" height="56" rx="16" fill="${roof}" stroke="${ln}" stroke-width="3"/>
      ${[0, 1, 2, 3].map((k) => `<rect x="${34 + k * ((L - 120) / 4)}" y="30" width="${(L - 140) / 4}" height="40" rx="8" fill="${glass}"/>`).join('')}
      <rect x="${L - 66}" y="27" width="10" height="46" rx="5" fill="${glass}"/>`;
  }
  if (hero) body += `<path d="M${L * 0.45} 34 l5.5 11 12 1.5 -9 8 2.5 12 -11 -6 -11 6 2.5 -12 -9 -8 12 -1.5z" fill="#ffe14d" stroke="#d79b00" stroke-width="2.5" stroke-linejoin="round"/>`;
  // 얼굴 (앞쪽)
  const ex = L - 36;
  body += `
    <ellipse cx="${L - 22}" cy="28" rx="7" ry="5" fill="#ff8fa3" opacity=".75"/><ellipse cx="${L - 22}" cy="72" rx="7" ry="5" fill="#ff8fa3" opacity=".75"/>
    <circle cx="${ex}" cy="38" r="9" fill="#fff"/><circle cx="${ex}" cy="62" r="9" fill="#fff"/>
    <circle cx="${ex + 3}" cy="38" r="5.5" fill="#26262e"/><circle cx="${ex + 3}" cy="62" r="5.5" fill="#26262e"/>
    <circle cx="${ex + 4.5}" cy="35.5" r="2" fill="#fff"/><circle cx="${ex + 4.5}" cy="59.5" r="2" fill="#fff"/>
    <path d="M${L - 20} 43 Q${L - 11} 50 ${L - 20} 57" fill="none" stroke="#26262e" stroke-width="3.5" stroke-linecap="round"/>`;
  let g = flip ? `<g transform="translate(${L},0) scale(-1,1)">${body}</g>` : body;
  if (!h) return `<svg viewBox="0 0 100 ${L}" width="100%" height="100%"><g transform="translate(100,0) rotate(90)">${g}</g></svg>`;
  return `<svg viewBox="0 0 ${L} 100" width="100%" height="100%">${g}</svg>`;
}

export default function create(stage, ctx) {
  const r = rng(ctx.seed ^ 0x2545f491);
  const P = PARKING[randInt(r, PARKING.length)];
  const cars = P.cars.map((c, i) => ({ ...c, i, hero: i === 0 }));
  const init = cars.map((c) => (c.h ? c.c : c.r));
  let pos = init.slice(), history = [], moves = 0, active = false, won = false, S = 60, PAD = 10;
  let ci = 0, ti = 0;
  cars.forEach((c) => {
    c.color = c.hero ? '#ff4d5a' : c.len === 3 ? TRUCKS[ti++ % TRUCKS.length] : COLORS[ci++ % COLORS.length];
    c.flip = !c.hero && randInt(r, 2) === 1;
  });

  stage.classList.add('g-park');
  stage.innerHTML = `<div class="pk-wrap"><div class="pk-board"><div class="pk-lot"></div><div class="pk-exit"><span>EXIT</span><b>➜</b></div></div></div>
    <div class="ws-tools"><button class="btn small gold">↩ 되돌리기</button><button class="btn small ghost">🔄 처음부터</button></div>`;
  const board = stage.querySelector('.pk-board'), lot = stage.querySelector('.pk-lot'), exitEl = stage.querySelector('.pk-exit');
  const [undoBtn, resetBtn] = stage.querySelectorAll('.ws-tools button');
  const els = cars.map((c) => {
    const el = document.createElement('div'); el.className = 'pk-car' + (c.hero ? ' hero' : '');
    el.innerHTML = carSVG(c); lot.appendChild(el);
    el.addEventListener('pointerdown', (e) => grab(e, c));
    return el;
  });

  function place(i, p = pos[i]) {
    const c = cars[i], el = els[i], ins = S * 0.035;
    const x = c.h ? p * S : c.c * S, y = c.h ? c.r * S : p * S;
    el.style.left = x + ins + 'px'; el.style.top = y + ins + 'px';
    el.style.width = (c.h ? c.len * S : S) - ins * 2 + 'px'; el.style.height = (c.h ? S : c.len * S) - ins * 2 + 'px';
  }
  function layout() {
    const W = stage.clientWidth - 24, H = stage.clientHeight - 70;
    S = Math.max(34, Math.floor(Math.min(W / (N + 0.4 + 1.1), H / (N + 0.4), 104)));
    PAD = Math.round(S * 0.2);
    board.style.width = board.style.height = N * S + PAD * 2 + 'px';
    board.style.setProperty('--s', S + 'px'); board.style.setProperty('--pad', PAD + 'px');
    lot.style.left = lot.style.top = PAD + 'px'; lot.style.width = lot.style.height = N * S + 'px';
    exitEl.style.top = PAD + ROW * S + 'px'; exitEl.style.height = S + 'px'; exitEl.style.width = S * 1.05 + 'px';
    stage.querySelector('.pk-wrap').style.paddingRight = S * 1.05 + 'px';
    cars.forEach((_, i) => place(i));
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  function grid(skip) {
    const g = new Int8Array(36).fill(-1);
    cars.forEach((c, i) => { if (i === skip) return; for (let k = 0; k < c.len; k++) g[(c.h ? c.r : pos[i] + k) * 6 + (c.h ? pos[i] + k : c.c)] = i; });
    return g;
  }
  let drag = null;
  function grab(e, c) {
    if (!active || won || drag) return;
    e.preventDefault();
    const i = c.i, g = grid(i), cell = (p) => (c.h ? c.r * 6 + p : p * 6 + c.c);
    let lo = pos[i], hi = pos[i];
    while (lo - 1 >= 0 && g[cell(lo - 1)] < 0) lo--;
    while (hi + c.len < N && g[cell(hi + c.len)] < 0) hi++;
    drag = { i, c, lo, hi, p0: pos[i], start: c.h ? e.clientX : e.clientY, id: e.pointerId, cur: pos[i] };
    els[i].setPointerCapture(e.pointerId); els[i].classList.add('drag');
    ctx.sfx.tap();
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = ((drag.c.h ? e.clientX : e.clientY) - drag.start) / S;
    drag.cur = Math.max(drag.lo, Math.min(drag.hi, drag.p0 + d));
    place(drag.i, drag.cur);
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { i, c, p0 } = drag, np = Math.round(drag.cur);
    els[i].classList.remove('drag'); drag = null;
    if (np !== p0) { history.push(pos.slice()); pos[i] = np; moves++; ctx.setProgress(`이동 ${moves}번`); ctx.sfx.pop(); }
    place(i);
    if (c.hero && pos[0] === N - 2) win();
  }
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);

  function win() {
    won = true; active = false;
    const el = els[0];
    el.classList.add('out');
    setTimeout(() => { el.style.left = parseFloat(el.style.left) + S * 3.2 + 'px'; }, 30);
    setTimeout(() => {
      const br = board.getBoundingClientRect(), er = exitEl.getBoundingClientRect();
      burst(board, er.left - br.left + er.width / 2, er.top - br.top + er.height / 2, '#ffd54f', 24);
      ctx.finish({ score: moves, cleared: true });
    }, 650);
  }
  undoBtn.onclick = () => { if (!active || won || drag || !history.length) return; pos = history.pop(); moves++; ctx.setProgress(`이동 ${moves}번`); cars.forEach((_, i) => place(i)); ctx.sfx.tap(); };
  resetBtn.onclick = () => { if (!active || won || drag) return; history = []; pos = init.slice(); cars.forEach((_, i) => place(i)); ctx.sfx.tap(); };

  ctx.setProgress('이동 0번');
  window.__pk = { cars, get pos() { return pos; }, moves: P.moves };
  return {
    start() { active = true; },
    snapshot: () => ({ score: 0, cleared: false }),
    stop() { active = false; drag = null; },
    destroy() { ro.disconnect(); },
  };
}
