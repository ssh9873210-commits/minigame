// 🐻 나쁜곰 잡기 (두더지 잡기처럼): 구멍 25개에서 나쁜곰·착한 망글곰이 튀어나옴
// - 나쁜곰을 때리면 +1점, 착한 망글곰을 때리면 -1점, 뒤로 갈수록 빨라짐
// - 나타나는 순서·자리·시간은 시드로 정해져 모든 학생이 같음
// - 그림은 선생님이 준 스프라이트 그림에서 잘라 씀 (img/bear), 배경은 게임 화면 그림에서 구멍·곰·UI를 지움
import { rng, randInt } from '../rng.js';

const IMG = (n) => `img/bear/${n}.webp`;
const N = 5, HOLES = N * N, LIMIT = 100000; // 제한 시간(1분 40초)에 맞춰 점점 빨라짐
const BG_W = 1344, BG_H = 756; // 배경 그림 크기 (가로 화면에서는 그림 속 빈터 자리에 구멍을 맞춤)
const COLS = [337, 503, 670, 842, 1008], ROWS = [280, 368, 456, 545, 637];
const HOLE_X = 0.5, HOLE_Y = 0.79; // 스프라이트 그림에서 구멍 가운데 위치 (비율)
const SPR_AR = 228 / 238; // 스프라이트 세로/가로
const STEP = 70; // 나타나기·들어가기 한 장면 시간
// 장면별 곰 머리 꼭대기 (스프라이트 위에서부터 비율) → 누를 수 있는 높이
const TOP = { in2: 0.43, in3: 0.17, in4: 0.1, in5: 0.03, out2: 0.35, out3: 0.43 };
const HIT = [[130, 'hit1'], [330, 'hit2'], [530, 'hit3'], [660, 'hit4'], [800, 'hit5']];

/** 곰이 나오는 일정 (시드): {t, i(구멍), bad, stay} */
export function makeSchedule(seed) {
  const r = rng(seed ^ 0xbea12), out = [], busy = Array(HOLES).fill(0);
  let t = 900;
  while (t < LIMIT - 400) {
    const p = t / LIMIT;
    const n = p > 0.3 && r() < 0.22 + p * 0.25 ? 2 : 1; // 뒤로 갈수록 가끔 두 마리 동시에
    for (let k = 0; k < n; k++) {
      const free = [...Array(HOLES).keys()].filter((i) => busy[i] <= t);
      if (!free.length) break;
      const i = free[randInt(r, free.length)];
      const stay = Math.round((1250 - 600 * p) * (0.85 + r() * 0.3));
      const bad = r() < 0.6;
      out.push({ t: Math.round(t), i, bad, stay });
      busy[i] = t + STEP * 3 + stay + STEP * 3 + 250;
    }
    t += (600 - 300 * p) * (0.7 + r() * 0.6); // 곰이 나오는 간격 (예전보다 20% 자주)
  }
  return out;
}

