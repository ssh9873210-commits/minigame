// 🤝 합체! 목표 숫자: 네 팀이 각자 숫자 카드 한 장을 몰래 골라, 팀 합계가 목표에 가장 가까운 팀만 +2점 (3라운드)
// - 팀은 시작할 때 자동으로 나눔(state.tt = { 학생id: [팀, 이름] }). 중간에 들어온 학생은 다음 라운드부터 인원이 적은 팀으로
// - 목표는 팀 인원에 맞춰 정하고, '목표 ÷ 인원'과 똑같은 카드는 넣지 않음(모두 같은 카드를 골라 맞히는 방법을 막음)
// - 시간 안에 못 고른 학생은 카드가 자동으로 나감. 선택은 mg_votes(pick = 카드 번호 0~5), 집계는 선생님 화면
import { rng } from '../rng.js';
import { esc } from '../fx.js';
import { GAMES } from './index.js';
import { pickSender } from './honey.js';

export const TEAMS = [{ n: '빨강 팀', c: 'r', e: '🍓' }, { n: '노랑 팀', c: 'y', e: '🍋' }, { n: '초록 팀', c: 'g', e: '🥝' }, { n: '파랑 팀', c: 'b', e: '🫐' }];
export const T_ROUNDS = 3, T_PICK_MS = 15000, WIN_PTS = 2;
const PER = [[6, 8], [10, 12.5], [14, 17]]; // 라운드마다 한 사람 몫(목표 ÷ 인원)의 범위

/** 학생을 네 팀으로 나눔. 이미 팀이 있는 학생은 그대로, 새 학생은 인원이 가장 적은 팀으로 */
export function assignTeams(players, old = {}, rand = Math.random) {
  const tt = {}, cnt = TEAMS.map(() => 0), fresh = [];
  for (const p of players) { const t = old[p.id]; if (t) { tt[p.id] = [t[0], p.nickname]; cnt[t[0]]++; } else fresh.push(p); }
  for (let i = fresh.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [fresh[i], fresh[j]] = [fresh[j], fresh[i]]; }
  for (const p of fresh) { const t = cnt.indexOf(Math.min(...cnt)); tt[p.id] = [t, p.nickname]; cnt[t]++; }
  return tt;
}
export const teamSizes = (tt) => TEAMS.map((_, t) => Object.values(tt).filter((x) => x[0] === t).length);

/** 라운드 n(1~3)의 목표 숫자와 카드 6장 */
export function makeRound(n, sizes, rand = Math.random) {
  const s = sizes.filter((x) => x > 0), avg = s.reduce((a, b) => a + b, 0) / s.length, [lo, hi] = PER[n - 1];
  for (let tryN = 0; ; tryN++) {
    const per = lo + rand() * (hi - lo), T = Math.round(avg * per);
    const cards = [0.2, 0.5, 0.8, 1.2, 1.65, 2.2].map((k) => Math.max(1, Math.round(per * k + (rand() - 0.5) * per * 0.22)));
    const gaps = cards.slice(1).map((c, i) => c - cards[i]);
    if (gaps.some((d) => d < 1)) continue;
    if (tryN < 200 && (s.some((z) => T % z === 0 && z > 1) || s.some((z) => cards.includes(T / z)) || new Set(gaps).size < 3)) continue;
    return { T, cards };
  }
}
/** 집계: picks = { 학생id: 카드 번호 }. 못 고른 학생은 자동 카드 */
export function settleTeams({ T, cards }, tt, picks, rand = Math.random) {
  const nums = TEAMS.map(() => []), auto = {};
  for (const [id, [t]] of Object.entries(tt)) {
    let j = picks[id]; if (cards[j] == null) { j = Math.floor(rand() * cards.length); auto[id] = j; }
    nums[t].push(cards[j]);
  }
  const sum = nums.map((a) => (a.length ? a.reduce((x, y) => x + y, 0) : null));
  const best = Math.min(...sum.filter((v) => v != null).map((v) => Math.abs(v - T)));
  nums.forEach((a) => a.sort((x, y) => x - y));
  return { sum, nums, auto, win: TEAMS.map((_, t) => t).filter((t) => sum[t] != null && Math.abs(sum[t] - T) === best) };
}
export const diffText = (sum, T) => (sum === T ? '딱 맞음!' : `${Math.abs(sum - T)} ${sum > T ? '넘음' : '모자람'}`);

/** 네 팀 결과 카드 (선생님·학생 화면 공용) */
export const teamsHTML = (tg, mine = -1) => `<div class="tg-res">${TEAMS.map((x, t) => tg.res.sum[t] == null ? '' : `<div class="tg-team ${x.c}${tg.res.win.includes(t) ? ' win' : ''}${t === mine ? ' me' : ''}">
  <span class="tg-tn">${x.e} ${x.n}${tg.res.win.includes(t) ? ' 👑' : ''}</span><b>${tg.res.sum[t]}</b><span class="tg-df">${diffText(tg.res.sum[t], tg.T)}</span>
  <span class="tg-chips">${tg.res.nums[t].map((v) => `<i>${v}</i>`).join('')}</span></div>`).join('')}</div>`;

