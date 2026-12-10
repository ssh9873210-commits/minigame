// 주차장 탈출: 6x6 주차장에서 차를 앞뒤로 밀어 빨간 차를 오른쪽 출구로 빼내기
import { rng, randInt, shuffle } from '../rng.js';
import { burst } from '../fx.js';
import { PARKING } from './parking-puzzles.js';

const N = 6, ROW = 2;

function mix(hex, t) { // 흰색과 섞기
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(v + (255 - v) * t);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function dark(hex, t) {
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(v * (1 - t));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** 위에서 본 자동차 (가로 그림, 앞=오른쪽). 세로 차는 회전 */
const W2 = ['sedan', 'compact', 'taxi', 'police', 'sports', 'jeep', 'van'];
const W3 = ['box', 'gift', 'bus', 'tanker'];
const BODY2 = { sedan: ['#7ec8e3', '#8bd17c', '#c79bf2', '#ff9fb2', '#9fb4ff'], compact: ['#ffa94d', '#6fd3c4', '#e7a6f0', '#b8e06a'], sports: ['#3d8bfd', '#ff8a3d', '#21b573'], jeep: ['#7d9a5b', '#c9a227', '#5f7a8a'], van: ['#f4f1ea', '#a7d8f0'] };
const BODY3 = { box: ['#4a90e2', '#2fb59a', '#9b6ad6'], gift: ['#2e9e5b', '#3d7bd9'], bus: ['#f2b632', '#3aa676'], tanker: ['#e07b39', '#5c6bc0'] };

function wheels(L, xs) { return xs.map((f) => `<rect x="${L * f - 13}" y="5" width="26" height="14" rx="6" fill="#2b2b33"/><rect x="${L * f - 13}" y="81" width="26" height="14" rx="6" fill="#2b2b33"/>`).join(''); }
function lights(L) {
  return `<rect x="${L - 14}" y="18" width="7" height="14" rx="3" fill="#fff6b0"/><rect x="${L - 14}" y="68" width="7" height="14" rx="3" fill="#fff6b0"/>
    <rect x="7" y="20" width="6" height="12" rx="3" fill="#ff5a5a"/><rect x="7" y="68" width="6" height="12" rx="3" fill="#ff5a5a"/>`;
}
const GL = '#cfeefc', GLD = '#9ccbe3';
function cabin(x, w, roof, ln, rx = 16) {
  return `<rect x="${x}" y="21" width="${w}" height="58" rx="${rx}" fill="${roof}" stroke="${ln}" stroke-width="3"/>
    <path d="M${x + w - 2} 25 q12 25 0 50" fill="none" stroke="${GLD}" stroke-width="9" stroke-linecap="round"/>
    <path d="M${x + 4} 28 q-8 22 0 44" fill="none" stroke="${GLD}" stroke-width="7" stroke-linecap="round"/>`;
}
function draw(kind, len, color, hero) {
  const L = len * 100, ln = dark(color, 0.3), roof = mix(color, 0.35);
  let s = `<rect x="10" y="17" width="${L - 20}" height="76" rx="24" fill="rgba(0,0,0,.22)"/>`;
  if (len === 2) {
    if (kind === 'compact') {
      s += wheels(L, [0.25, 0.75]) + `<rect x="8" y="12" width="${L - 16}" height="76" rx="38" fill="${color}" stroke="${ln}" stroke-width="4"/>
        <ellipse cx="${L * 0.47}" cy="50" rx="${L * 0.22}" ry="30" fill="${roof}" stroke="${ln}" stroke-width="3"/>
        <path d="M${L * 0.66} 30 q10 20 0 40" fill="none" stroke="${GLD}" stroke-width="9" stroke-linecap="round"/>
        <circle cx="${L - 22}" cy="26" r="6" fill="#fff6b0"/><circle cx="${L - 22}" cy="74" r="6" fill="#fff6b0"/>`;
    } else if (kind === 'jeep') {
      s += wheels(L, [0.22, 0.76]) + `<rect x="10" y="10" width="${L - 18}" height="80" rx="12" fill="${color}" stroke="${ln}" stroke-width="4"/>
        <rect x="${L * 0.2}" y="20" width="${L * 0.5}" height="60" rx="8" fill="${roof}" stroke="${ln}" stroke-width="3"/>
        ${[0, 1, 2, 3].map((k) => `<line x1="${L * 0.24 + k * L * 0.13}" y1="24" x2="${L * 0.24 + k * L * 0.13}" y2="76" stroke="${ln}" stroke-width="3"/>`).join('')}
        <rect x="${L * 0.7}" y="24" width="10" height="52" rx="4" fill="${GLD}"/>
        <circle cx="16" cy="50" r="15" fill="#2b2b33"/><circle cx="16" cy="50" r="7" fill="#777"/>` + lights(L);
    } else if (kind === 'van') {
      s += wheels(L, [0.22, 0.78]) + `<rect x="6" y="11" width="${L - 12}" height="78" rx="18" fill="${color}" stroke="${ln}" stroke-width="4"/>
        <rect x="14" y="20" width="${L * 0.66}" height="60" rx="10" fill="${mix(color, 0.5)}" stroke="${ln}" stroke-width="3"/>
        <rect x="${L * 0.3}" y="36" width="${L * 0.12}" height="28" rx="4" fill="${GL}"/>
        <path d="M${L * 0.73} 24 q14 26 0 52" fill="none" stroke="${GLD}" stroke-width="10" stroke-linecap="round"/>` + lights(L);
    } else {
      const c = kind === 'taxi' ? '#ffcc33' : kind === 'police' ? '#f5f7fb' : color, cl = dark(c, 0.3);
      s += wheels(L, [0.22, 0.75]) + `<rect x="6" y="12" width="${L - 12}" height="76" rx="${kind === 'sports' ? 34 : 26}" fill="${c}" stroke="${cl}" stroke-width="4"/>`;
      if (kind === 'police') s += `<rect x="${L * 0.24}" y="12" width="${L * 0.48}" height="76" fill="#27408b"/>`;
      if (kind === 'taxi') s += `${[0, 1, 2, 3, 4, 5, 6, 7].map((k) => `<rect x="${L * 0.2 + k * 12}" y="${k % 2 ? 12 : 18}" width="12" height="6" fill="#222"/><rect x="${L * 0.2 + k * 12}" y="${k % 2 ? 82 : 76}" width="12" height="6" fill="#222"/>`).join('')}`;
      if (kind === 'sports' || hero) s += `<rect x="10" y="40" width="${L - 20}" height="7" fill="#fff" opacity=".85"/><rect x="10" y="53" width="${L - 20}" height="7" fill="#fff" opacity=".85"/>`;
      if (kind === 'sports') s += cabin(L * 0.3, L * 0.3, mix(c, 0.3), cl, 20) + `<rect x="8" y="16" width="12" height="68" rx="4" fill="${cl}"/>`;
      else s += cabin(L * 0.27, L * 0.42, kind === 'police' ? '#e9edf6' : mix(c, 0.35), cl);
      if (kind === 'taxi') s += `<rect x="${L * 0.4}" y="38" width="${L * 0.15}" height="24" rx="4" fill="#fff" stroke="#222" stroke-width="2"/><text x="${L * 0.475}" y="55" font-size="13" font-weight="700" text-anchor="middle" fill="#222" font-family="sans-serif">TAXI</text>`;
      if (kind === 'police') s += `<rect x="${L * 0.43}" y="26" width="16" height="24" rx="3" fill="#ff3b3b"/><rect x="${L * 0.43}" y="50" width="16" height="24" rx="3" fill="#2f7bff"/>`;
      if (hero) s += `<path d="M${L * 0.48} 33 l5.5 11 12 1.5 -9 8 2.5 12 -11 -6 -11 6 2.5 -12 -9 -8 12 -1.5z" fill="#ffe14d" stroke="#d79b00" stroke-width="2.5" stroke-linejoin="round"/>`;
      s += lights(L);
    }
  } else {
    const cab = 70, bx = L - cab - 6; // 앞쪽 운전석
    const cabin3 = `<rect x="${bx + 4}" y="12" width="${cab - 2}" height="76" rx="18" fill="${color}" stroke="${ln}" stroke-width="4"/>
      <path d="M${L - 22} 22 q12 28 0 56" fill="none" stroke="${GLD}" stroke-width="10" stroke-linecap="round"/>
      <rect x="${bx + 12}" y="24" width="24" height="52" rx="8" fill="${roof}"/>`;
    if (kind === 'bus') {
      s += wheels(L, [0.15, 0.82]) + `<rect x="6" y="11" width="${L - 12}" height="78" rx="18" fill="${color}" stroke="${ln}" stroke-width="4"/>
        <rect x="16" y="21" width="${L - 62}" height="58" rx="10" fill="${roof}" stroke="${ln}" stroke-width="3"/>
        ${[0, 1, 2, 3, 4].map((k) => `<rect x="${24 + k * ((L - 78) / 5)}" y="13" width="${(L - 100) / 5}" height="7" rx="2" fill="${GLD}"/><rect x="${24 + k * ((L - 78) / 5)}" y="80" width="${(L - 100) / 5}" height="7" rx="2" fill="${GLD}"/>`).join('')}
        <rect x="${L * 0.38}" y="38" width="44" height="24" rx="5" fill="${mix(color, 0.6)}" stroke="${ln}" stroke-width="2"/>
        <path d="M${L - 30} 22 q12 28 0 56" fill="none" stroke="${GLD}" stroke-width="10" stroke-linecap="round"/>` + lights(L);
    } else if (kind === 'tanker') {
      s += wheels(L, [0.12, 0.32, 0.86]) + `<rect x="8" y="10" width="${bx - 6}" height="80" rx="40" fill="#cfd6df" stroke="#8a96a5" stroke-width="4"/>
        <rect x="16" y="22" width="${bx - 24}" height="10" rx="5" fill="#fff" opacity=".8"/>
        ${[0.33, 0.66].map((f) => `<line x1="${8 + (bx - 6) * f}" y1="12" x2="${8 + (bx - 6) * f}" y2="88" stroke="#8a96a5" stroke-width="3"/>`).join('')}
        <circle cx="${(bx + 2) / 2}" cy="50" r="10" fill="#aab4c0" stroke="#8a96a5" stroke-width="3"/>` + cabin3 + `<rect x="${L - 14}" y="18" width="7" height="14" rx="3" fill="#fff6b0"/><rect x="${L - 14}" y="68" width="7" height="14" rx="3" fill="#fff6b0"/>`;
    } else if (kind === 'gift') {
      const gifts = [['#ff5a5a', '#ffe14d'], ['#ffe14d', '#3aa676'], ['#7ec8e3', '#ff5a5a'], ['#c79bf2', '#fff']];
      s += wheels(L, [0.14, 0.34, 0.86]) + `<rect x="6" y="10" width="${bx}" height="80" rx="10" fill="${dark(color, 0.15)}" stroke="${ln}" stroke-width="4"/>
        <rect x="14" y="18" width="${bx - 16}" height="64" rx="6" fill="#a9794f"/>
        ${[[20, 22, 40, 30], [64, 22, 34, 30], [20, 54, 34, 24], [58, 54, 40, 24], [104, 30, 40, 42], [148, 24, 26, 26]].filter(([x, , w]) => x + w < bx + 2).map(([x, y, w, h], k) => {
          const [a, b] = gifts[k % 4];
          return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${a}" stroke="rgba(0,0,0,.2)" stroke-width="2"/><rect x="${x + w / 2 - 3}" y="${y}" width="6" height="${h}" fill="${b}"/><rect x="${x}" y="${y + h / 2 - 3}" width="${w}" height="6" fill="${b}"/>`;
        }).join('')}` + cabin3 + `<rect x="${L - 14}" y="18" width="7" height="14" rx="3" fill="#fff6b0"/><rect x="${L - 14}" y="68" width="7" height="14" rx="3" fill="#fff6b0"/>`;
    } else { // box truck
      s += wheels(L, [0.14, 0.34, 0.86]) + `<rect x="6" y="9" width="${bx + 2}" height="82" rx="8" fill="#f7f7f2" stroke="#a7a99f" stroke-width="4"/>
        ${[1, 2, 3, 4, 5].map((k) => `<line x1="${6 + k * (bx / 6)}" y1="12" x2="${6 + k * (bx / 6)}" y2="88" stroke="#dcdcd3" stroke-width="3"/>`).join('')}
        <rect x="6" y="42" width="${bx + 2}" height="16" fill="${color}"/>` + cabin3 + `<rect x="${L - 14}" y="18" width="7" height="14" rx="3" fill="#fff6b0"/><rect x="${L - 14}" y="68" width="7" height="14" rx="3" fill="#fff6b0"/>`;
    }
  }
  return s;
}
export function carSVG({ len, h, color, kind, hero, flip }) {
  const L = len * 100, body = draw(kind, len, color, hero);
  const g = flip ? `<g transform="translate(${L},0) scale(-1,1)">${body}</g>` : body;
  if (!h) return `<svg viewBox="0 0 100 ${L}" width="100%" height="100%"><g transform="translate(100,0) rotate(90)">${g}</g></svg>`;
  return `<svg viewBox="0 0 ${L} 100" width="100%" height="100%">${g}</svg>`;
}

export default function create(stage, ctx) {
  const r = rng(ctx.seed ^ 0x2545f491);
  const P = PARKING[randInt(r, PARKING.length)];
  const cars = P.cars.map((c, i) => ({ ...c, i, hero: i === 0 }));
  const init = cars.map((c) => (c.h ? c.c : c.r));
  let pos = init.slice(), history = [], moves = 0, active = false, won = false, S = 60, PAD = 10;
  // 차 종류: 같은 종류가 겹치지 않게 돌아가며
  const k2 = shuffle(r, W2.slice()), k3 = shuffle(r, W3.slice()); let a2 = 0, a3 = 0;
  const used = {};
  cars.forEach((c) => {
    if (c.hero) { c.kind = 'sedan'; c.color = '#ff3b4a'; c.flip = false; return; }
    c.kind = c.len === 3 ? k3[a3++ % k3.length] : k2[a2++ % k2.length];
    const pal = (c.len === 3 ? BODY3 : BODY2)[c.kind] || ['#ccc'];
    c.color = pal[(used[c.kind] = (used[c.kind] || 0) + 1) % pal.length];
    c.flip = randInt(r, 2) === 1;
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
