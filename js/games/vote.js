// 🗳️ 다수결 게임: 둘 중 하나를 고르고, 반에서 더 많이 고른 쪽에 있으면 1점 (동점이면 모두 0점)
// - 6문제. 앞의 3문제는 5초 안에 빨리, 뒤의 3문제는 8초 동안 고민해서 고르기
// - 고르는 시간이 끝나면 반 전체 결과(몇 명씩 골랐는지)를 보여 줌
// - 선택은 mg_votes 에 바로 저장되고, 마지막 점수는 선생님 화면이 모든 선택을 모아 다시 계산함
// - 미리보기(통신 없음)에서는 가짜 친구들 선택으로 결과를 보여 줌
import { rng } from '../rng.js';

export const QUESTIONS = [
  { a: ['🍗', '후라이드 치킨'], b: ['🌶️', '양념 치킨'], ms: 5000 },
  { a: ['☀️', '여름'], b: ['⛄', '겨울'], ms: 5000 },
  { a: ['🐶', '강아지'], b: ['🐱', '고양이'], ms: 5000 },
  { a: ['⏳', '내가 언제 죽을지 알기'], b: ['❓', '내가 어떻게 죽을지 알기'], ms: 8000 },
  { a: ['👻', '투명인간 능력'], b: ['🌀', '순간이동 능력'], ms: 8000 },
  { a: ['🪥', '평생 샤워 안 하고 양치만 하기'], b: ['🚿', '평생 양치 안 하고 샤워만 하기'], ms: 8000 },
];
export const REVEAL_MS = 4000;
const FETCH_AT = 700, REFETCH_AT = 1900;
// 문제마다 [시작, 고르기 끝, 결과 끝] (ms)
export const TIMELINE = (() => { let t = 0; return QUESTIONS.map((q) => { const s = t; t += q.ms + REVEAL_MS; return [s, s + q.ms, t]; }); })();
export const TOTAL_MS = TIMELINE[TIMELINE.length - 1][2];

/** 문제별 다수 쪽 (0/1, 동점이나 아무도 안 고르면 -1) */
export const majority = ([n0, n1]) => (n0 === n1 ? -1 : n0 > n1 ? 0 : 1);

/** 모든 선택으로 학생별 점수 계산 (선생님 화면에서 사용). votes: [{player_id, q, pick}] */
export function scoreVotes(votes) {
  const cnt = QUESTIONS.map(() => [0, 0]);
  for (const v of votes) if (cnt[v.q]) cnt[v.q][v.pick]++;
  const maj = cnt.map(majority), score = new Map();
  for (const v of votes) {
    if (!score.has(v.player_id)) score.set(v.player_id, 0);
    if (maj[v.q] === v.pick) score.set(v.player_id, score.get(v.player_id) + 1);
  }
  return { cnt, maj, score };
}

const cardHTML = (side, [emo, txt]) => `<button type="button" class="vt-card ${side}" data-p="${side === 'a' ? 0 : 1}">
  <span class="vt-crown">👑</span><span class="vt-emo">${emo}</span><span class="vt-txt">${txt}</span>
  <span class="vt-mine">내 선택</span><span class="vt-bar"><i></i><b></b></span></button>`;