/** 학생 화면 (미리보기와 실제 게임이 함께 씀) */
function board(stage, onPick) {
  stage.classList.add('g-target');
  let foot;
  const el = (h) => { stage.innerHTML = h; foot = stage.querySelector('.tg-foot'); };
  const badge = (t, size) => `<span class="tg-badge ${TEAMS[t].c}">${TEAMS[t].e} ${TEAMS[t].n} · ${size}명</span>`;
  const picked = (j, cards) => {
    stage.querySelectorAll('.tg-card').forEach((b, i) => b.classList.toggle('on', i === j));
    foot.innerHTML = j >= 0 ? `<span class="hn-msg">카드 <b>${cards[j]}</b> 선택! · 시간 안에는 바꿀 수 있어요</span>` : '<span class="hn-msg">숫자 카드를 하나 골라요!</span>';
  };
  return {
    picked,
    wait(msg) { stage.classList.remove('shut'); el(`<div class="tg-foot"><span class="hn-msg">${msg}</span></div>`); },
    team(t, names) {
      stage.classList.remove('shut');
      el(`<div class="tg-big ${TEAMS[t].c}"><span>${TEAMS[t].e}</span>나는 ${TEAMS[t].n}!</div><div class="tg-names">${names.map((n) => `<i>${esc(n)}</i>`).join('')}</div>
        <div class="tg-foot"><span class="hn-msg">우리 팀 친구들을 확인해요! 곧 시작해요 🤝</span></div>`);
    },
    round(tg, t, size, j) {
      stage.classList.remove('shut');
      el(`<div class="hn-head"><span class="hn-no">라운드 <b>${tg.n}</b> / ${T_ROUNDS}</span>${badge(t, size)}</div>
        <div class="tg-goal"><small>우리 팀 ${size}명의 합계 목표</small><b>${tg.T}</b></div>
        <div class="tg-cards">${tg.cards.map((v, i) => `<button type="button" class="tg-card" data-j="${i}">${v}</button>`).join('')}</div><div class="tg-foot"></div>`);
      stage.querySelectorAll('.tg-card').forEach((b) => (b.onclick = () => onPick(Number(b.dataset.j))));
      picked(j, tg.cards);
    },
    shut() { stage.classList.add('shut'); if (foot) foot.innerHTML = '<span class="hn-msg wait">숫자를 합치는 중… 🤝</span>'; },
    reveal(tg, t, j, auto) {
      stage.classList.add('shut');
      const win = tg.res.win.includes(t);
      el(`<div class="hn-head"><span class="hn-no">라운드 <b>${tg.n}</b> / ${T_ROUNDS}</span><span class="hn-tip">목표 <b>${tg.T}</b>${j == null ? '' : ` · 내 카드 <b>${tg.cards[j]}</b>${auto ? '(자동)' : ''}`}</span></div>${teamsHTML(tg, t)}
        <div class="tg-foot">${t == null ? '<span class="hn-msg none">다음 라운드부터 함께해요</span>' : win ? `<span class="hn-msg got">🎉 우리 팀이 가장 가까워요! <b>+${WIN_PTS}점</b></span>` : '<span class="hn-msg none">아쉬워요! 다음엔 더 가까이 🤝</span>'}</div>`);
      return win;
    },
  };
}

