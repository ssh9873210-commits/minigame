// 🐻 곰 카드 찾기 (욕심 게임): 뒤집힌 카드 100장 = 곰 95장(선생님이 준 망글곰 93종 + 무작위 2종 한 번 더) + 폭탄 5장
// - 곰 카드를 뒤집을 때마다 +1점, 폭탄을 뒤집는 순간 그 기회는 끝 → 0점
// - '그만! 점수 지키기' 를 누르면 그때까지 점수로 그 기회가 끝. 시간이 다 되면 그때 점수 그대로
// - 기회는 2번 (제한 시간은 두 기회 합쳐서). 2번째 기회는 카드를 새로 섞음. 두 기회 중 높은 점수가 최종 점수
// - 카드 배치는 학생마다 다름 (옆 친구 화면을 보고 피할 수 없게). 기기에 시드·뒤집은 카드를 저장해서 새로고침해도 그대로
import { rng, shuffle } from '../rng.js';

export const N = 100, BOMBS = 5, COLS = 10, TRIES = 2;
const PAW = '<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="#A9784C"><ellipse cx="32" cy="41" rx="13" ry="11"/><ellipse cx="15" cy="28" rx="5.5" ry="7" transform="rotate(-20 15 28)"/><ellipse cx="25" cy="18" rx="5.5" ry="7.5" transform="rotate(-6 25 18)"/><ellipse cx="39" cy="18" rx="5.5" ry="7.5" transform="rotate(6 39 18)"/><ellipse cx="49" cy="28" rx="5.5" ry="7" transform="rotate(20 49 28)"/></g></svg>';
const BEAR_IMG = (k) => `img/bear93/b${k}.webp`; // 선생님이 준 망글곰 카드 93종 (번호는 지워서 씀)
export const BOMB = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M40 16q6-9 14-6" fill="none" stroke="#7A5232" stroke-width="3.5" stroke-linecap="round"/><g transform="translate(55 9)"><path d="M0-7 2-2 7-3 3 1 6 6 0 3-5 6-3 1-7-2-2-2z" fill="#FFB020" stroke="#C0620E" stroke-width="1.2" stroke-linejoin="round"/><circle r="1.8" fill="#FFF1A8"/></g><rect x="33" y="14" width="11" height="9" rx="2" transform="rotate(40 38 18)" fill="#5C6670" stroke="#1E2329" stroke-width="2.5"/><circle cx="29" cy="38" r="20" fill="#2F363D" stroke="#1E2329" stroke-width="3"/><circle cx="22" cy="31" r="6" fill="#fff" opacity=".28"/><circle cx="19.5" cy="28.5" r="2.4" fill="#fff" opacity=".6"/></svg>';

export function makeDeck(seed) {
  const r = rng(seed ^ 0x6b0b);
  // 0 = 폭탄, 1~93 = 곰 그림 번호. 곰 칸이 95개라 93종을 한 번씩 + 무작위 2종을 한 번 더
  const bears = [...Array(93).keys()].map((i) => i + 1), extra = shuffle(r, [...bears]).slice(0, N - BOMBS - 93);
  const deck = shuffle(r, [...Array(BOMBS).fill(0), ...bears, ...extra]);
  return deck;
}

function mySeed(ctx) {
  const key = ctx.storeKey && ctx.storeKey + '_gr_seed';
  const saved = key && Number(localStorage.getItem(key));
  if (saved) return saved;
  const s = (Math.random() * 2 ** 31) | 0 || 1;
  if (key) localStorage.setItem(key, String(s));
  return s;
}

