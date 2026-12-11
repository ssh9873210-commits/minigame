// 보석 찾기: 5x5 칸을 하나씩 열어 힌트로 빨간 보석 3개를 찾기 (한 번 열면 7초 대기)
import { rng, randInt, shuffle } from '../rng.js';
import { burst } from '../fx.js';

const N = 5, COOL_MS = 7000, DIG_MS = 340;
const nb = (i) => { const r = Math.floor(i / N), c = i % N, out = []; if (r > 0) out.push(i - N); if (r < N - 1) out.push(i + N); if (c > 0) out.push(i - 1); if (c < N - 1) out.push(i + 1); return out; };

/** 배치 만들기: R 빨강 3, G 초록 3 (상하좌우 빨강 정확히 1), P 보라 1 (정확히 2), S 돌 */
export function makeBoard(seed) {
  const r = rng(seed ^ 0x9e3779b9);
  for (let t = 0; t < 5000; t++) {
    const cells = Array(25).fill('S');
    const reds = shuffle(r, [...Array(25).keys()]).slice(0, 3);
    reds.forEach((i) => (cells[i] = 'R'));
    const redN = (i) => nb(i).filter((j) => cells[j] === 'R').length;
    const free = [...Array(25).keys()].filter((i) => cells[i] !== 'R');
    const pc = free.filter((i) => redN(i) === 2);
    if (!pc.length) continue;
    const p = pc[randInt(r, pc.length)]; cells[p] = 'P';
    const gc = shuffle(r, free.filter((i) => i !== p && redN(i) === 1));
    if (gc.length < 3) continue;
    gc.slice(0, 3).forEach((i) => (cells[i] = 'G'));
    // 모든 빨간 보석 옆에 힌트 보석이 하나 이상 있어야 추리 가능
    if (!reds.every((i) => nb(i).some((j) => cells[j] === 'G' || cells[j] === 'P'))) continue;
    return cells;
  }
  throw new Error('board');
}

/** 보석 그림 (위에서 본 모양) */
export function gemSVG(kind) {
  if (kind === 'R') return `<svg viewBox="0 0 100 100"><polygon points="50,6 81,19 94,50 81,81 50,94 19,81 6,50 19,19" fill="#c8102e" stroke="#7a0618" stroke-width="3"/>
    <polygon points="50,24 68,32 76,50 68,68 50,76 32,68 24,50 32,32" fill="#ff4d5e"/>
    <path d="M50 6 L50 24 M81 19 L68 32 M94 50 L76 50 M81 81 L68 68 M50 94 L50 76 M19 81 L32 68 M6 50 L24 50 M19 19 L32 32" stroke="#7a0618" stroke-width="2"/>
    <polygon points="50,24 68,32 50,50 32,32" fill="#ff8a95"/><polygon points="32,32 50,50 24,50" fill="#ff6b78"/>
    <ellipse cx="40" cy="30" rx="9" ry="5" fill="#fff" opacity=".8" transform="rotate(-30 40 30)"/></svg>`;
  if (kind === 'G') return `<svg viewBox="0 0 100 100"><polygon points="28,10 72,10 88,26 88,74 72,90 28,90 12,74 12,26" fill="#0e8a4a" stroke="#065a2f" stroke-width="3"/>
    <polygon points="34,22 66,22 76,32 76,68 66,78 34,78 24,68 24,32" fill="#22c46c"/>
    <polygon points="40,34 60,34 64,38 64,62 60,66 40,66 36,62 36,38" fill="#5fe39a"/>
    <path d="M28 10 L34 22 M72 10 L66 22 M88 26 L76 32 M88 74 L76 68 M72 90 L66 78 M28 90 L34 78 M12 74 L24 68 M12 26 L24 32" stroke="#065a2f" stroke-width="2"/>
    <rect x="38" y="26" width="16" height="5" rx="2.5" fill="#fff" opacity=".75"/></svg>`;
  if (kind === 'P') return `<svg viewBox="0 0 100 100"><polygon points="50,5 90,28 90,72 50,95 10,72 10,28" fill="#6a1fb8" stroke="#3e0b75" stroke-width="3"/>
    <polygon points="50,22 74,36 74,64 50,78 26,64 26,36" fill="#9b4dff"/>
    <polygon points="50,22 74,36 50,50 26,36" fill="#c08bff"/>
    <path d="M50 5 L50 22 M90 28 L74 36 M90 72 L74 64 M50 95 L50 78 M10 72 L26 64 M10 28 L26 36" stroke="#3e0b75" stroke-width="2"/>
    <ellipse cx="42" cy="30" rx="8" ry="4" fill="#fff" opacity=".8" transform="rotate(-25 42 30)"/></svg>`;
  return `<svg viewBox="0 0 100 100"><path d="M18 62 Q14 40 30 30 Q40 16 58 22 Q80 22 84 44 Q92 62 76 74 Q60 86 38 80 Q20 78 18 62z" fill="#9aa0a8" stroke="#5f656d" stroke-width="3"/>
    <path d="M30 40 Q40 32 54 34" fill="none" stroke="#c9cdd2" stroke-width="5" stroke-linecap="round"/>
    <path d="M56 52 L64 60 L60 70 M40 58 L46 64" fill="none" stroke="#5f656d" stroke-width="2.5" stroke-linecap="round"/></svg>`;
}
const LABEL = { R: '빨강!', G: '1개', P: '2개', S: '꽝' };
const PEBBLES = '<i class="pb a"></i><i class="pb b"></i><i class="pb c"></i>';