/** 실제 게임(학생): 방 상태가 바뀔 때마다 update(state) 를 불러 줌 */
export function liveTarget(root, { me, round, B, sfx }) {
  root.innerHTML = `<div class="hud"><span class="title">${GAMES.find((g) => g.id === 'target').emoji} 합체! 목표 숫자</span><span class="prog"></span><span class="timer"></span></div>
    <div class="tbar"><i></i></div><div class="stage"></div>`;
  const timerEl = root.querySelector('.timer'), progEl = root.querySelector('.prog'), barEl = root.querySelector('.tbar i');
  const base = `mg_tg_${me.room_code}_${round}`;
  let picks = {}; try { picks = JSON.parse(localStorage.getItem(base) || '{}'); } catch {}
  let tg = null, shown = '', t0 = 0, locked = true, raf = 0, dead = false;
  const send = pickSender(B, () => dead);
  const ui = board(root.querySelector('.stage'), (j) => {
    if (!tg || locked || picks[tg.n] === j) return;
    picks[tg.n] = j; localStorage.setItem(base, JSON.stringify(picks));
    ui.picked(j, tg.cards); sfx.tap(); send({ room_code: me.room_code, round, player_id: me.id, q: tg.n, pick: j });
  });
  function loop() {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (locked) return;
    const left = T_PICK_MS - (Date.now() - t0);
    timerEl.textContent = `⏱ ${Math.max(0, Math.ceil(left / 1000))}초`; timerEl.classList.toggle('warn', left < 5000);
    barEl.style.transform = `scaleX(${Math.max(0, left / T_PICK_MS)})`;
    if (left <= 0) { locked = true; timerEl.textContent = '마감!'; timerEl.classList.remove('warn'); ui.shut(); }
  }
  raf = requestAnimationFrame(loop);
  return {
    update(s) {
      progEl.textContent = `⭐ ${(s.tsc || {})[me.id] || 0}점`;
      tg = s.tg; if (!tg) return;
      const tt = s.tt || {}, mine = tt[me.id], t = mine ? mine[0] : null;
      const key = `${tg.n}:${tg.res ? 1 : 0}:${t}`; if (key === shown) return; shown = key;
      const idle = (txt) => { locked = true; timerEl.textContent = txt; timerEl.classList.remove('warn'); barEl.style.transform = 'scaleX(0)'; };
      if (tg.res) {
        idle('결과!'); const au = tg.res.auto[me.id];
        ui.reveal(tg, t, mine ? au ?? picks[tg.n] : null, au != null) ? sfx.good() : sfx.bells(); return;
      }
      if (!mine) { idle('대기'); ui.wait('이번 라운드는 구경해요 · 다음 라운드부터 함께해요 👀'); return; }
      const team = Object.values(tt).filter((x) => x[0] === t).map((x) => x[1]);
      if (!tg.n) { idle('준비'); ui.team(t, team); sfx.bells(); return; }
      const tk = `${base}_t${tg.n}`; t0 = Number(localStorage.getItem(tk)) || Date.now(); localStorage.setItem(tk, String(t0));
      locked = false; ui.round(tg, t, team.length, picks[tg.n] ?? -1); sfx.pop();
    },
    destroy() { dead = true; cancelAnimationFrame(raf); root.innerHTML = ''; },
  };
}

// ---------- 미리보기 전용: 가짜 친구 31명 ----------
const D_TEAM = 4000, D_PICK = T_PICK_MS, D_SHOW = 6000, D_LEN = D_PICK + D_SHOW;
export const T_DEMO_MS = D_TEAM + T_ROUNDS * D_LEN;
export default function create(stage, ctx) {
  const r = rng(ctx.seed), names = ['나', ...Array.from({ length: 31 }, (_, i) => `친구${i + 1}`)];
  const tt = assignTeams(names.map((n, i) => ({ id: String(i), nickname: n })), {}, r), sizes = teamSizes(tt), t = tt[0][0];
  const rounds = Array.from({ length: T_ROUNDS }, (_, i) => ({ n: i + 1, ...makeRound(i + 1, sizes, r) }));
  let cur = -1, phase = '', pick = -1, score = 0, raf = 0, active = false, dead = false;
  const ui = board(stage, (j) => { if (active && phase === 'pick') { pick = j; ui.picked(j, rounds[cur].cards); ctx.sfx.tap(); } });
  ui.team(t, Object.values(tt).filter((x) => x[0] === t).map((x) => x[1])); ctx.setProgress('⭐ 0점');
  function loop() {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    if (!active) return;
    const el = ctx.elapsed() - D_TEAM; if (el < 0) return;
    const i = Math.floor(el / D_LEN);
    if (i >= T_ROUNDS) { active = false; ctx.finish({ score, cleared: score > 0 }); return; }
    if (i !== cur) { cur = i; phase = 'pick'; pick = -1; ui.round(rounds[i], t, sizes[t], -1); ctx.sfx.pop(); }
    if (phase === 'pick' && el - i * D_LEN >= D_PICK) {
      phase = 'show';
      const R = rounds[i], picks = pick >= 0 ? { 0: pick } : {};
      for (let k = 1; k < 32; k++) picks[k] = r() < 0.6 ? 2 + Math.floor(r() * 2) : Math.floor(r() * 6);
      const res = settleTeams(R, tt, picks, r);
      if (ui.reveal({ ...R, res }, t, res.auto[0] ?? pick, res.auto[0] != null)) { score += WIN_PTS; ctx.sfx.good(); } else ctx.sfx.bells();
      ctx.setProgress(`⭐ ${score}점`);
    }
  }
  raf = requestAnimationFrame(loop);
  return {
    start() { active = true; },
    timer(e) {
      if (e < D_TEAM) return { text: '준비', frac: 0 };
      const left = D_PICK - ((e - D_TEAM) % D_LEN);
      return left > 0 && e < T_DEMO_MS ? { text: `⏱ ${Math.ceil(left / 1000)}초`, frac: left / D_PICK, warn: left < 4000 } : { text: '결과!', frac: 0 };
    },
    snapshot: () => ({ score, cleared: score > 0 }),
    stop() { active = false; },
    destroy() { dead = true; cancelAnimationFrame(raf); },
  };
}
