// 🐻 누굴까 곰: 단서를 모두 만족하는 곰 한 마리를 30마리 중에서 찾기
// - 5문제. 단서는 2개 → 2개 → 3개 → 3개 → 4개로 늘어나고, 뒤로 갈수록 "~가 없어요" 같은 헷갈리는 단서가 섞임
// - 단서는 시드로 만들어 모든 학생이 같은 문제를 받음. 문제마다 곰 자리도 섞임 (같은 시드 → 모두 같은 배치)
// - 틀린 곰을 고르면 3초 동안 쉬기. 5문제를 빨리 다 맞힐수록 높은 순위
// - 그림: 선생님이 준 '누굴까 곰' 30마리 놀이판에서 잘라 씀 (img/who)
import { rng, shuffle, randInt } from '../rng.js';
import { BEARS, CLUES } from './whodata.js';

export const ROUNDS = [{ k: 2, hard: 0 }, { k: 2, hard: 0 }, { k: 3, hard: 1 }, { k: 3, hard: 1 }, { k: 4, hard: 2 }];
const WAIT_MS = 3000;
const IMG = (n) => `img/who/w${n}.webp`;

const matches = (ids) => BEARS.filter((b) => ids.every((c) => CLUES[c][2](b)));

/** 문제 만들기: 정답 곰 + 단서들 (단서를 모두 만족하는 곰은 딱 한 마리, 단서를 하나라도 빼면 여러 마리) */
export function makeRounds(seed) {
  const r = rng(seed ^ 0x51a7), used = new Set();
  return ROUNDS.map(({ k, hard }) => {
    for (let k2 = k; k2 >= 2; k2--) {
      for (let t = 0; t < 4000; t++) {
        const b = BEARS[randInt(r, BEARS.length)]; if (used.has(b.n)) continue;
        const groups = shuffle(r, [...new Set(CLUES.map((c) => c[0]))]).slice(0, k2);
        const ids = groups.map((g) => { const opts = CLUES.map((c, i) => [c, i]).filter(([c]) => c[0] === g && c[2](b)); return opts[randInt(r, opts.length)][1]; });
        if (ids.filter((i) => !CLUES[i][3]).length < Math.min(hard, k2 - 1)) continue; // 뒤쪽 문제는 헷갈리는 단서를 꼭 섞음
        if (matches(ids).length !== 1) continue;
        if (ids.some((_, j) => matches(ids.filter((__, x) => x !== j)).length === 1)) continue; // 필요 없는 단서 없음
        used.add(b.n);
        return { ans: b.n, clues: ids, order: shuffle(r, BEARS.map((x) => x.n)) };
      }
    }
    throw new Error('누굴까 곰: 문제를 만들지 못했어요');
  });
}

export default function create(stage, ctx) {
  const rounds = makeRounds(ctx.seed);
  stage.classList.add('g-who');
  stage.innerHTML = `<div class="wh-top"><div class="wh-no"></div><ol class="wh-clues"></ol><div class="wh-msg" hidden><span></span><i></i></div></div>
    <div class="wh-board"></div>`;
  const $ = (s) => stage.querySelector(s);
  const board = $('.wh-board'), cluesEl = $('.wh-clues'), msg = $('.wh-msg'), msgTx = msg.querySelector('span'), msgBar = msg.querySelector('i');
  let ri = -1, solved = 0, phase = 'wait', lockUntil = 0, raf = 0, gone = false;
  const progress = () => ctx.setProgress(`🐻 ${solved} / ${rounds.length}`);

  // 크기: 가로 화면은 6×5, 세로 화면(휴대폰)은 5×6
  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    const land = W >= H * 0.9, cols = land ? 6 : 5, rows = land ? 5 : 6, ar = 252 / 200;
    const gap = Math.max(4, Math.min(12, W * 0.009)), pad = gap;
    const top = $('.wh-top').offsetHeight + 14;
    const availW = Math.min(W - 16, 1240) - pad * 2 - gap * (cols - 1), availH = H - top - 12 - pad * 2 - gap * (rows - 1);
    const cw = Math.floor(Math.min(availW / cols, (availH / rows) * ar));
    board.style.gridTemplateColumns = `repeat(${cols}, ${cw}px)`;
    board.style.gridAutoRows = `${Math.floor(cw / ar)}px`;
    board.style.gap = `${gap}px`; board.style.padding = `${pad}px`;
  }
  const ro = new ResizeObserver(layout); ro.observe(stage);

  function say(text, frac) {
    msg.hidden = !text; msgTx.textContent = text || '';
    msg.classList.toggle('bar', frac != null);
    if (frac != null) msgBar.style.transform = `scaleX(${frac})`;
  }
  function showRound(i) {
    ri = i; const R = rounds[i];
    $('.wh-no').innerHTML = `문제 <b>${i + 1}</b> / ${rounds.length} <span>· 단서를 <b>모두</b> 만족하는 곰은?</span>`;
    cluesEl.innerHTML = R.clues.map((c) => `<li>${CLUES[c][1]}</li>`).join('');
    board.innerHTML = R.order.map((n, j) => `<button class="wh-card" data-n="${n}" style="animation-delay:${j * 12}ms"><img src="${IMG(n)}" alt="" draggable="false"></button>`).join('');
    board.classList.remove('in'); board.offsetWidth; board.classList.add('in');
    cluesEl.classList.remove('in'); cluesEl.offsetWidth; cluesEl.classList.add('in');
    layout(); ctx.sfx.pop();
  }
  function pick(btn) {
    if (phase !== 'play' || lockUntil) return;
    const n = Number(btn.dataset.n), R = rounds[ri];
    if (btn.classList.contains('no')) return;
    if (n === R.ans) {
      btn.classList.add('ok'); ctx.sfx.good(); solved++; progress(); phase = 'next';
      if (solved >= rounds.length) { phase = 'end'; say('🎉 모두 찾았어요!'); ctx.finish({ score: solved, cleared: true }); return; }
      say('⭕ 정답!');
      setTimeout(() => { if (gone || phase !== 'next') return; say(''); phase = 'play'; showRound(ri + 1); }, 900);
    } else {
      btn.classList.add('no'); ctx.sfx.bad();
      lockUntil = ctx.elapsed() + WAIT_MS; board.classList.add('lock');
    }
  }
  board.addEventListener('click', (e) => { const b = e.target.closest('.wh-card'); if (b) pick(b); });

  function tick() {
    if (gone) return;
    raf = requestAnimationFrame(tick);
    if (!lockUntil) return;
    const left = lockUntil - ctx.elapsed();
    if (left <= 0) { lockUntil = 0; say(''); board.classList.remove('lock'); }
    else say(`🙅 아니에요! ${Math.ceil(left / 1000)}초 쉬어요`, left / WAIT_MS);
  }

  progress(); showRound(0);
  raf = requestAnimationFrame(tick);
  window.__who = { rounds, pick: (n) => pick(board.querySelector(`[data-n="${n}"]`)), get ri() { return ri; }, get phase() { return phase; }, get solved() { return solved; } };
  return {
    start() { phase = 'play'; },
    snapshot: () => ({ score: solved, cleared: false }),
    stop() {
      if (phase === 'end') return;
      phase = 'end'; say('');
      // 시간이 끝나면 지금 문제의 정답 곰을 보여 줌
      const b = board.querySelector(`[data-n="${rounds[ri].ans}"]`); b && b.classList.add('ans');
    },
    destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
