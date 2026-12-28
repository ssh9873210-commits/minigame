// 🗳️ 소수결 게임: 선생님이 낸 질문에 둘 중 하나를 고르고, 반에서 더 적게 고른 쪽이면 바로 +1점 (동점이거나 모두 같은 쪽이면 모두 0점)
// - 질문·선택지·제한 시간·질문 수는 선생님 화면에서 정함 (방 상태 state.vq 로 학생에게 전달)
// - 학생 선택은 mg_votes 에 저장, 시간이 끝나면 선생님 화면이 집계해서 소수 쪽 학생에게 올림픽 점수 +1
// - 미리보기(통신 없음)에서는 예시 질문 3개와 가짜 친구들 선택으로 흐름만 보여 줌
import { rng } from '../rng.js';
import { esc } from '../fx.js';
import { GAMES } from './index.js';
import { pickSender } from './honey.js';

// 미리보기 전용 예시 질문
const DEMO = [
  { q: '둘 중 하나!', a: ['', '후라이드 치킨'], b: ['', '양념 치킨'], ms: 5000 },
  { q: '둘 중 하나!', a: ['', '여름'], b: ['', '겨울'], ms: 5000 },
  { q: '둘 중 하나!', a: ['', '강아지'], b: ['', '고양이'], ms: 5000 },
];
const REVEAL_MS = 4000;
const TIMELINE = (() => { let t = 0; return DEMO.map((q) => { const s = t; t += q.ms + REVEAL_MS; return [s, s + q.ms, t]; }); })();
export const TOTAL_MS = TIMELINE[TIMELINE.length - 1][2];

/** 점수를 받는 쪽 = 소수 쪽 (0/1). 동점이거나, 모두 한쪽만 골랐거나(다른 쪽 0명), 아무도 안 고르면 -1 */
export const minority = ([n0, n1]) => (n0 === n1 || !n0 || !n1 ? -1 : n0 < n1 ? 0 : 1);
/** -1 인 까닭: 'none' 아무도 안 고름 · 'same' 모두 같은 쪽 · 'tie' 동점 */
export const noWinWhy = ([n0, n1]) => (!n0 && !n1 ? 'none' : !n0 || !n1 ? 'same' : 'tie');

/** 선생님이 입력한 질문 → 화면용 (글자는 모두 이스케이프) */
export const safeQ = (vq) => ({ q: esc(vq.q || '둘 중 하나!'), a: ['', esc(vq.a[1])], b: ['', esc(vq.b[1])], ms: vq.ms });

const cardHTML = (side, [emo, txt]) => `<button type="button" class="vt-card ${side}${emo ? '' : ' noemo'}" data-p="${side === 'a' ? 0 : 1}">
  <span class="vt-crown">👑</span>${emo ? `<span class="vt-emo">${emo}</span>` : ''}<span class="vt-txt">${txt}</span>
  <span class="vt-mine">내 선택</span><span class="vt-bar"><i></i><b></b></span></button>`;

/** 학생 화면 한 질문 그리기 도우미 (미리보기와 실제 게임이 함께 씀) */
function board(stage) {
  stage.classList.add('g-vote');
  stage.innerHTML = `<div class="vt-idle" hidden><img src="img/bear_yay.webp" alt=""><div class="vt-idle-msg"></div></div>
    <div class="vt-head"><span class="vt-no"></span><span class="vt-tag"></span></div>
    <div class="vt-q"></div>
    <div class="vt-cards"></div>
    <div class="vt-foot"></div>`;
  const $ = (s) => stage.querySelector(s);
  const cardsEl = $('.vt-cards'), footEl = $('.vt-foot');
  return {
    cardsEl,
    idle(msg) { stage.classList.add('idle'); stage.classList.remove('reveal'); $('.vt-idle').hidden = false; $('.vt-idle-msg').innerHTML = msg; },
    question(no, q) {
      stage.classList.remove('idle', 'reveal'); $('.vt-idle').hidden = true;
      $('.vt-no').innerHTML = no;
      $('.vt-tag').textContent = `⏱ ${q.ms / 1000}초 안에 골라요`;
      $('.vt-q').innerHTML = q.q;
      cardsEl.innerHTML = cardHTML('a', q.a) + '<span class="vt-vs">VS</span>' + cardHTML('b', q.b);
      cardsEl.classList.remove('in'); cardsEl.offsetWidth; cardsEl.classList.add('in');
      footEl.innerHTML = '';
    },
    mark(pick) { cardsEl.querySelectorAll('.vt-card').forEach((c) => c.classList.toggle('on', Number(c.dataset.p) === pick)); },
    closed() { stage.classList.add('reveal'); footEl.innerHTML = '<span class="vt-wait">두구두구… 집계 중 🥁</span>'; },
    /** 결과 공개. 내 선택이 소수 쪽이면 true */
    reveal(c, mine) {
      stage.classList.add('reveal');
      const tot = Math.max(1, c[0] + c[1]), m = minority(c);
      cardsEl.querySelectorAll('.vt-card').forEach((el) => {
        const p = Number(el.dataset.p);
        el.classList.toggle('win', m === p); el.classList.toggle('lose', m >= 0 && m !== p);
        el.querySelector('.vt-bar i').style.transform = `scaleX(${c[p] / tot})`;
        el.querySelector('.vt-bar b').textContent = `${c[p]}명`;
      });
      footEl.innerHTML = mine < 0 ? '<span class="vt-res none">⏰ 고르지 못했어요 · 0점</span>'
        : m < 0 ? (noWinWhy(c) === 'same' ? '<span class="vt-res tie">😮 모두 같은 쪽! 모두 0점</span>' : '<span class="vt-res tie">😮 동점! 모두 0점</span>')
        : m === mine ? '<span class="vt-res ok">🎉 소수결 성공! +1점</span>' : '<span class="vt-res no">😢 많은 쪽이었어요 · 0점</span>';
      return mine >= 0 && m === mine;
    },
  };
}

