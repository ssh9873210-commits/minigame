// 풍선 터트리기: 25개 풍선 (풍선 색 ≠ 적힌 글자). 문제에 맞는 풍선을 터트리기. 5라운드 × 10초, 라운드마다 정답 5개(총 25개), 맞으면 +1 / 틀리면 -1
import { rng, randInt, shuffle } from '../rng.js';
import { burst } from '../fx.js';

export const ROUNDS = 5, ROUND_MS = 10000, CLEAR_MS = 900;
const COLORS = [ // 곰 캐릭터 화풍: 채도를 낮춘 웜 파스텔 (c 풍선 · d 그림자 · t 글자색)
  { word: '빨강', adj: '빨간색', c: '#EC7D6B', d: '#C9604E', t: '#E0503D' },
  { word: '노랑', adj: '노란색', c: '#F7D064', d: '#DDAE3C', t: '#F2C030' },
  { word: '초록', adj: '초록색', c: '#8DB860', d: '#6C9443', t: '#6FAA3E' },
  { word: '파랑', adj: '파란색', c: '#7FA6DA', d: '#5F86BC', t: '#4F86D4' },
  { word: '보라', adj: '보라색', c: '#B08ED6', d: '#8C6AB6', t: '#9A6CCF' },
];
const NC = COLORS.length;

/** 라운드 문제 만들기 (같은 시드 → 모든 학생이 같은 문제)
 *  함정 풍선: 문제에 나온 색이 다른 곳(풍선 색·글자·글자 색)에 들어간 '비슷하지만 틀린' 풍선을 일부러 많이 넣음 */
export function makeRounds(seed) {
  const r = rng(seed ^ 0xba11),
    // 1 풍선 색 · 2 쓰인 글자 · 3 반대 문제(…이라고 쓰이지 않은 ○색 풍선) · 4 글자 색 · 5 글자 색+쓰인 글자
    types = ['color', 'word', 'not', 'ink', 'inkword'];
  return types.map((type) => {
    const tc = randInt(r, NC); let tw = randInt(r, NC - 1); if (tw >= tc) tw++;
    const q0 = { type, tc, tw, ti: tc };
    // 문제에 나온 색(hot)을 자주 쓰도록 치우친 무작위 → 함정이 많이 생김
    const hot = [tc, tw];
    const pick = (avoid) => {
      const pool = [...Array(NC).keys()].filter((k) => !avoid.includes(k));
      const h = pool.filter((k) => hot.includes(k));
      return h.length && r() < 0.45 ? h[randInt(r, h.length)] : pool[randInt(r, pool.length)];
    };
    for (;;) {
      const balloons = Array.from({ length: 25 }, () => { const c = pick([]); const w = pick([c]); const ink = pick([c, w]); return { c, w, ink }; });
      const q = { ...q0, balloons };
      const n = balloons.filter((b) => isTarget(q, b)).length, t = balloons.filter((b) => isTrap(q, b)).length;
      const lo = 5, hi = 5, minTrap = { color: 9, word: 9, not: 3, ink: 9, inkword: 7 }[type]; // 라운드마다 정답 풍선 정확히 5개
      if (n >= lo && n <= hi && t >= minTrap) return { ...q, targets: n, traps: t };
    }
  });
}
export function isTarget(q, b) {
  switch (q.type) {
    case 'color': return b.c === q.tc;
    case 'word': return b.w === q.tw;
    case 'not': return b.c === q.tc && b.w !== q.tw;
    case 'ink': return b.ink === q.ti;
    default: return b.ink === q.ti && b.w === q.tw; // inkword
  }
}
/** 함정 풍선: 정답은 아니지만 문제 속 색이 들어 있는 풍선 */
export function isTrap(q, b) {
  if (isTarget(q, b)) return false;
  switch (q.type) {
    case 'color': return b.w === q.tc || b.ink === q.tc;
    case 'word': return b.c === q.tw || b.ink === q.tw;
    case 'not': return b.c === q.tc && b.w === q.tw; // 정확히 '하지 말아야 할' 풍선
    case 'ink': return b.c === q.ti || b.w === q.ti;
    default: return b.w === q.tw || b.ink === q.ti || b.c === q.ti;
  }
}
export function questionHTML(q) {
  const C = (i) => `<b class="bl-k">${COLORS[i].adj}</b>`, W = (i) => `<b class="bl-k">'${COLORS[i].word}'</b>${COLORS[i].word === '보라' ? '라고' : '이라고'}`;
  if (q.type === 'color') return `${C(q.tc)} 풍선을 모두 터트리세요!`;
  if (q.type === 'word') return `${W(q.tw)} 쓰인 풍선을 모두 터트리세요!`;
  if (q.type === 'not') return `${W(q.tw)} 쓰이지 <b class="bl-not">않은</b> ${C(q.tc)} 풍선을 모두 터트리세요!`;
  if (q.type === 'ink') return `글자가 ${C(q.ti)}인 풍선을 모두 터트리세요!`;
  return `${C(q.ti)} 글자로 ${W(q.tw)} 쓰인 풍선을 모두 터트리세요!`;
}

