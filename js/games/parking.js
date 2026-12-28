// 주차장 탈출: 6x6 주차장에서 차를 앞뒤로 밀어 빨간 차를 오른쪽 출구로 빼내기
import { rng, randInt, shuffle } from '../rng.js';
import { burst } from '../fx.js';
import { PARKING } from './parking-puzzles.js';

const N = 6, ROW = 2;

/** 자동차 그림 (사용자 제공 그림에서 잘라 낸 위에서 본 차). 가로·세로 그림을 따로 둠 */
const CAR2 = ['orange', 'lblue', 'taxi', 'icecream', 'ambulance', 'purple', 'green', 'blue'];
const CAR3 = ['truck', 'tanker'];
const carURL = (kind, h) => new URL(`../../img/cars/${kind}_${h ? 'h' : 'v'}.webp`, import.meta.url).href;
export function carHTML({ h, kind, flip }) {
  const t = flip ? 'rotate(180deg)' : 'none'; // 거울 뒤집기 대신 돌려서 글자(TAXI)가 뒤집히지 않게
  return `<img src="${carURL(kind, h)}" alt="" draggable="false" style="transform:${t}">`;
}
// 그림 미리 불러오기 (처음 움직일 때 깜빡이지 않게)
for (const k of ['hero', ...CAR2, ...CAR3]) for (const h of [true, false]) { const im = new Image(); im.src = carURL(k, h); }

export default function create(stage, ctx) {
  const r = rng(ctx.seed ^ 0x2545f491);
  const P = PARKING[randInt(r, PARKING.length)];
  const cars = P.cars.map((c, i) => ({ ...c, i, hero: i === 0 }));
  const init = cars.map((c) => (c.h ? c.c : c.r));
  let pos = init.slice(), history = [], moves = 0, active = false, won = false, S = 60, PAD = 10;
  // 차 종류: 같은 종류가 겹치지 않게 돌아가며
  const k2 = shuffle(r, CAR2.slice()), k3 = shuffle(r, CAR3.slice()); let a2 = 0, a3 = 0;
  cars.forEach((c) => {
    if (c.hero) { c.kind = 'hero'; c.flip = false; return; } // 곰이 탄 빨간 오픈카 (앞이 출구 쪽)
    c.kind = c.len === 3 ? k3[a3++ % k3.length] : k2[a2++ % k2.length];
    c.flip = randInt(r, 2) === 1;
  });
  stage.classList.add('g-park');
  stage.innerHTML = `<div class="pk-wrap"><div class="pk-board"><div class="pk-lot"></div><div class="pk-exit"><span>EXIT</span><b>➜</b></div></div></div>
    <div class="ws-tools"><button class="btn small gold">↩ 되돌리기</button><button class="btn small ghost">🔄 처음부터</button></div>`;
  const board = stage.querySelector('.pk-board'), lot = stage.querySelector('.pk-lot'), exitEl = stage.querySelector('.pk-exit');
  const [undoBtn, resetBtn] = stage.querySelectorAll('.ws-tools button');
  const els = cars.map((c) => {
    const el = document.createElement('div'); el.className = 'pk-car' + (c.hero ? ' hero' : '');
    el.innerHTML = carHTML(c); lot.appendChild(el);
    el.addEventListener('pointerdown', (e) => grab(e, c));
    return el;
  });

  function place(i, p = pos[i]) {
    const c = cars[i], el = els[i], ins = S * 0.012; // 그림 자체에 여백이 있어 조금만 띄움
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
    if (np !== p0) { history.push(pos.slice()); pos[i] = np; moves++; ctx.sfx.pop(); }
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
  undoBtn.onclick = () => { if (!active || won || drag || !history.length) return; pos = history.pop(); moves++; cars.forEach((_, i) => place(i)); ctx.sfx.tap(); };
  resetBtn.onclick = () => { if (!active || won || drag) return; history = []; pos = init.slice(); cars.forEach((_, i) => place(i)); ctx.sfx.tap(); };

  window.__pk = { cars, get pos() { return pos; }, moves: P.moves };
  return {
    start() { active = true; },
    snapshot: () => ({ score: 0, cleared: false }),
    stop() { active = false; drag = null; },
    destroy() { ro.disconnect(); },
  };
}