export default function create(stage, ctx) {
  const plan = makeSchedule(ctx.seed);
  stage.classList.add('g-bear');
  stage.innerHTML = `<div class="br-board">${[...Array(HOLES).keys()].map((i) => `<img class="br-h" data-i="${i}" src="${IMG('hole')}" alt="" draggable="false">`).join('')}</div><div class="br-fx"></div>`;
  const board = stage.querySelector('.br-board'), fx = stage.querySelector('.br-fx');
  const imgs = [...board.children];
  // 그림 미리 불러오기
  const names = ['hole'];
  for (const s of ['good', 'bad']) { for (const k of [2, 3, 4, 5]) names.push(`${s}_in${k}`); for (const k of [2, 3, 4]) names.push(`${s}_out${k}`); for (const k of [1, 2, 3, 4, 5]) names.push(`${s}_hit${k}`); }
  const pre = names.map((n) => { const im = new Image(); im.src = IMG(n); return im; });

  let active = false, gone = false, raf = 0, score = 0, next = 0, nGood = 0, nBad = 0;
  const live = Array(HOLES).fill(null); // {bad, t0, stay, hitAt, frame}
  const pos = []; // 구멍마다 {x, y(구멍 가운데), w, h}

  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    let w;
    if (W / H >= 1.15) { // 가로 화면: 배경 그림(cover)의 빈터 자리에 맞춤
      const k = Math.max(W / BG_W, H / BG_H), ox = (W - BG_W * k) / 2, oy = (H - BG_H * k) / 2;
      w = 168 * k;
      for (let i = 0; i < HOLES; i++) pos[i] = { x: ox + COLS[i % N] * k, y: oy + ROWS[Math.floor(i / N)] * k };
    } else { // 세로 화면: 화면 폭에 맞춘 판
      const sx = Math.min(W / 5.15, H / 5.6), sy = sx * 0.95;
      w = sx * 1.04;
      const gh = 4 * sy, y0 = H * 0.56 - gh / 2;
      for (let i = 0; i < HOLES; i++) pos[i] = { x: W / 2 + (i % N - 2) * sx, y: y0 + Math.floor(i / N) * sy };
    }
    let h = w * SPR_AR;
    // 아주 넓은(낮은) 화면: 배경을 꽉 채우면 아래 줄 구멍이 화면 밖으로 나감 → 구멍 판을 화면 안으로 줄이고 옮김
    {
      const top = Math.min(...pos.map((p) => p.y - h * HOLE_Y)), bot = Math.max(...pos.map((p) => p.y - h * HOLE_Y + h)), m = 6;
      if (bot - top > H - m * 2 || top < m || bot > H - m) {
        const f = Math.min(1, (H - m * 2) / (bot - top)), cy = (top + bot) / 2, cx = W / 2;
        for (const p of pos) { p.x = cx + (p.x - cx) * f; p.y = H / 2 + (p.y - cy) * f; }
        w *= f; h = w * SPR_AR;
      }
    }
    imgs.forEach((im, i) => {
      const p = pos[i]; p.w = w; p.h = h;
      im.style.cssText = `left:${(p.x - w * HOLE_X).toFixed(1)}px;top:${(p.y - h * HOLE_Y).toFixed(1)}px;width:${w.toFixed(1)}px;z-index:${Math.floor(i / N) + 1}`;
    });
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  // 지금 보여 줄 장면
  function frameOf(b, t) {
    const s = b.bad ? 'bad' : 'good';
    if (b.hitAt != null) { const e = t - b.hitAt; for (const [end, n] of HIT) if (e < end) return `${s}_${n}`; return null; }
    const e = t - b.t0;
    if (e < STEP) return `${s}_in2`;
    if (e < STEP * 2) return `${s}_in3`;
    if (e < STEP * 3 + 90) return `${s}_in4`;
    if (e < STEP * 3 + b.stay) return `${s}_in5`;
    const o = e - STEP * 3 - b.stay;
    if (o < STEP) return `${s}_out2`;
    if (o < STEP * 2) return `${s}_out3`;
    if (o < STEP * 3) return `${s}_out4`;
    return null;
  }
  function set(i, n) { const im = imgs[i]; if (im._n !== n) { im._n = n; im.src = IMG(n); } }

  function frame() {
    if (gone) return;
    raf = requestAnimationFrame(frame);
    if (!active) return;
    const t = ctx.elapsed();
    while (next < plan.length && plan[next].t <= t) {
      const e = plan[next++];
      if (!live[e.i]) live[e.i] = { bad: e.bad, t0: e.t, stay: e.stay, hitAt: null, frame: '' };
    }
    for (let i = 0; i < HOLES; i++) {
      const b = live[i]; if (!b) continue;
      const n = frameOf(b, t);
      if (!n) { live[i] = null; set(i, 'hole'); continue; }
      b.frame = n; set(i, n);
    }
  }

  // 누르기: 눌린 자리에 보이는 곰을 찾음 (앞줄 곰이 먼저)
  function whack(e) {
    if (!active) return;
    e.preventDefault();
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let hit = -1;
    for (let i = HOLES - 1; i >= 0; i--) {
      const b = live[i]; if (!b || b.hitAt != null) continue;
      const key = b.frame.split('_')[1], top = TOP[key]; if (top == null) continue;
      const p = pos[i], y0 = p.y - p.h * HOLE_Y + p.h * top - 6, y1 = p.y + p.h * 0.1;
      if (Math.abs(x - p.x) <= p.w * 0.34 && y >= y0 && y <= y1) { hit = i; break; }
    }
    if (hit < 0) { puff(x, y); ctx.sfx.tap(); return; }
    const b = live[hit]; b.hitAt = ctx.elapsed(); set(hit, `${b.bad ? 'bad' : 'good'}_hit1`);
    const p = pos[hit];
    if (b.bad) { score++; nBad++; ctx.sfx.good(); float('+1', true, p.x, p.y - p.h * 0.55); }
    else { score--; nGood++; ctx.sfx.bad(); float('-1', false, p.x, p.y - p.h * 0.55); stage.classList.remove('oops'); void stage.offsetWidth; stage.classList.add('oops'); }
    ctx.setProgress(`⭐ ${score}점`);
  }
  function float(text, good, x, y) {
    const f = document.createElement('div'); f.className = 'br-float ' + (good ? 'g' : 'b'); f.textContent = text;
    f.style.left = `${x}px`; f.style.top = `${y}px`; fx.appendChild(f); setTimeout(() => f.remove(), 800);
  }
  function puff(x, y) {
    const f = document.createElement('i'); f.className = 'br-puff'; f.style.left = `${x}px`; f.style.top = `${y}px`;
    fx.appendChild(f); setTimeout(() => f.remove(), 400);
  }
  stage.addEventListener('pointerdown', whack);

  ctx.setProgress('⭐ 0점');
  raf = requestAnimationFrame(frame);
  window.__bear = { plan, live, pos, get score() { return score; } };
  return {
    start() { active = true; },
    snapshot: () => ({ score, cleared: false }),
    stop() { active = false; },
    destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); pre.length = 0; },
  };
}