function balloonSVG(col) {
  return `<svg viewBox="0 0 100 130" class="bl-svg"><path d="M50 106 Q44 116 52 122 Q58 127 51 130" stroke="#4A3222" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M50 4 C76 4 91 26 91 50 C91 76 72 98 50 101 C28 98 9 76 9 50 C9 26 24 4 50 4Z" fill="${col.c}"/>
    <path d="M78 20 C90 34 93 58 84 76 C76 92 62 99 50 101 C66 92 80 72 80 50 C80 38 79 28 78 20Z" fill="${col.d}" opacity=".45"/>
    <path d="M50 4 C76 4 91 26 91 50 C91 76 72 98 50 101 C28 98 9 76 9 50 C9 26 24 4 50 4Z" fill="url(#blGrain)" opacity=".5"/>
    <path d="M50 4 C76 4 91 26 91 50 C91 76 72 98 50 101 C28 98 9 76 9 50 C9 26 24 4 50 4Z" fill="none" stroke="#4A3222" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M44 100 Q50 97 56 100 L58 107 Q50 110 42 107Z" fill="${col.d}" stroke="#4A3222" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M26 30 Q30 18 42 14" stroke="#FFF6DF" stroke-width="6" fill="none" stroke-linecap="round" opacity=".85"/><circle cx="23" cy="40" r="3" fill="#FFF6DF" opacity=".85"/></svg>`;
}