/** 실제 게임(학생): 방 상태가 바뀔 때마다 update(state) 를 불러 줌 */
export function liveVote(root, { me, round, B, sfx }) {
  root.innerHTML = `<div class="hud"><span class="title">${GAMES.find((g) => g.id === 'vote').emoji} 소수결 게임</span><span class="prog"></span><span class="timer">대기</span></div>
    <div class="tbar"><i></i></div><div class="stage"></div>`;
  const stage = root.querySelector('.stage'), timerEl = root.querySelector('.timer'), progEl = root.querySelector('.prog'), barEl = root.querySelector('.tbar i');
  const ui = board(stage);
  const base = `mg_vt_${me.room_code}_${round}`;
  let dead = false;
  const send = pickSender(B, () => dead);
  let picks = {}; try { picks = JSON.parse(localStorage.getItem(base) || '{}'); } catch {}
  let vq = null, n = 0, t0 = 0, locked = false, shown = '', raf = 0;

  ui.cardsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.vt-card'); if (!b || !vq || locked || vq.res) return;
    const p = Number(b.dataset.p); if (picks[n] === p) return;
    picks[n] = p; localStorage.setItem(base, JSON.stringify(picks));
    ui.mark(p); sfx.tap();
    send({ room_code: me.room_code, round, player_id: me.id, q: n, pick: p });
  });

  function loop() {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (!vq || vq.res || locked) return;
    const left = vq.ms - (Date.now() - t0);
    timerEl.textContent = `⏱ ${Math.max(0, Math.ceil(left / 1000))}초`;
    timerEl.classList.toggle('warn', left < 2000);
    barEl.style.transform = `scaleX(${Math.max(0, left / vq.ms)})`;
    if (left <= 0) { locked = true; timerEl.textContent = '마감!'; timerEl.classList.remove('warn'); ui.closed(); sfx.bells(); }
  }
  raf = requestAnimationFrame(loop);

  return {
    update(s) {
      const score = (s.vscore || {})[me.id] || 0;
      progEl.textContent = `⭐ ${score}점`;
      const q = s.vq;
      if (!q) {
        vq = null; if (shown !== 'idle') { shown = 'idle'; ui.idle('선생님이 질문을 준비하고 있어요 ✏️'); timerEl.textContent = '대기'; barEl.style.transform = 'scaleX(0)'; }
        return;
      }
      if (q.n !== n) { // 새 질문
        n = q.n; vq = q; locked = false;
        const tk = `${base}_t${n}`; t0 = Number(localStorage.getItem(tk)) || Date.now(); localStorage.setItem(tk, String(t0));
        ui.question(`질문 <b>${n}</b>`, safeQ(q)); ui.mark(picks[n] ?? -1); sfx.pop();
        shown = 'q' + n;
      }
      vq = q;
      if (q.res && shown !== 'r' + n) { // 결과 공개
        shown = 'r' + n; locked = true;
        timerEl.textContent = '결과!'; timerEl.classList.remove('warn'); barEl.style.transform = 'scaleX(0)';
        if (ui.reveal(q.res.cnt, picks[n] ?? -1)) sfx.good(); else sfx.bells();
      }
    },
    destroy() { dead = true; cancelAnimationFrame(raf); root.innerHTML = ''; },
  };
}

/** 미리보기 전용: 예시 질문 3개 + 가짜 친구 24명 */
export default function create(stage, ctx) {
  const ui = board(stage);
  const picks = DEMO.map(() => -1);
  let qi = -1, phase = '', score = 0, raf = 0, active = false, dead = false;
  function fakeTally(i) {
    const r = rng(ctx.seed + i * 977), c = [0, 0], bias = 0.2 + r() * 0.6;
    for (let k = 0; k < 24; k++) c[r() < bias ? 0 : 1]++;
    if (picks[i] >= 0) c[picks[i]]++;
    return c;
  }
  ui.cardsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.vt-card'); if (!b || !active || phase !== 'ask') return;
    picks[qi] = Number(b.dataset.p); ui.mark(picks[qi]); ctx.sfx.tap();
  });
  function loop() {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (!active) return;
    const t = ctx.elapsed();
    if (t >= TOTAL_MS) { if (phase !== 'end') { phase = 'end'; active = false; ctx.finish({ score, cleared: false }); } return; }
    const i = TIMELINE.findIndex(([, , e]) => t < e), [, askEnd] = TIMELINE[i];
    if (i !== qi) { qi = i; phase = 'ask'; ui.question(`질문 <b>${qi + 1}</b> · 예시`, DEMO[qi]); ctx.sfx.pop(); }
    if (phase === 'ask' && t >= askEnd) {
      phase = 'reveal';
      if (ui.reveal(fakeTally(qi), picks[qi])) { score++; ctx.sfx.good(); } else ctx.sfx.bells();
      ctx.setProgress(`⭐ ${score}점`);
    }
  }
  ctx.setProgress('⭐ 0점');
  raf = requestAnimationFrame(loop);
  return {
    start() { active = true; },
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