export default function create(stage, ctx) {
  const seed = mySeed(ctx), saveKey = ctx.storeKey && ctx.storeKey + '_gr';
  stage.classList.add('g-greed');
  stage.innerHTML = `<div class="gr-top"><div class="gr-try"></div><div class="gr-score"><img src="${BEAR_IMG(1)}" alt=""><b>0</b>점</div>
      <div class="gr-info"></div><button class="btn gr-stop">✋ 그만! 점수 지키기</button></div>
    <div class="gr-board"></div>
    <div class="gr-msg" hidden></div>`;
  const $ = (s) => stage.querySelector(s);
  const board = $('.gr-board'), scoreEl = $('.gr-score b'), infoEl = $('.gr-info'), stopBtn = $('.gr-stop'), msgEl = $('.gr-msg'), tryEl = $('.gr-try');
  let phase = 'wait', score = 0, gone = false, attempt = 0, best = 0, deck = [], cards = [], nextT = 0;
  const results = []; // 끝난 기회들의 점수 (폭탄이면 0)
  const opened = new Set();
  // 기회마다 카드 배치를 새로 만듦 (2번째 기회는 새로 섞은 카드)
  function build(a) {
    attempt = a; deck = makeDeck(a ? (seed * 31 + 7919 * a) | 0 || 1 : seed); opened.clear(); score = 0;
    board.classList.remove('done');
    board.innerHTML = deck.map((v, i) => `<button class="gr-card" data-i="${i}"><span class="in"><span class="back">${PAW}</span><span class="face${v ? '' : ' bomb'}">${v ? `<img src="${BEAR_IMG(v)}" alt="" draggable="false" loading="lazy">` : BOMB}</span></span></button>`).join('');
    cards = [...board.children];
  }

  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    const top = $('.gr-top').offsetHeight + 16, gap = Math.max(3, Math.min(8, W * 0.006)), pad = gap + 6;
    const AR = 88 / 64; // 카드 비율 (그림과 같게)
    const cw = Math.floor(Math.min((Math.min(W - 12, 1200) - pad * 2 - gap * (COLS - 1)) / COLS, ((H - top - 10 - pad * 2 - gap * 9) / 10) * AR));
    board.style.gridTemplateColumns = `repeat(${COLS}, ${cw}px)`; board.style.gridAutoRows = `${Math.floor(cw / AR)}px`;
    board.style.gap = `${gap}px`; board.style.padding = `${pad}px`; stage.style.setProperty('--cw', cw + 'px');
  }
  const ro = new ResizeObserver(layout); ro.observe(stage);

  const left = () => N - opened.size, bombsLeft = () => BOMBS - [...opened].filter((i) => !deck[i]).length;
  function info() {
    scoreEl.textContent = score;
    tryEl.innerHTML = `<b>${attempt + 1}</b> / ${TRIES} 기회${results.length ? ` · 최고 <b>${best}</b>점` : ''}`;
    infoEl.innerHTML = `남은 카드 <b>${left()}</b>장 · 그중 폭탄 <b class="r">${bombsLeft()}</b>개`;
    ctx.setProgress(`🐻 ${Math.max(best, phase === 'play' ? score : 0)}점`);
  }
  const save = () => { if (saveKey) try { localStorage.setItem(saveKey, JSON.stringify({ a: attempt, r: results, o: [...opened] })); } catch {} };
  function say(t, bad) { msgEl.hidden = !t; msgEl.innerHTML = t || ''; msgEl.classList.toggle('bad', !!bad); }
  function revealBombs() { deck.forEach((v, i) => { if (!v && !opened.has(i)) cards[i].classList.add('up', 'peek'); }); }

  function flip(i, quiet = false) {
    if (opened.has(i)) return;
    opened.add(i); const c = cards[i]; c.classList.add('up');
    if (deck[i]) {
      score++; info();
      if (!quiet) { c.classList.add('pop'); ctx.sfx.step(score); if (score % 10 === 0) ctx.sfx.good(); }
      return;
    }
    // 폭탄
    c.classList.add('boom'); info();
    if (!quiet) { ctx.sfx.boom(); setTimeout(() => ctx.sfx.boom(), 90); setTimeout(() => ctx.sfx.bad(), 450); explode(c); }
    end('bomb');
  }
  // 큰 폭발: 화면 번쩍 → 폭탄 자리에서 불꽃·충격파·파편 → '펑!' 글자 → 화면 크게 흔들림
  function explode(card) {
    const sr = stage.getBoundingClientRect(), cr = card.getBoundingClientRect();
    const x = cr.left + cr.width / 2 - sr.left, y = cr.top + cr.height / 2 - sr.top;
    const fx = document.createElement('div'); fx.className = 'gr-boom';
    const bits = Array.from({ length: 18 }, (_, k) => { const a = (k / 18) * Math.PI * 2 + Math.random() * 0.3, d = 140 + Math.random() * 220; return `<i class="bit" style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--r:${Math.random() * 720 - 360}deg;--s:${0.6 + Math.random() * 0.9};animation-delay:${Math.random() * 60}ms"></i>`; }).join('');
    fx.innerHTML = `<div class="flash"></div><div class="at" style="left:${x}px;top:${y}px"><div class="ring"></div><div class="ring r2"></div><div class="fire"></div>${bits}</div><div class="word">펑!</div>`;
    stage.appendChild(fx);
    stage.classList.add('bigshake'); setTimeout(() => stage.classList.remove('bigshake'), 700);
    setTimeout(() => fx.classList.add('fade'), 1300);
  }
  // 최종 기록: 두 기회 중 높은 점수 (모두 폭탄이면 0점 = 💣)
  const finalRes = () => ({ score: best, cleared: best > 0 || results.some((v) => v >= 0) });
  function end(kind, quiet = false) {
    if (phase === 'end' || phase === 'between') return;
    const got = kind === 'bomb' ? 0 : score;
    if (kind !== 'time') { results.push(kind === 'bomb' ? -1 : got); best = Math.max(best, got); save(); }
    else best = Math.max(best, got);
    board.classList.add('done'); stopBtn.disabled = true;
    revealBombs();
    const last = kind === 'time' || attempt + 1 >= TRIES;
    phase = last ? 'end' : 'between'; info();
    const head = kind === 'bomb' ? `💣 펑! 폭탄이에요… 이번 기회는 <b>0점</b>${score ? ` (모은 곰 ${score}마리는 사라졌어요)` : ''}`
      : kind === 'stop' ? `✋ 멈췄어요! 곰 <b>${score}</b>마리 = <b>${score}점</b> 지켰어요` : `⏰ 시간 끝! 이번 기회 <b>${score}점</b>`;
    if (!quiet && kind === 'stop') ctx.sfx.win();
    if (!last) { // 2번째 기회로
      say(`${head}<br>🔄 카드를 새로 섞어서 <b>2번째 기회</b>! (높은 점수가 내 점수)`, kind === 'bomb');
      nextT = setTimeout(() => { if (gone || phase !== 'between') return; build(attempt + 1); save(); phase = 'play'; stopBtn.disabled = false; say(''); info(); layout(); ctx.sfx.go && ctx.sfx.go(); }, quiet ? 0 : 2200);
      return;
    }
    say(`${head}${TRIES > 1 ? `<br>🏅 최종 점수(두 기회 중 높은 점수): <b>${best}점</b>` : ''}`, kind === 'bomb' && best === 0);
    if (kind !== 'time') setTimeout(() => ctx.finish(finalRes()), 1600);
  }

  board.addEventListener('click', (e) => {
    const b = e.target.closest('.gr-card'); if (!b || phase !== 'play') return;
    flip(Number(b.dataset.i)); save();
  });
  stopBtn.addEventListener('click', () => { if (phase === 'play') end('stop'); });

  build(0); info(); layout();
  window.__greed = { get deck() { return deck; }, get score() { return score; }, get best() { return best; }, get attempt() { return attempt; }, get phase() { return phase; }, flip: (i) => { if (phase === 'play') { flip(i); save(); } }, stop: () => { if (phase === 'play') end('stop'); } };
  return {
    start() {
      phase = 'play';
      // 새로고침으로 돌아온 경우: 몇 번째 기회인지·끝난 기회 점수·뒤집었던 카드 그대로
      let prev = null; if (saveKey) try { prev = JSON.parse(localStorage.getItem(saveKey) || 'null'); } catch {}
      if (Array.isArray(prev)) prev = { a: 0, r: [], o: prev }; // 예전 저장 형식
      if (prev && prev.r) {
        results.push(...prev.r.slice(0, TRIES)); best = Math.max(0, ...results);
        if (results.length >= TRIES) { phase = 'end'; board.classList.add('done'); stopBtn.disabled = true; info(); say(`🏅 최종 점수: <b>${best}점</b>`); setTimeout(() => ctx.finish(finalRes()), 300); return; }
        if (results.length) { build(results.length); layout(); }
        if (prev.a === results.length) for (const i of prev.o || []) if (phase === 'play') flip(i, true); // 끝난 기회의 카드는 새 배치에 다시 뒤집지 않음
      }
      info();
    },
    snapshot: () => { const cur = phase === 'play' ? score : 0, b = Math.max(best, cur); return { score: b, cleared: b > 0 || phase === 'play' || results.some((v) => v >= 0) }; },
    stop() { clearTimeout(nextT); if (phase === 'play') end('time'); else if (phase === 'between') { phase = 'end'; say(`⏰ 시간 끝! 🏅 최종 점수: <b>${best}점</b>`); } },
    destroy() { gone = true; clearTimeout(nextT); ro.disconnect(); },
  };
}
