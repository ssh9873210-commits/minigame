// 🃏 카드 맞추기: 카드 20장(망글곰 표정 10쌍)에서 같은 그림 짝을 모두 찾기
// - 처음 15초 동안 카드를 모두 보여 줌 → 뒤집은 뒤 두 장씩 열어 짝 찾기
// - 짝이 아니면 2초 동안 쉬기 (그동안 두 장이 열린 채로 보임)
// - 카드 배치는 학생마다 다름(기기에 시드 저장 → 새로고침해도 같은 배치). 빨리 다 찾을수록 높은 순위
// - 그림은 선생님이 준 망글곰 카드 10종·게임 화면 그림에서 잘라 씀 (img/pair)
import { rng, shuffle } from '../rng.js';
import { fmtTime } from '../scoring.js';

const PAIRS = 10, SHOW_MS = 15000, WAIT_MS = 2000;
const IMG = (k) => `img/pair/b${k + 1}.webp`;
const PAW = '<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="#A9784C"><ellipse cx="32" cy="41" rx="13" ry="11"/><ellipse cx="15" cy="28" rx="5.5" ry="7" transform="rotate(-20 15 28)"/><ellipse cx="25" cy="18" rx="5.5" ry="7.5" transform="rotate(-6 25 18)"/><ellipse cx="39" cy="18" rx="5.5" ry="7.5" transform="rotate(6 39 18)"/><ellipse cx="49" cy="28" rx="5.5" ry="7" transform="rotate(20 49 28)"/></g></svg>';

export function makeDeck(seed) {
  const r = rng(seed ^ 0x9a17);
  return shuffle(r, [...Array(PAIRS).keys(), ...Array(PAIRS).keys()]);
}

// 학생마다 다른 배치: 이 판의 저장 키가 있으면 기기에 시드를 저장해 새로고침해도 같은 배치
function mySeed(ctx) {
  const key = ctx.storeKey && ctx.storeKey + '_pr';
  const saved = key && Number(localStorage.getItem(key));
  if (saved) return saved;
  const s = (Math.random() * 2 ** 31) | 0 || 1;
  if (key) localStorage.setItem(key, String(s));
  return s;
}

export default function create(stage, ctx) {
  const deck = makeDeck(mySeed(ctx));
  stage.classList.add('g-pair');
  stage.innerHTML = `<div class="pr-msg" hidden><span></span><i></i></div>
    <div class="pr-board">${deck.map((k, i) => `<button class="pr-card up" data-i="${i}" aria-label="카드 ${i + 1}"><span class="in"><span class="back">${PAW}</span><span class="face"><img src="${IMG(k)}" alt="" draggable="false"></span></span></button>`).join('')}</div>`;
  const board = stage.querySelector('.pr-board'), cards = [...board.children];
  const msg = stage.querySelector('.pr-msg'), msgTx = msg.querySelector('span'), msgBar = msg.querySelector('i');

  let phase = 'wait', open = [], pairs = 0, lockUntil = 0, lockT = 0, raf = 0, gone = false;
  const done = new Set();
  const progress = () => ctx.setProgress(`짝 ${pairs} / ${PAIRS}`);

  // 크기: 가로 화면은 5×4, 세로 화면(휴대폰)은 4×5
  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    const land = W >= H * 0.95, cols = land ? 5 : 4, rows = land ? 4 : 5, ar = land ? 1.12 : 0.9;
    const gap = Math.max(6, Math.min(16, W * 0.012)), pad = gap * 1.4;
    const availW = W * (land ? 0.82 : 0.96) - pad * 2 - gap * (cols - 1);
    const availH = H - (land ? 96 : 84) - pad * 2 - gap * (rows - 1);
    const cw = Math.floor(Math.min(availW / cols, (availH / rows) * ar, 230));
    board.style.gridTemplateColumns = `repeat(${cols}, ${cw}px)`;
    board.style.gridAutoRows = `${Math.floor(cw / ar)}px`;
    board.style.gap = `${gap}px`; board.style.padding = `${pad}px`;
    stage.style.setProperty('--cw', `${cw}px`);
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  function say(text, frac) {
    msg.hidden = !text; msgTx.textContent = text || '';
    msg.classList.toggle('bar', frac != null);
    if (frac != null) msgBar.style.transform = `scaleX(${frac})`;
  }
  function tick() {
    if (gone) return;
    raf = requestAnimationFrame(tick);
    const t = ctx.elapsed();
    if (phase === 'show') {
      const left = SHOW_MS - t;
      if (left <= 0) {
        phase = 'play'; cards.forEach((c) => c.classList.remove('up')); ctx.sfx.go(); say('');
      } else {
        const s = Math.ceil(left / 1000);
        if (s !== lockT) { lockT = s; if (s <= 3) ctx.sfx.count(); }
        say(`👀 잘 기억하세요! ${s}초`, left / SHOW_MS);
      }
    } else if (phase === 'play' && lockUntil) {
      const left = lockUntil - t;
      if (left <= 0) {
        lockUntil = 0; say('');
        open.forEach((i) => cards[i].classList.remove('up', 'no')); open = [];
      } else say(`⏳ 틀렸어요! ${Math.ceil(left / 1000)}초 쉬어요`, left / WAIT_MS);
    }
  }

  function flip(i) {
    if (phase !== 'play' || lockUntil || done.has(i) || open.includes(i)) return;
    const c = cards[i]; c.classList.add('up'); open.push(i); ctx.sfx.tap();
    if (open.length < 2) return;
    const [a, b] = open;
    if (deck[a] === deck[b]) {
      done.add(a); done.add(b); open = [];
      setTimeout(() => { cards[a].classList.add('ok'); cards[b].classList.add('ok'); }, 250);
      pairs++; progress(); ctx.sfx.good();
      if (pairs >= PAIRS) { phase = 'end'; say('🎉 모두 찾았어요!'); ctx.finish({ score: PAIRS, cleared: true }); }
    } else {
      lockUntil = ctx.elapsed() + WAIT_MS;
      setTimeout(() => { if (open.includes(a)) { cards[a].classList.add('no'); cards[b].classList.add('no'); ctx.sfx.bad(); } }, 300);
    }
  }
  cards.forEach((c, i) => c.addEventListener('click', () => flip(i)));

  progress();
  raf = requestAnimationFrame(tick);
  window.__pair = { deck, flip, get pairs() { return pairs; }, get phase() { return phase; } };
  return {
    start() { phase = 'show'; },
    // 위쪽 시계: 카드를 보여 주는 15초는 따로 세고, 찾기 시간(제한 시간 - 15초)은 그다음부터 줄어듦
    timer(el) {
      const find = ctx.def.limitMs - SHOW_MS;
      if (el < SHOW_MS) return { text: '기억 ' + fmtTime(SHOW_MS - el).slice(0, -3), frac: 1 - el / SHOW_MS, warn: false };
      const left = Math.max(0, find - (el - SHOW_MS));
      return { text: fmtTime(left).slice(0, -3), frac: left / find, warn: left < 10000 };
    },
    snapshot: () => ({ score: pairs, cleared: false }),
    stop() {
      if (phase !== 'end') phase = 'end';
      say('');
      // 시간이 끝나면 못 찾은 카드도 펼쳐 보여 줌
      setTimeout(() => cards.forEach((c, i) => { if (!done.has(i)) c.classList.add('up', 'late'); }), 500);
    },
    destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