export default function create(stage, ctx) {
  const rounds = makeRounds(ctx.seed);
  let score = 0, ri = -1, roundT0 = 0, phase = 'wait', popped = new Set(), found = 0, active = false, raf = 0, dead = false;
  stage.classList.add('g-balloon');
  stage.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><pattern id="blGrain" patternUnits="userSpaceOnUse" width="64" height="64"><image href="${new URL('../../img/grain.png', import.meta.url).href}" width="64" height="64"/></pattern></defs></svg><div class="bl-q"><span class="bl-r"></span><span class="bl-text"></span></div><div class="bl-grid"></div><div class="bl-intro" hidden></div>`;
  const qEl = stage.querySelector('.bl-text'), rEl = stage.querySelector('.bl-r'), grid = stage.querySelector('.bl-grid'), intro = stage.querySelector('.bl-intro');
  const cells = Array.from({ length: 25 }, (_, i) => {
    const b = document.createElement('button'); b.className = 'bl-b'; b.dataset.i = i;
    b.style.animationDelay = `${-((i * 37) % 30) / 10}s`;
    b.tabIndex = -1; // 눌러도 화면이 스크롤되지 않게
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); pop(i); });
    grid.appendChild(b); return b;
  });
  function layout() {
    const W = stage.clientWidth - 20, H = stage.clientHeight - stage.querySelector('.bl-q').offsetHeight - 40;
    const s = Math.floor(Math.min(W / 5, (H - 10) / 5 / 1.08, 150));
    grid.style.gridTemplateColumns = `repeat(5, ${s}px)`;
    cells.forEach((c) => { c.style.width = s + 'px'; c.style.height = Math.floor(s * 1.08) + 'px'; c.style.fontSize = Math.floor(s * 0.2) + 'px'; });
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();
  const progress = () => ctx.setProgress(`⭐ ${score}점`);

  function setRound(i, t0) {
    ri = i; roundT0 = t0; phase = 'play'; popped = new Set(); found = 0; intro.hidden = true;
    const q = rounds[i];
    rEl.textContent = `라운드 ${i + 1} / ${ROUNDS}`; qEl.innerHTML = questionHTML(q);
    // 새 라운드는 위쪽 문제 칸이 반짝이며 알려 줌 (가운데 팝업 없음)
    const qBox = stage.querySelector('.bl-q'); qBox.classList.remove('flash'); void qBox.offsetWidth; qBox.classList.add('flash');
    layout(); // 문제 글 길이에 맞춰 판 크기 다시 계산
    q.balloons.forEach((b, k) => {
      const el = cells[k]; el.className = 'bl-b'; el.disabled = false;
      el.innerHTML = `${balloonSVG(COLORS[b.c])}<span class="bl-w" style="color:${COLORS[b.ink].t}">${COLORS[b.w].word}</span>`;
    });
    ctx.sfx.go();
  }
  function pop(i) {
    if (!active || phase !== 'play' || popped.has(i)) return;
    const q = rounds[ri], b = q.balloons[i], el = cells[i], ok = isTarget(q, b);
    popped.add(i); score += ok ? 1 : -1; progress();
    const rc = el.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const x = rc.left - sr.left + rc.width / 2, y = rc.top - sr.top + rc.height * 0.4;
    burst(stage, x, y, COLORS[b.c].c, 14);
    const f = document.createElement('div'); f.className = 'bl-float ' + (ok ? 'ok' : 'bad'); f.textContent = ok ? '+1' : '-1';
    f.style.left = x + 'px'; f.style.top = y + 'px'; stage.appendChild(f); setTimeout(() => f.remove(), 800);
    el.classList.add(ok ? 'popped' : 'popped-bad'); el.disabled = true;
    if (ok) { ctx.sfx.pop(); found++; } else ctx.sfx.bad();
    if (found >= q.targets) { phase = 'clear'; roundT0 = ctx.elapsed(); intro.hidden = false; intro.innerHTML = '<div class="bl-ir">🎉 다 찾았어요!</div>'; ctx.sfx.good(); }
  }
  function endRound(el) {
    if (ri + 1 >= ROUNDS) { phase = 'done'; active = false; intro.hidden = false; intro.innerHTML = `<div class="bl-ir">🎈 끝!</div>`; ctx.finish({ score, cleared: false }); return; }
    setRound(ri + 1, el);
  }
  function loop() {
    if (dead) return;
    if (active) {
      const el = ctx.elapsed(), t = el - roundT0;
      if (phase === 'play' && t >= ROUND_MS) { // 시간 초과: 남은 정답 풍선 살짝 보여 주기
        phase = 'clear'; roundT0 = el; const q = rounds[ri];
        q.balloons.forEach((b, k) => { if (isTarget(q, b) && !popped.has(k)) cells[k].classList.add('missed'); cells[k].disabled = true; });
        intro.hidden = false; intro.innerHTML = '<div class="bl-ir small">⏰ 시간 끝!</div>';
      } else if (phase === 'clear' && t >= CLEAR_MS + (found >= rounds[ri].targets ? 0 : 700)) endRound(el);
    }
    if (phase !== 'done') raf = requestAnimationFrame(loop);
  }
  progress();
  window.__bl = { rounds, get ri() { return ri; }, get phase() { return phase; }, get score() { return score; } };
  return {
    start() { active = true; setRound(0, ctx.elapsed()); loop(); },
    timer(el) {
      if (phase === 'play') { const left = Math.max(0, ROUND_MS - (el - roundT0)); return { text: `${Math.ceil(left / 1000)}초`, frac: left / ROUND_MS, warn: left < 5000 }; }
      return { text: '…', frac: 0 };
    },
    snapshot: () => ({ score, cleared: false }),
    stop() { active = false; },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
