// 🍯 꿀단지 나누기: 50·45·40·35·30·25점 단지 6개 중 하나를 몰래 골라, 같은 단지를 고른 사람끼리 점수를 나눠 가짐 (5라운드 합계)
// - 한 사람 몫 = 단지 점수 ÷ 고른 사람 수, 소수는 버림. 못 고르면 0점
// - 몇 명이 골랐는지는 학생·선생님 화면 어디에도 보여 주지 않음 (자기가 받은 점수만)
// - 학생 선택은 mg_votes 에 저장(pick = 단지 번호 0~5), 시간이 끝나면 선생님 화면이 집계해 방 상태(state.hy, state.hsc)로 알림
// - 미리보기(통신 없음)에서는 가짜 친구 31명과 함께 흐름을 보여 줌
import { rng } from '../rng.js';
import { GAMES } from './index.js';

export const JARS = [50, 45, 40, 35, 30, 25];
export const ROUNDS = 5, PICK_MS = 15000;
const DEMO_PICK = 10000, DEMO_SHOW = 4000;
export const DEMO_MS = ROUNDS * (DEMO_PICK + DEMO_SHOW);

/** 한 사람 몫: 소수는 버림 */
export const share = (jar, n) => Math.floor(JARS[jar] / Math.max(1, n));
/** 선택 목록 [[학생id, 단지번호], ...] → { 학생id: 이번 라운드 점수 } */
export function settle(picks) {
  const cnt = JARS.map(() => 0); picks.forEach(([, j]) => cnt[j]++);
  return Object.fromEntries(picks.map(([id, j]) => [id, share(j, cnt[j])]));
}

export const jarSVG = (v) => `<svg class="hn-svg" viewBox="0 0 100 104" aria-hidden="true">
  <path d="M20 30C6 44 5 82 22 95q28 8 56 0C95 82 94 44 80 30z" fill="#E9A23B" stroke="#4A3222" stroke-width="4" stroke-linejoin="round"/>
  <path d="M78 34C90 48 89 80 76 92q-7 2-14 2.6C80 80 82 52 70 32z" fill="#C97F27" opacity=".55"/>
  <path d="M19 44c-5 12-5 27-1 38" fill="none" stroke="#FFE3A0" stroke-width="5" stroke-linecap="round"/>
  <path d="M17 30h66v7c-3 0-4 9-8 9s-4-6-8-6-3 15-8 15-4-13-9-13-4 6-9 6-4-9-9-9-3 5-7 5-5-7-8-7z" fill="#FFD562" stroke="#4A3222" stroke-width="3" stroke-linejoin="round"/>
  <rect x="13" y="16" width="74" height="17" rx="8" fill="#F6C85F" stroke="#4A3222" stroke-width="4"/>
  <ellipse cx="50" cy="16" rx="31" ry="7" fill="#B96F1F" stroke="#4A3222" stroke-width="3.5"/><ellipse cx="50" cy="17" rx="24" ry="4" fill="#FFB52E"/>
  <circle cx="50" cy="71" r="20" fill="#FFF6DF" stroke="#4A3222" stroke-width="3"/>
  <text x="50" y="80" text-anchor="middle" font-family="Jua,sans-serif" font-size="26" fill="#4A3222">${v}</text></svg>`;

/** 학생 화면 (미리보기와 실제 게임이 함께 씀) */
function board(stage, onPick) {
  stage.classList.add('g-honey');
  stage.innerHTML = `<div class="hn-head"><span class="hn-no"></span><span class="hn-tip">같은 단지를 고른 친구끼리 점수를 나눠 가져요 🤫</span></div>
    <div class="hn-jars">${JARS.map((v, i) => `<button type="button" class="hn-jar" data-j="${i}" aria-label="${v}점 꿀단지">${jarSVG(v)}<span class="hn-pts">${v}점</span><span class="hn-mine">내 선택</span></button>`).join('')}</div>
    <div class="hn-foot"></div>`;
  const jars = [...stage.querySelectorAll('.hn-jar')], foot = stage.querySelector('.hn-foot');
  jars.forEach((b) => (b.onclick = () => onPick(Number(b.dataset.j))));
  const mark = (j) => jars.forEach((b, i) => b.classList.toggle('on', i === j));
  return {
    round(n, j) {
      stage.classList.remove('shut', 'reveal');
      stage.querySelector('.hn-no').innerHTML = `라운드 <b>${n}</b> / ${ROUNDS}`;
      mark(j); this.picked(j);
    },
    picked(j) { mark(j); foot.innerHTML = j >= 0 ? `<span class="hn-msg"><b>${JARS[j]}점</b> 단지를 골랐어요 · 시간 안에는 바꿀 수 있어요</span>` : '<span class="hn-msg">꿀단지를 하나 골라요!</span>'; },
    shut() { stage.classList.add('shut'); foot.innerHTML = '<span class="hn-msg wait">꿀을 나누는 중… 🐝</span>'; },
    reveal(j, gain) { // gain: 받은 점수, null 이면 못 고름
      stage.classList.add('shut', 'reveal'); mark(j);
      foot.innerHTML = j < 0 || gain == null ? '<span class="hn-msg none">⏰ 고르지 못했어요 · 0점</span>' : `<span class="hn-msg got">🍯 ${JARS[j]}점 단지에서 <b>+${gain}점</b>!</span>`;
    },
  };
}