/** 덮여 있는 바위 (모양 3가지, 내용과 무관) */
const ROCKS = [
  ['8,18 30,4 70,6 94,22 96,70 78,96 26,94 4,74', '30,4 70,6 60,40 34,36', '94,22 96,70 66,60 60,40 70,6', 'M34 36 L46 58 L40 74 M60 40 L66 60'],
  ['4,26 22,6 62,4 92,14 96,58 86,90 44,96 8,84', '22,6 62,4 56,34 26,30', '92,14 96,58 70,52 56,34 62,4', 'M26 30 L38 50 M56 34 L50 56 L58 72'],
  ['6,40 18,10 52,4 86,10 96,44 90,84 56,96 14,90', '18,10 52,4 48,32 20,38', '86,10 96,44 72,50 48,32 52,4', 'M20 38 L36 54 L30 70 M48 32 L58 54'],
];
function rockSVG(v) {
  const [o, top, side, cr] = ROCKS[v];
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="${o}" fill="#7b6650" stroke="#3f3022" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="${top}" fill="#9c8468"/><polygon points="${side}" fill="#6a5641"/>
    <path d="${cr}" fill="none" stroke="#3f3022" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="${70 - v * 12}" cy="${76 - v * 6}" r="3" fill="#5a4836"/><circle cx="${24 + v * 8}" cy="${62 + v * 4}" r="2.2" fill="#a8927a"/></svg>`;
}

function faceHTML(k) {
  const hint = k === 'G' || k === 'P';
  return `${PEBBLES}${gemSVG(k)}${hint ? '<i class="ar u"></i><i class="ar d"></i><i class="ar l"></i><i class="ar r"></i>' : ''}<em>${LABEL[k]}</em>`;
}

export default function create(stage, ctx) {
  const cells = makeBoard(ctx.seed);
  let active = false, found = 0, lockUntil = 0, opened = 0;
  stage.classList.add('g-gems');
  stage.innerHTML = `<div class="gm-lamp l"></div><div class="gm-lamp r"></div><div class="gm-top"><span class="gm-found">${'<b class="gm-slot"></b>'.repeat(3)}</span><span class="gm-cool"><i></i><span>⛏️ 곡괭이 준비 완료!</span></span></div>
    <div class="gm-grid">${cells.map((k, i) => `<button class="gm-cell" data-i="${i}"><span class="gm-cover" style="--fx:${(i * 5) % 4 < 2 ? 1 : -1};--fy:${(i * 3) % 5 < 3 ? 1 : -1}">${rockSVG((i * 7 + Math.floor(i / 5)) % 3)}</span><span class="gm-face k${k}">${faceHTML(k)}</span></button>`).join('')}</div>`;
  const grid = stage.querySelector('.gm-grid'), btns = [...grid.children], slots = [...stage.querySelectorAll('.gm-slot')];
  const coolEl = stage.querySelector('.gm-cool'), coolBar = coolEl.querySelector('i'), coolTxt = coolEl.querySelector('span');
  function layout() {
    const W = stage.clientWidth - 50, H = stage.clientHeight - 110;
    const s = Math.floor(Math.min(W, H, 640) / N) - 8;
    grid.style.gridTemplateColumns = `repeat(${N}, ${s}px)`;
    btns.forEach((b) => { b.style.width = b.style.height = s + 'px'; b.style.fontSize = Math.max(11, Math.floor(s * 0.17)) + 'px'; });
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  let raf = 0;
  function coolTick() {
    const left = lockUntil - performance.now();
    if (left <= 0 || !active) {
      grid.classList.remove('locked'); coolEl.classList.remove('wait');
      coolBar.style.transform = 'scaleX(0)'; coolTxt.textContent = active ? '⛏️ 곡괭이 준비 완료!' : '';
      if (active && opened) ctx.sfx.tap();
      return;
    }
    coolBar.style.transform = `scaleX(${left / COOL_MS})`;
    coolTxt.textContent = `😮‍💨 숨 고르는 중… ${Math.ceil(left / 1000)}초`;
    raf = requestAnimationFrame(coolTick);
  }
  function open(b) {
    const i = Number(b.dataset.i);
    if (!active || b.classList.contains('dug')) return;
    if (performance.now() < lockUntil) { coolEl.classList.remove('shake'); void coolEl.offsetWidth; coolEl.classList.add('shake'); return; }
    b.classList.add('dug'); opened++;
    const k = cells[i];
    dig(b, k);
    if (k === 'R') {
      found++;
      const slot = slots[found - 1]; setTimeout(() => slot.classList.add('on'), DIG_MS);
      ctx.setProgress(`💎 ${found} / 3`);
      if (found >= 3) { active = false; cancelAnimationFrame(raf); coolEl.classList.remove('wait'); coolTxt.textContent = '🎉 모두 찾았어요!'; setTimeout(revealAll, 900); ctx.finish({ score: 3, cleared: true }); return; }
    }
    lockUntil = performance.now() + COOL_MS;
    grid.classList.add('locked'); coolEl.classList.add('wait');
    cancelAnimationFrame(raf); coolTick();
  }
  // 곡괭이질 → 바위가 부서지며 보석 등장
  function dig(b, k) {
    const pick = document.createElement('span'); pick.className = 'gm-pick'; pick.textContent = '⛏️'; b.appendChild(pick);
    ctx.sfx.step(2); setTimeout(() => ctx.sfx.step(5), 170);
    setTimeout(() => {
      pick.remove(); b.classList.add('open');
      const rc = b.getBoundingClientRect(), gr = grid.getBoundingClientRect(), x = rc.left - gr.left + rc.width / 2, y = rc.top - gr.top + rc.height / 2;
      burst(grid, x, y, '#8a6f52', 14);
      if (k === 'R') { ctx.sfx.good(); burst(grid, x, y, '#ff4d5e', 18); }
      else if (k === 'S') ctx.sfx.pop();
      else { ctx.sfx.tap(); burst(grid, x, y, k === 'G' ? '#5fe39a' : '#c08bff', 10); }
    }, DIG_MS);
  }
  btns.forEach((b) => b.addEventListener('click', () => open(b)));
  function revealAll() { btns.forEach((b) => { if (!b.classList.contains('dug')) b.classList.add('dug', 'open', 'late'); }); }
  ctx.setProgress('💎 0 / 3');
  return {
    start() { active = true; coolTick(); },
    snapshot: () => ({ score: found, cleared: false }),
    stop() { active = false; cancelAnimationFrame(raf); grid.classList.remove('locked'); coolEl.classList.remove('wait'); coolTxt.textContent = ''; setTimeout(revealAll, 300); },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