export default function create(stage, ctx) {
  const net = ctx.net;
  const key = ctx.storeKey && ctx.storeKey + '_vt';
  const picks = (key && JSON.parse(localStorage.getItem(key) || 'null')) || QUESTIONS.map(() => -1);
  const tallies = QUESTIONS.map(() => null);
  let qi = -1, phase = '', score = 0, raf = 0, active = false, dead = false;
  stage.classList.add('g-vote');
  stage.innerHTML = `<div class="vt-head"><span class="vt-no"></span><span class="vt-tag"></span></div>
    <div class="vt-q">둘 중 하나!</div>
    <div class="vt-cards"></div>
    <div class="vt-foot"></div>`;
  const $ = (s) => stage.querySelector(s);
  const cardsEl = $('.vt-cards'), footEl = $('.vt-foot');

  // 미리보기: 가짜 친구 24명의 선택 (문제마다 시드로 고정)
  function fakeTally(i) {
    const r = rng(ctx.seed + i * 977), n = 24, bias = 0.2 + r() * 0.6;
    const c = [0, 0]; for (let k = 0; k < n; k++) c[r() < bias ? 0 : 1]++;
    if (picks[i] >= 0) c[picks[i]]++;
    return c;
  }
  async function fetchTally(i) {
    try {
      const c = net ? await net.tally(i) : fakeTally(i);
      if (dead || qi !== i) return;
      tallies[i] = c; showReveal();
    } catch (e) { console.warn(e); }
  }

  function showQuestion() {
    const q = QUESTIONS[qi];
    stage.classList.remove('reveal');
    stage.classList.toggle('slow', q.ms > 5000);
    $('.vt-no').innerHTML = `질문 <b>${qi + 1}</b> / ${QUESTIONS.length}`;
    $('.vt-tag').textContent = q.ms > 5000 ? '🤔 8초 동안 잘 생각해요' : '⚡ 5초! 빨리 골라요';
    cardsEl.innerHTML = cardHTML('a', q.a) + '<span class="vt-vs">VS</span>' + cardHTML('b', q.b);
    cardsEl.classList.remove('in'); cardsEl.offsetWidth; cardsEl.classList.add('in');
    footEl.innerHTML = '';
    mark();
    ctx.sfx.pop();
  }
  function mark() {
    cardsEl.querySelectorAll('.vt-card').forEach((c) => c.classList.toggle('on', Number(c.dataset.p) === picks[qi]));
  }
  function showReveal() {
    stage.classList.add('reveal');
    const c = tallies[qi];
    if (!c) { footEl.innerHTML = '<span class="vt-wait">두구두구… 집계 중 🥁</span>'; return; }
    const tot = Math.max(1, c[0] + c[1]), m = majority(c);
    cardsEl.querySelectorAll('.vt-card').forEach((el) => {
      const p = Number(el.dataset.p);
      el.classList.toggle('win', m === p); el.classList.toggle('lose', m >= 0 && m !== p);
      el.querySelector('.vt-bar i').style.transform = `scaleX(${c[p] / tot})`;
      el.querySelector('.vt-bar b').textContent = `${c[p]}명`;
    });
    const mine = picks[qi];
    footEl.innerHTML = mine < 0 ? '<span class="vt-res none">⏰ 고르지 못했어요 · 0점</span>'
      : m < 0 ? '<span class="vt-res tie">😮 동점! 모두 0점</span>'
      : m === mine ? '<span class="vt-res ok">🎉 다수결 성공! +1점</span>' : '<span class="vt-res no">😢 소수 의견 · 0점</span>';
    ctx.setProgress(`⭐ ${score + (mine >= 0 && m === mine ? 1 : 0)}점`);
  }
  function settle(i) { // 결과가 끝날 때 점수 확정
    const c = tallies[i]; if (!c || picks[i] < 0) return;
    if (majority(c) === picks[i]) { score++; ctx.sfx.good(); }
    ctx.setProgress(`⭐ ${score}점`);
  }

  cardsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.vt-card'); if (!b || !active || phase !== 'ask') return;
    const p = Number(b.dataset.p); if (picks[qi] === p) return;
    picks[qi] = p; key && localStorage.setItem(key, JSON.stringify(picks));
    mark(); ctx.sfx.tap();
    net && net.vote(qi, p).catch((err) => console.warn(err));
  });

  function loop() {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (!active) return;
    const t = ctx.elapsed();
    if (t >= TOTAL_MS) { if (phase !== 'end') { phase = 'end'; settle(qi); active = false; ctx.finish({ score, cleared: false }); } return; }
    const i = TIMELINE.findIndex(([, , e]) => t < e), [, askEnd] = TIMELINE[i];
    if (i !== qi) { if (qi >= 0 && phase === 'reveal') settle(qi); qi = i; phase = 'ask'; showQuestion(); }
    if (phase === 'ask' && t >= askEnd) { phase = 'reveal'; showReveal(); ctx.sfx.bells(); }
    if (phase === 'reveal') {
      const r = t - askEnd;
      if (fetchTally.done !== `${qi}:1` && r >= FETCH_AT) { fetchTally.done = `${qi}:1`; fetchTally(qi); }
      if (fetchTally.done2 !== `${qi}:2` && r >= REFETCH_AT && net) { fetchTally.done2 = `${qi}:2`; fetchTally(qi); }
    }
  }

  ctx.setProgress('⭐ 0점');
  raf = requestAnimationFrame(loop);
  return {
    start() {
      active = true;
      // 새로고침으로 이어서 들어오면 지난 문제는 점수를 다시 세지 않고 선생님 화면 계산에 맡김
    },
    // 상단 시계: 지금 문제의 남은 시간
    timer(el) {
      const i = TIMELINE.findIndex(([, , e]) => el < e);
      if (i < 0) return { text: '끝!', frac: 0 };
      const [s, a] = TIMELINE[i];
      if (el < a) { const left = a - el; return { text: `⏱ ${Math.ceil(left / 1000)}초`, frac: left / (a - s), warn: left < 2000 }; }
      return { text: '결과!', frac: 0 };
    },
    snapshot: () => ({ score, cleared: false }),
    stop() { active = false; },
    destroy() { dead = true; cancelAnimationFrame(raf); },
  };
}