/** 선택 저장: 한 번에 하나씩 보내고 항상 마지막 선택이 남게 함 (실패하면 다시 보냄) */
export function pickSender(B, isDead) {
  let sending = false, want = null;
  return async (row) => {
    want = row; if (sending) return; sending = true;
    let fail = 0;
    while (want && !isDead() && fail < 6) {
      const w = want;
      try { await B.vote(w); fail = 0; if (want === w) want = null; }
      catch (e) { console.warn(e); fail++; await new Promise((r) => setTimeout(r, 500)); }
    }
    sending = false;
  };
}

/** 실제 게임(학생): 방 상태가 바뀔 때마다 update(state) 를 불러 줌 */
export function liveHoney(root, { me, round, B, sfx }) {
  root.innerHTML = `<div class="hud"><span class="title">${GAMES.find((g) => g.id === 'honey').emoji} 꿀단지 나누기</span><span class="prog"></span><span class="timer"></span></div>
    <div class="tbar"><i></i></div><div class="stage"></div>`;
  const timerEl = root.querySelector('.timer'), progEl = root.querySelector('.prog'), barEl = root.querySelector('.tbar i');
  const base = `mg_hn_${me.room_code}_${round}`;
  let picks = {}; try { picks = JSON.parse(localStorage.getItem(base) || '{}'); } catch {}
  let hy = null, n = 0, t0 = 0, locked = true, shown = '', raf = 0, dead = false;

  const send = pickSender(B, () => dead);
  const ui = board(root.querySelector('.stage'), (j) => {
    if (!hy || locked || picks[n] === j) return;
    picks[n] = j; localStorage.setItem(base, JSON.stringify(picks));
    ui.picked(j); sfx.tap(); send({ room_code: me.room_code, round, player_id: me.id, q: n, pick: j });
  });
  function loop() {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (!hy || locked) return;
    const left = PICK_MS - (Date.now() - t0);
    timerEl.textContent = `⏱ ${Math.max(0, Math.ceil(left / 1000))}초`;
    timerEl.classList.toggle('warn', left < 4000);
    barEl.style.transform = `scaleX(${Math.max(0, left / PICK_MS)})`;
    if (left <= 0) { locked = true; timerEl.textContent = '마감!'; timerEl.classList.remove('warn'); ui.shut(); }
  }
  raf = requestAnimationFrame(loop);

  return {
    update(s) {
      const [total = 0, gain = null] = (s.hsc || {})[me.id] || [];
      progEl.textContent = `🍯 ${total}점`;
      hy = s.hy; if (!hy) return;
      if (hy.n !== n) { // 새 라운드
        n = hy.n; locked = false; shown = '';
        const tk = `${base}_t${n}`; t0 = Number(localStorage.getItem(tk)) || Date.now(); localStorage.setItem(tk, String(t0));
        ui.round(n, picks[n] ?? -1); sfx.pop();
      }
      if (hy.res && shown !== 'r' + n) { // 결과: 내가 받은 점수만
        shown = 'r' + n; locked = true;
        timerEl.textContent = '결과!'; timerEl.classList.remove('warn'); barEl.style.transform = 'scaleX(0)';
        ui.reveal(gain == null ? -1 : picks[n] ?? -1, gain); if (gain) sfx.good(); else sfx.bells();
      }
    },
    destroy() { dead = true; cancelAnimationFrame(raf); root.innerHTML = ''; },
  };
}

/** 미리보기 전용: 가짜 친구 31명과 5라운드 */
export default function create(stage, ctx) {
  let r = -1, phase = '', pick = -1, total = 0, raf = 0, active = false, dead = false;
  const LEN = DEMO_PICK + DEMO_SHOW;
  const ui = board(stage, (j) => { if (active && phase === 'pick') { pick = j; ui.picked(j); ctx.sfx.tap(); } });
  function gainOf(i) {
    if (pick < 0) return null;
    const g = rng(ctx.seed + i * 977), list = [['me', pick]];
    for (let k = 0; k < 31; k++) list.push(['f' + k, Math.floor(g() * JARS.length)]);
    return settle(list).me;
  }
  function loop() {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (!active) return;
    const t = ctx.elapsed(), i = Math.floor(t / LEN);
    if (i >= ROUNDS) { active = false; ctx.finish({ score: total, cleared: total > 0 }); return; }
    if (i !== r) { r = i; phase = 'pick'; pick = -1; ui.round(r + 1, -1); ctx.sfx.pop(); }
    if (phase === 'pick' && t - i * LEN >= DEMO_PICK) {
      phase = 'show'; const g = gainOf(i); total += g || 0; ui.reveal(pick, g); g ? ctx.sfx.good() : ctx.sfx.bells();
      ctx.setProgress(`🍯 ${total}점`);
    }
  }
  ui.round(1, -1); ctx.setProgress('🍯 0점');
  raf = requestAnimationFrame(loop);
  return {
    start() { active = true; },
    timer(el) {
      const left = DEMO_PICK - (el % LEN);
      return left > 0 && el < DEMO_MS ? { text: `⏱ ${Math.ceil(left / 1000)}초`, frac: left / DEMO_PICK, warn: left < 4000 } : { text: '결과!', frac: 0 };
    },
    snapshot: () => ({ score: total, cleared: total > 0 }),
    stop() { active = false; },
    destroy() { dead = true; cancelAnimationFrame(raf); },
  };
}
