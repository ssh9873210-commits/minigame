import { getBackend } from './backend.js';
import { JARS, ROUNDS, PICK_MS, jarSVG, settle } from './games/honey.js';
import { TEAMS, T_ROUNDS, T_PICK_MS, WIN_PTS, assignTeams, teamSizes, makeRound, settleTeams, teamsHTML } from './games/target.js';
import { startSnow, toggleMute, isMuted, sfx, confetti, esc, ask, notice, choose } from './fx.js';
import { bearDataURL } from './bear.js';
import { GAMES, gameDef, ruleHTML, rulesListHTML, SPOT_TYPES } from './games/index.js';
import { SPOTS } from './puzzles.js';
import { CUBE_TYPES } from './games/cube.js';
import { rankRound, rankBoard, fmtTime, resultText, rankCell } from './scoring.js';
import { minority, noWinWhy, safeQ } from './games/vote.js';
import { mountRoulette, plan as rlPlan } from './games/roulette.js';

const $ = (id) => document.getElementById(id);
startSnow($('snow'), 90);
$('setupBear').src = bearDataURL(220, { arm: 0.8, mood: 'yay' });
$('muteBtn').textContent = isMuted() ? '🔇' : '🔊';
$('muteBtn').onclick = () => ($('muteBtn').textContent = toggleMute() ? '🔇' : '🔊');

const COUNTDOWN_MS = 3700, GRACE_MS = 5000;
let B, code = null, state = null, players = [], results = new Map(), unsubs = [], playStart = 0, timerRaf = 0, finalizing = false;

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  $('hbar').hidden = id === 'setup';
}

(async function init() {
  B = await getBackend();
  $('modeBadge').textContent = B.mode === 'local' ? '로컬 테스트 모드 (config.js에 Supabase 키를 넣으면 온라인 모드)' : 'Supabase 연결됨';
  const saved = localStorage.getItem('mg_host');
  if (saved) {
    const r = await B.getRoom(saved).catch(() => null);
    if (r && !(r.state && r.state.closed)) { $('resumeBox').hidden = false; $('resumeRoom').textContent = `▶ 이어서 진행 (코드 ${saved})`; $('resumeRoom').onclick = () => open(r); }
  }
  show('setup');
})();

// 방 닫기: 학생 화면은 이 표시를 보고 코드 입력 화면으로 돌아감
async function closeRoom(c, st) {
  if (!c) return;
  try { const cur = st || (await B.getRoom(c))?.state; if (cur && !cur.closed) await B.setState(c, { ...cur, closed: true }); } catch (e) { console.warn(e); }
}
$('newRoom').onclick = () => makeRoom();
async function makeRoom() {
  try {
    await closeRoom(localStorage.getItem('mg_host')); // 예전 방에 남아 있던 학생들을 내보냄
    let c;
    for (let i = 0; i < 10; i++) { c = String(1000 + Math.floor(Math.random() * 9000)); if (!(await B.getRoom(c))) break; }
    const r = await B.createRoom(c, { phase: 'lobby', round: 0, game: null, done: [], board: [] });
    localStorage.setItem('mg_host', c);
    open(r);
  } catch (e) { console.error(e); $('setupErr').textContent = '방 만들기 실패: ' + (e.message || e); }
}
// 선생님 화면이 켜져 있다는 신호: 1분마다. 신호가 오래 끊기면 학생 화면이 방을 나감
let beat = 0;
function heartbeat() {
  clearInterval(beat);
  beat = setInterval(() => { if (code && state && !state.closed) B.touch(code).catch(() => {}); }, 60000);
}

async function open(r) {
  code = r.code; state = r.state;
  unsubs.forEach((u) => u()); unsubs = [];
  heartbeat(); if (!state.closed) B.touch(code).catch(() => {});
  players = await B.listPlayers(code);
  $('hCode').textContent = code; $('codeBig').textContent = code;
  const url = new URL('index.html', location.href); url.search = '';
  $('joinUrl').textContent = url.href.replace(/index\.html$/, '');
  unsubs.push(B.onPlayers(code, (p) => { if (!players.find((x) => x.id === p.id)) { players.push(p); sfx.pop(); renderPlayers(true); updatePlayCount(); } }));
  unsubs.push(B.onResults(code, (row) => { if (state.phase === 'playing' && row.round === state.round && !results.has(row.player_id)) { results.set(row.player_id, row); onResult(); } }));
  if (state.phase === 'playing') { // 새로고침 복구
    results = new Map((await B.listResults(code, state.round)).map((x) => [x.player_id, x]));
    playStart = performance.now() - Math.min(Date.now() - (state.startedAt || Date.now()), gameDef(state.game, state.fast, state.sv).limitMs);
  }
  render();
}

async function setState(patch) {
  state = { ...state, ...patch };
  await B.setState(code, state);
  render();
}

function render() {
  $('hFast').hidden = !state.fast;
  $('hCount').textContent = players.length;
  cancelAnimationFrame(timerRaf);
  if (rl && (state.phase !== 'playing' || rlKey !== state.round)) { rl.destroy(); rl = null; rlKey = null; }
  switch (state.phase) {
    case 'intro': return renderIntro();
    case 'playing': return renderPlaying();
    case 'round_result': return renderResult();
    case 'leaderboard': case 'final': return renderBoard();
    default: return renderLobby();
  }
}

// ---------- 로비 ----------
function renderLobby() {
  $('gameCards').innerHTML = GAMES.map((g, i) => g.gone ? '' : `<button class="gcard ${state.done.includes(i) ? 'done' : ''}" data-i="${i}"><span class="e">${g.emoji}</span>${g.title}</button>`).join('');
  $('gameCards').querySelectorAll('.gcard').forEach((b) => (b.onclick = async () => {
    const i = Number(b.dataset.i);
    if (GAMES[i].id === 'spot') { // 틀린 그림 찾기: 그림 유형 A·B·C 고르기
      const v = await choose('어떤 그림으로 할까요?', SPOTS.map((P, k) => ({ label: `유형 ${SPOT_TYPES[k]}` })), { icon: '🔍' });
      if (v < 0) return;
      return setState({ phase: 'intro', game: i, sv: v });
    }
    if (GAMES[i].id === 'cube') { // 큐브 세기: 모형 유형 A·B 고르기 (모형은 미리 보여주지 않음)
      const v = await choose('어떤 모형으로 할까요?', CUBE_TYPES.map((T, k) => ({ label: `유형 ${SPOT_TYPES[k]}` })), { icon: '🧊' });
      if (v < 0) return;
      return setState({ phase: 'intro', game: i, sv: v });
    }
    setState({ phase: 'intro', game: i, sv: 0 });
  }));
  renderPlayers(false);
  show('lobby');
}
function renderPlayers(animLast) {
  $('hCount').textContent = players.length;
  $('players').innerHTML = players.length
    ? players.map((p, i) => `<span class="pchip" style="${animLast && i < players.length - 1 ? 'animation:none' : ''}">🎅 ${esc(p.nickname)}<button data-id="${p.id}" title="내보내기">✕</button></span>`).join('')
    : '<div class="big-msg muted">친구들이 들어오기를 기다리는 중... ❄️</div>';
  $('players').querySelectorAll('button[data-id]').forEach((b) => (b.onclick = async () => {
    const p = players.find((x) => x.id === b.dataset.id);
    if (!p || !(await ask(`<b>${esc(p.nickname)}</b> 학생을 내보낼까요?`, '내보내면 그 학생의 점수도 사라져요.', { ok: '내보내기', icon: '👋', danger: true }))) return;
    await B.removePlayer(p.id); players = players.filter((x) => x.id !== p.id); renderPlayers(false);
  }));
}
$('toFinal').onclick = async () => {
  if (!(await ask('미니게임 올림픽을 끝내고<br>최종 순위를 발표할까요?', '두구두구… 모두 화면을 봐 주세요!', { ok: '🏁 발표하기', icon: '🏆' }))) return;
  players = await B.listPlayers(code);
  setState({ phase: 'final', board: rankBoard(players), closed: true }); // 최종 발표 = 방 끝 (학생은 새 코드를 입력)
};

// ---------- 게임 소개 ----------
function renderIntro() {
  const g = gameDef(state.game, state.fast, state.sv);
  $('introTitle').innerHTML = `<span class="nw">${g.emoji} ${g.title}</span>`;
  $('introRules').innerHTML = rulesListHTML(g, esc) + (state.fast && g.id === 'memory' ? '<li>⚡ 빠른 테스트 모드: 관찰 10초 · 찾기 30초</li>' : '');
  show('intro');
}
$('introBack').onclick = () => setState({ phase: 'lobby' });
$('startGame').onclick = async () => {
  $('startGame').disabled = true;
  results = new Map(); finalizing = false;
  playStart = performance.now();
  voteMode = 'compose';
  let extra = {};
  if (GAMES[state.game].id === 'roulette') { // 시작할 때 방에 있는 학생이 참가자. 2초 뒤에 모두 같은 시각으로 시작
    players = await B.listPlayers(code);
    if (players.length < 2) { $('startGame').disabled = false; notice('참가자가 2명 이상 있어야 해요', '학생들이 들어온 뒤에 시작해요.', { icon: '🎯' }); return; }
    extra = { rp: players.map((p) => ({ id: p.id, n: p.nickname })), rlT0: Date.now() + 2000 };
  }
  if (GAMES[state.game].id === 'target') { // 먼저 팀만 발표하고(n: 0), 선생님이 누르면 1라운드 시작
    players = await B.listPlayers(code);
    if (players.length < TEAMS.length) { $('startGame').disabled = false; notice('참가자가 4명 이상 있어야 해요', '네 팀으로 나누어 하는 게임이에요.', { icon: '🤝' }); return; }
    extra = { tg: { n: 0 }, tt: assignTeams(players), tsc: {} };
  }
  if (GAMES[state.game].id === 'honey') extra = { hy: { n: 1, sentAt: Date.now() }, hsc: {} };
  await setState({ phase: 'playing', round: (state.round || 0) + 1, hy: null, hsc: null, tg: null, tt: null, tsc: null, seed: Math.floor(Math.random() * 1e9), startedAt: Date.now(), vq: null, vn: 0, vscore: {}, ...extra });
  $('startGame').disabled = false;
  sfx.go();
};

// ---------- 진행 중 ----------
function renderPlaying() {
  const g = gameDef(state.game, state.fast, state.sv);
  $('playTitle').innerHTML = `${g.emoji} ${g.title}`;
  $('statLabel').textContent = g.failZero && !g.hideAnswers ? '성공' : '제출'; // 큐브 세기는 진행 중에 정답 수를 숨김
  const isVote = g.id === 'vote', isRl = g.id === 'roulette', isHoney = g.id === 'honey', isTarget = g.id === 'target';
  $('liveList').hidden = isVote || isRl || isHoney || isTarget; targetBox().hidden = !isTarget; voteBox().hidden = !isVote; honeyBox().hidden = !isHoney; $('endNow').hidden = isVote || isRl || isHoney || isTarget;
  document.querySelector('#playing .play-stats').hidden = isRl; rlBox().hidden = !isRl;
  if (isVote) return renderVoteHost();
  if (isRl) return renderRouletteHost();
  if (isHoney) return renderHoneyHost();
  if (isTarget) return renderTargetHost();
  renderLive(); show('playing');
  const tick = () => {
    const el = performance.now() - playStart - COUNTDOWN_MS;
    const left = g.limitMs - Math.max(0, el);
    $('playTimer').textContent = el < 0 ? '준비' : fmtTime(Math.max(0, left)).slice(0, -3);
    if (left < -GRACE_MS) return finalize();
    timerRaf = requestAnimationFrame(tick);
  };
  tick();
}
function updatePlayCount() {
  if (state.phase !== 'playing') return;
  const g = GAMES[state.game];
  const n = g.failZero && !g.hideAnswers ? [...results.values()].filter((r) => r.cleared).length : results.size;
  $('playCount').textContent = `${n} / ${players.length}`;
}
function renderLive() {
  const g = GAMES[state.game];
  updatePlayCount();
  const arr = [...results.values()].sort((a, b) => b.cleared - a.cleared || (g.rank === 'clearTime' ? a.time_ms - b.time_ms : b.score - a.score || a.time_ms - b.time_ms));
  const name = (id) => players.find((p) => p.id === id)?.nickname || '?';
  // 틀린 그림 찾기는 진행 중에 정답 개수를 숨김 (제출 순서만 표시)
  if (g.hideAnswers) arr.sort((a, b) => a.time_ms - b.time_ms);
  const txt = (r) => g.hideAnswers ? (r.time_ms >= g.limitMs ? '제출 · 시간 종료' : '제출 · ' + fmtTime(r.time_ms)) : resultText(g, r);
  $('liveList').innerHTML = arr.map((r, i) => `<li style="animation-delay:0ms"><span class="rk">✔</span><span>${esc(name(r.player_id))}</span><span class="sub">${esc(txt(r))}</span><span></span></li>`).join('');
}
function onResult() {
  sfx.tap(); renderLive();
  // 모두 기록을 내면 바로 집계 (선착순 조기 종료는 없음: 제한 시간까지 모두 도전)
  if (results.size >= players.length) setTimeout(finalize, 1200);
}
$('endNow').onclick = async () => { if (await ask('지금 게임을 끝내고 결과를 집계할까요?', '아직 끝내지 못한 학생은 기록이 없는 것으로 처리돼요.', { ok: '지금 끝내기', icon: '⏱️', danger: true })) finalize(); };

// ---------- 소수결 게임: 선생님이 질문을 내고, 시간이 끝나면 바로 집계해서 소수 쪽에 +1점 ----------
// state.vq = { n, q, a:[이모지, 글], b:[이모지, 글], ms, sentAt, res?:{cnt, maj} }, state.vscore = { 학생id: 이번 소수결 게임 점수 }
const VOTE_GRACE = 1200; // 학생 화면에 늦게 도착한 선택까지 기다리는 시간
let voteMode = 'compose', voteKey = '', closing = false;
function voteBox() {
  let el = $('voteLive');
  if (!el) { el = document.createElement('div'); el.id = 'voteLive'; el.className = 'vt-live'; $('liveList').before(el); }
  return el;
}
function renderVoteHost() {
  show('playing');
  const tick = () => {
    const vq = state.vq;
    if (vq && !vq.res) {
      const left = vq.ms - (Date.now() - vq.sentAt);
      $('playTimer').textContent = left > 0 ? `${Math.ceil(left / 1000)}초` : '집계 중';
      if (left < -VOTE_GRACE) closeQuestion();
    } else $('playTimer').textContent = vq ? '결과' : '-';
    drawVoteBox();
    timerRaf = requestAnimationFrame(tick);
  };
  tick();
}
function drawVoteBox() {
  const vq = state.vq, box = voteBox();
  const mode = vq && !vq.res ? 'ask' : vq && voteMode !== 'compose' ? 'result' : 'compose';
  // 교실 앞 화면에 띄우므로 고르는 동안에는 몇 명이 골랐는지 보여 주지 않음
  $('statLabel').textContent = mode === 'compose' ? '낸 질문' : '참여 학생';
  $('playCount').textContent = mode === 'compose' ? `${state.vn || 0}개` : `${players.length}명`;
  const k = `${mode}:${vq ? vq.n : 0}`;
  if (voteKey === k) return; voteKey = k;
  if (mode === 'compose') return drawCompose(box);
  const q = safeQ(vq), reveal = mode === 'result', r = vq.res || { cnt: [0, 0], maj: -1 }, m = r.maj, tot = Math.max(1, r.cnt[0] + r.cnt[1]);
  const side = (p, [emo, txt]) => `<div class="vl-card ${reveal ? (m === p ? 'win' : m >= 0 ? 'lose' : '') : ''}"><span class="vl-crown">👑</span>${emo ? `<span class="vl-emo">${emo}</span>` : ''}<span class="vl-txt">${txt}</span>${reveal ? `<span class="vl-bar"><i style="transform:scaleX(${r.cnt[p] / tot})"></i><b>${r.cnt[p]}명</b></span>` : ''}</div>`;
  box.innerHTML = `<div class="vl-head">질문 <b>${vq.n}</b> · ${q.q}</div>
    <div class="vl-cards">${side(0, q.a)}<span class="vl-vs">VS</span>${side(1, q.b)}</div>
    <div class="vl-foot">${reveal ? (r.cnt[0] + r.cnt[1] === 0 ? '아무도 고르지 않았어요' : m < 0 ? (noWinWhy(r.cnt) === 'same' ? '😮 모두 같은 쪽! 모두 0점' : '😮 동점! 모두 0점') : `👑 더 적게 고른 <b>${(m ? q.b : q.a)[1]}</b> 쪽 ${r.cnt[m]}명 +1점!`) : '🤫 모두 고르는 중… 결과는 시간이 끝나면 공개!'}</div>
    <div class="row vl-btns">${reveal ? '<button class="btn green" id="vNext">✏️ 다음 질문</button><button class="btn gold" id="vEnd">🏁 소수결 게임 끝내기</button>' : '<button class="btn small" id="vClose">⏹ 지금 마감하고 결과 보기</button>'}</div>`;
  if (reveal) {
    sfx.bells();
    $('vNext').onclick = () => { voteMode = 'compose'; voteKey = ''; };
    $('vEnd').onclick = endVote;
  } else $('vClose').onclick = () => closeQuestion();
}
function drawCompose(box) {
  const n = (state.vn || 0) + 1, ms = Number(localStorage.getItem('mg_vote_ms')) || 5000;
  const side = (k, ph) => `<div class="vc-side ${k}"><input class="vc-txt" id="vcT${k}" maxlength="30" placeholder="${ph}" autocomplete="off"></div>`;
  box.innerHTML = `<div class="vc-form">
    <div class="vl-head">질문 <b>${n}</b> 만들기</div>
    <input class="vc-q" id="vcQ" maxlength="40" placeholder="질문 (비우면 '둘 중 하나!')" autocomplete="off">
    <div class="vl-cards">${side('a', '첫 번째 선택')}<span class="vl-vs">VS</span>${side('b', '두 번째 선택')}</div>
    <div class="vc-time">제한 시간 ${[3000, 5000, 6000, 8000, 10000].map((t) => `<button type="button" class="${t === ms ? 'on' : ''}" data-ms="${t}">${t / 1000}초</button>`).join('')}</div>
    <div class="row vl-btns"><button class="btn green" id="vcSend">📣 질문 내기</button>${state.vn ? '<button class="btn gold" id="vEnd">🏁 소수결 게임 끝내기</button>' : ''}</div>
    <div class="err" id="vcErr"></div></div>`;
  box.querySelectorAll('.vc-time button').forEach((b) => (b.onclick = () => { box.querySelectorAll('.vc-time button').forEach((x) => x.classList.toggle('on', x === b)); localStorage.setItem('mg_vote_ms', b.dataset.ms); }));
  if ($('vEnd')) $('vEnd').onclick = endVote;
  $('vcTa').focus();
  $('vcSend').onclick = async () => {
    const ta = $('vcTa').value.trim(), tb = $('vcTb').value.trim();
    if (!ta || !tb) { $('vcErr').textContent = '두 선택지를 모두 적어 주세요!'; sfx.bad(); return; }
    $('vcSend').disabled = true;
    const ms = Number(box.querySelector('.vc-time button.on')?.dataset.ms) || 5000;
    try {
      voteMode = 'ask';
      await setState({ vq: { n, q: $('vcQ').value.trim(), a: ['', ta], b: ['', tb], ms, sentAt: Date.now() }, vn: n });
      sfx.go();
    } catch (e) { console.error(e); voteMode = 'compose'; $('vcErr').textContent = '보내지 못했어요: ' + (e.message || e); $('vcSend').disabled = false; }
  };
  box.querySelectorAll('input').forEach((el) => el.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('vcSend').click(); }));
}
async function closeQuestion() {
  const vq = state.vq;
  if (closing || !vq || vq.res) return;
  closing = true;
  try {
    const vs = (await B.listVotes(code, state.round)).filter((v) => v.q === vq.n);
    const cnt = [0, 0]; vs.forEach((v) => cnt[v.pick]++);
    const maj = minority(cnt), win = new Set(maj < 0 ? [] : vs.filter((v) => v.pick === maj).map((v) => v.player_id)); // maj = 점수 받는 쪽(소수)
    players = await B.listPlayers(code);
    const vscore = { ...(state.vscore || {}) };
    for (const p of players) if (win.has(p.id)) { p.total = (p.total || 0) + 1; vscore[p.id] = (vscore[p.id] || 0) + 1; }
    if (win.size) await B.saveTotals(players.filter((p) => win.has(p.id)));
    // 게임별 점수 기록: 이번 소수결 게임 한 줄에 계속 더함
    const hist = (state.hist || []).filter((h) => !(h.g === state.game && h.r === state.round));
    hist.push({ g: state.game, r: state.round, p: Object.fromEntries(players.map((p) => [p.id, vscore[p.id] || 0])) });
    voteMode = 'result';
    await setState({ vq: { ...vq, res: { cnt, maj } }, vscore, hist, board: rankBoard(players) });
  } catch (e) { console.error(e); notice('결과를 집계하지 못했어요', esc(e.message || e) + '<br>잠시 뒤 다시 시도해요.', { icon: '😵' }); }
  finally { closing = false; }
}
async function endVote() {
  if (!(await ask('소수결 게임을 끝낼까요?', `지금까지 질문 ${state.vn || 0}개 · 받은 점수는 이미 더해졌어요.`, { ok: '끝내기', icon: '🗳️' }))) return;
  players = await B.listPlayers(code);
  const vs = state.vscore || {}, nq = state.vn || 0;
  const rr = players.map((p) => ({ id: p.id, name: p.nickname, rank: null, ok: false, pts: vs[p.id] || 0, text: `소수결 ${vs[p.id] || 0}번 / ${nq}문제` }))
    .sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name));
  await setState({ phase: 'round_result', roundResult: rr, board: rankBoard(players), done: [...new Set([...(state.done || []), state.game])], vq: null });
}

// ---------- 꿀단지 나누기: 라운드마다 시간이 끝나면 선생님 화면이 집계 ----------
// state.hy = { n, sentAt, res? }, state.hsc = { 학생id: [합계, 이번 라운드 점수(못 고르면 null)] }. 몇 명이 골랐는지는 화면에 보여 주지 않음
const HONEY_GRACE = 1500;
let honeyKey = '', honeyBusy = false, honeyRetry = 0;
function honeyBox() {
  let el = $('honeyLive');
  if (!el) { el = document.createElement('div'); el.id = 'honeyLive'; el.className = 'vt-live'; $('liveList').before(el); }
  return el;
}
function renderHoneyHost() {
  show('playing'); honeyKey = '';
  const tick = () => {
    const hy = state.hy;
    if (hy && !hy.res) {
      const left = PICK_MS - (Date.now() - hy.sentAt);
      $('playTimer').textContent = left > 0 ? `${Math.ceil(left / 1000)}초` : '집계 중';
      if (left < -HONEY_GRACE && Date.now() > honeyRetry) closeHoney();
    } else $('playTimer').textContent = '결과';
    drawHoneyBox();
    timerRaf = requestAnimationFrame(tick);
  };
  tick();
}
function drawHoneyBox() {
  const hy = state.hy; if (!hy) return;
  $('statLabel').textContent = '라운드'; $('playCount').textContent = `${hy.n} / ${ROUNDS}`;
  const k = `${state.round}:${hy.n}:${hy.res ? 1 : 0}`;
  if (honeyKey === k) return; honeyKey = k;
  const box = honeyBox(), last = hy.n >= ROUNDS;
  if (!hy.res) {
    box.innerHTML = `<div class="vl-head">라운드 <b>${hy.n}</b> · 꿀단지를 하나 골라요!</div>
      <div class="hh-row">${JARS.map((v) => `<div class="hh-jar">${jarSVG(v)}${v}점</div>`).join('')}</div>
      <div class="vl-foot">🤫 같은 단지를 고르면 점수를 나눠 가져요</div>`;
    return;
  }
  // 중간 순위는 보여 주지 않음: 발표는 5라운드가 끝난 뒤 최종 결과에서 한 번에
  box.innerHTML = `<div class="vt-live-msg">🍯 라운드 ${hy.n} 끝!<br>받은 점수는 각자 화면에서 확인해요<br><small>${last ? '이제 최종 순위를 발표할게요 🥁' : '순위는 마지막에 발표해요 🤫'}</small></div>
    <div class="row vl-btns"><button class="btn green" id="hNext">${last ? '🏁 최종 결과 보기' : '▶ 다음 라운드'}</button></div>`;
  sfx.bells();
  $('hNext').onclick = async () => {
    $('hNext').disabled = true;
    if (last) return endHoney();
    try { await setState({ hy: { n: hy.n + 1, sentAt: Date.now() } }); sfx.go(); }
    catch (e) { console.error(e); state = { ...state, hy }; honeyKey = ''; notice('다음 라운드로 넘어가지 못했어요', '잠시 뒤 다시 눌러 주세요.', { icon: '😵' }); }
  };
}
async function closeHoney() {
  const hy = state.hy, before = state.hsc;
  if (honeyBusy || !hy || hy.res) return;
  honeyBusy = true;
  try {
    const vs = (await B.listVotes(code, state.round)).filter((v) => v.q === hy.n);
    players = await B.listPlayers(code);
    const here = new Set(players.map((p) => p.id));
    const gain = settle(vs.filter((v) => here.has(v.player_id)).map((v) => [v.player_id, v.pick]));
    const hsc = {};
    for (const p of players) { const g = gain[p.id] ?? null; hsc[p.id] = [((before || {})[p.id] || [0])[0] + (g || 0), g]; }
    await setState({ hy: { ...hy, res: 1 }, hsc });
  } catch (e) { console.error(e); state = { ...state, hy, hsc: before }; honeyRetry = Date.now() + 2000; } // 통신이 끊기면 2초 뒤 다시 집계
  finally { honeyBusy = false; }
}
async function endHoney() { // 5라운드 합계를 기록으로 바꿔 다른 게임과 똑같이 순위 계산
  results = new Map(Object.entries(state.hsc || {}).map(([id, [t]]) => [id, { player_id: id, score: t, cleared: t > 0, time_ms: 0 }]));
  await finalize();
  if (state.phase === 'playing') render(); // 실패하면 버튼을 다시 살림
}

// ---------- 합체! 목표 숫자: 네 팀 합계가 목표에 가장 가까운 팀 +2점 ----------
// state.tt = { 학생id: [팀, 이름] }, state.tg = { n, sentAt, T, cards, res? }, state.tsc = { 학생id: 받은 점수 }
let tgKey = '', tgBusy = false, tgRetry = 0;
function targetBox() {
  let el = $('targetLive');
  if (!el) { el = document.createElement('div'); el.id = 'targetLive'; el.className = 'vt-live tg-host'; $('liveList').before(el); }
  return el;
}
function renderTargetHost() {
  show('playing'); tgKey = '';
  const tick = () => {
    const tg = state.tg;
    if (tg && tg.n && !tg.res) {
      const left = T_PICK_MS - (Date.now() - tg.sentAt);
      $('playTimer').textContent = left > 0 ? `${Math.ceil(left / 1000)}초` : '집계 중';
      if (left < -HONEY_GRACE && Date.now() > tgRetry) closeTarget();
    } else $('playTimer').textContent = tg && tg.n ? '결과' : '준비';
    drawTargetBox();
    timerRaf = requestAnimationFrame(tick);
  };
  tick();
}
function drawTargetBox() {
  const tg = state.tg; if (!tg) return;
  $('statLabel').textContent = '라운드'; $('playCount').textContent = `${tg.n} / ${T_ROUNDS}`;
  const k = `${state.round}:${tg.n}:${tg.res ? 1 : 0}`;
  if (tgKey === k) return; tgKey = k;
  const box = targetBox(), last = tg.n >= T_ROUNDS;
  if (tg.n && !tg.res) {
    const sz = teamSizes(state.tt || {});
    box.innerHTML = `<div class="tg-goal"><small>팀 합계 목표</small><b>${tg.T}</b></div>
      <div class="tg-cards">${tg.cards.map((v) => `<div class="tg-card">${v}</div>`).join('')}</div>
      <div class="tg-sizes">${TEAMS.map((x, t) => (sz[t] ? `<span class="tg-badge ${x.c}">${x.e} ${x.n} · ${sz[t]}명</span>` : '')).join('')}</div>`;
    return;
  }
  const names = (t) => Object.values(state.tt || {}).filter((x) => x[0] === t).map((x) => `<i>${esc(x[1])}</i>`).join('');
  box.innerHTML = (tg.n ? `<div class="vl-head">목표 <b>${tg.T}</b> · ${tg.res.win.map((t) => TEAMS[t].n).join(', ')} +${WIN_PTS}점! 🎉</div>${teamsHTML(tg)}`
    : `<div class="vl-head">우리 팀을 확인해요! 🤫 시작하면 말하거나 신호를 보내면 안 돼요</div><div class="tg-res">${TEAMS.map((x, t) => `<div class="tg-team ${x.c}"><span class="tg-tn">${x.e} ${x.n}</span><span class="tg-chips nm">${names(t)}</span></div>`).join('')}</div>`)
    + `<div class="row vl-btns"><button class="btn green" id="tgNext">${last ? '🏁 최종 결과 보기' : `▶ ${tg.n + 1}라운드 시작`}</button></div>`;
  if (tg.n) sfx.bells();
  $('tgNext').onclick = async () => {
    $('tgNext').disabled = true;
    if (last) return endTarget();
    const tt0 = state.tt;
    try {
      players = await B.listPlayers(code); // 나간 학생은 빼고, 새로 온 학생은 인원이 적은 팀으로
      const tt = assignTeams(players, tt0 || {});
      await setState({ tt, tg: { n: tg.n + 1, sentAt: Date.now(), ...makeRound(tg.n + 1, teamSizes(tt)) } }); sfx.go();
    } catch (e) { console.error(e); state = { ...state, tg, tt: tt0 }; tgKey = ''; notice('다음 라운드로 넘어가지 못했어요', '잠시 뒤 다시 눌러 주세요.', { icon: '😵' }); }
  };
}
async function closeTarget() {
  const tg = state.tg, before = state.tsc || {};
  if (tgBusy || !tg || !tg.n || tg.res) return;
  tgBusy = true;
  try {
    const vs = (await B.listVotes(code, state.round)).filter((v) => v.q === tg.n);
    const res = settleTeams(tg, state.tt || {}, Object.fromEntries(vs.map((v) => [v.player_id, v.pick])));
    const tsc = { ...before };
    for (const [id, [t]] of Object.entries(state.tt || {})) if (res.win.includes(t)) tsc[id] = (tsc[id] || 0) + WIN_PTS;
    await setState({ tg: { ...tg, res }, tsc });
  } catch (e) { console.error(e); state = { ...state, tg, tsc: before }; tgRetry = Date.now() + 2000; } // 통신이 끊기면 2초 뒤 다시 집계
  finally { tgBusy = false; }
}
async function endTarget() { // 팀이 얻은 점수를 그대로 올림픽 점수에 더함
  if (finalizing || state.phase !== 'playing') return;
  finalizing = true; cancelAnimationFrame(timerRaf);
  const keep = state;
  try {
    const sc = state.tsc || {}, tt = state.tt || {};
    players = await B.listPlayers(code);
    const rr = players.map((p) => ({ id: p.id, name: p.nickname, rank: null, ok: (sc[p.id] || 0) > 0, pts: sc[p.id] || 0, text: tt[p.id] ? `${TEAMS[tt[p.id][0]].e} ${TEAMS[tt[p.id][0]].n}` : '참여 안 함' }))
      .sort((a, b) => b.pts - a.pts || a.text.localeCompare(b.text) || a.name.localeCompare(b.name));
    for (const p of players) p.total = (p.total || 0) + (sc[p.id] || 0);
    await B.saveTotals(players);
    const hist = [...(state.hist || []), { g: state.game, p: Object.fromEntries(rr.filter((x) => tt[x.id]).map((x) => [x.id, x.pts])) }];
    await setState({ phase: 'round_result', roundResult: rr, board: rankBoard(players), done: [...new Set([...(state.done || []), state.game])], hist });
  } catch (e) { console.error(e); state = keep; finalizing = false; notice('결과를 저장하지 못했어요', '잠시 뒤 다시 눌러 주세요.', { icon: '😵' }); render(); }
}

// ---------- 러시안 룰렛: 선생님 화면(교실 앞 화면)에 크게 보여 주고, 끝나면 결과를 한 번에 저장 ----------
let rl = null, rlKey = null, rlDone = false;
function rlBox() {
  let el = $('rlLive');
  if (!el) { el = document.createElement('div'); el.id = 'rlLive'; el.className = 'rl-host'; $('liveList').before(el); }
  return el;
}
function renderRouletteHost() {
  show('playing');
  if (rl && rlKey === state.round) return;
  rl && rl.destroy(); rlKey = state.round; rlDone = false;
  rl = mountRoulette(rlBox(), {
    roster: state.rp || [], seed: state.seed, now: () => Date.now() - state.rlT0, sfx,
    onEnd: () => setTimeout(finalizeRoulette, 2500),
  });
}
async function finalizeRoulette() {
  if (rlDone || state.phase !== 'playing' || GAMES[state.game].id !== 'roulette') return;
  rlDone = true;
  try {
    const rp = state.rp || [], P = rlPlan(state.seed, rp.length);
    const inGame = new Map(rp.map((x, i) => [x.id, i]));
    players = await B.listPlayers(code);
    const rr = players.map((p) => {
      const i = inGame.get(p.id), joined = i != null, ok = joined && !P.dead.has(i);
      return { id: p.id, name: p.nickname, rank: null, ok, pts: ok ? 2 : 0, text: !joined ? '참여 안 함' : ok ? '살아남음' : '탈락' };
    }).sort((a, b) => b.pts - a.pts || (a.text === '탈락') - (b.text === '탈락') || a.name.localeCompare(b.name));
    for (const p of players) if (rr.find((x) => x.id === p.id && x.ok)) p.total = (p.total || 0) + 2;
    await B.saveTotals(players);
    const done = [...new Set([...(state.done || []), state.game])];
    const hist = [...(state.hist || []), { g: state.game, p: Object.fromEntries(rr.filter((x) => inGame.has(x.id)).map((x) => [x.id, x.pts])) }];
    await setState({ phase: 'round_result', roundResult: rr, board: rankBoard(players), done, hist });
  } catch (e) { console.error(e); rlDone = false; notice('결과를 저장하지 못했어요', esc(e.message || e) + '<br>잠시 뒤 다시 시도해요.', { icon: '😵' }); setTimeout(finalizeRoulette, 3000); }
}

async function finalize() {
  if (finalizing || state.phase !== 'playing') return;
  finalizing = true; cancelAnimationFrame(timerRaf);
  try {
    const fresh = await B.listResults(code, state.round);
    for (const r of fresh) results.set(r.player_id, r);
    players = await B.listPlayers(code);
    const prev = players.some((p) => p.total > 0) ? ranksOf(rankBoard(players)) : {};
    const rr = rankRound(state.game, players, [...results.values()]);
    const pts = new Map(rr.map((x) => [x.id, x.pts]));
    for (const p of players) p.total = (p.total || 0) + (pts.get(p.id) || 0);
    await B.saveTotals(players);
    const done = [...new Set([...(state.done || []), state.game])];
    // 게임별 점수 기록 (최종 발표 때 게임마다 받은 점수를 함께 보여 줌)
    const hist = [...(state.hist || []), { g: state.game, p: Object.fromEntries(rr.map((x) => [x.id, x.pts])) }];
    await setState({ phase: 'round_result', roundResult: rr, board: rankBoard(players, prev), done, hist });
  } catch (e) { console.error(e); notice('결과를 집계하지 못했어요', esc(e.message || e) + '<br>다시 한 번 눌러 주세요.', { icon: '😵' }); finalizing = false; }
}
const ranksOf = (board) => Object.fromEntries((board || []).map((b) => [b.id, b.rank]));

// ---------- 결과 ----------
function podium(el, top) {
  const order = [top[1], top[0], top[2]];
  el.innerHTML = order.map((x, i) => x ? `<div class="p"><div class="nm">${esc(x.name)}</div><b>${x.rank || [2, 1, 3][i]}</b></div>` : '<div class="p"></div>').join('');
}
function renderResult() {
  const g = gameDef(state.game, state.fast, state.sv);
  $('showKey').hidden = !['spot', 'memory', 'cube'].includes(g.id);
  $('resTitle').innerHTML = `${g.emoji} ${g.title} 결과`;
  const rr = state.roundResult || [];
  podium($('podium'), rr.filter((x) => x.rank));
  $('podium').hidden = !!g.noRank; // 순위 없는 게임은 시상대 없이 성공·실패만
  $('resList').innerHTML = rr.map((x, i) => `<li style="animation-delay:${Math.min(i, 25) * 50}ms"><span class="rk">${rankCell(g, x)}</span><span>${esc(x.name)}</span><span class="sub">${esc(x.text)}</span><span class="pts">+${x.pts}</span></li>`).join('');
  show('result'); confetti(180); sfx.win();
}
$('showKey').onclick = async () => {
  const g = GAMES[state.game];
  const mod = g.id === 'spot' ? await import('./games/spot.js') : g.id === 'cube' ? await import('./games/cube.js') : await import('./games/memory.js');
  mod.showKey(state.sv || 0);
};
$('toBoard').onclick = () => setState({ phase: 'lobby' }); // 누적 순위는 올림픽을 끝낼 때만 발표

// 게임마다 받은 점수 (예: 🔍5 🎈4 ⚔️4)
function perGame(hist, id) {
  return `<span class="pg">${(hist || []).filter((h) => h.p[id] != null).map((h) => `<i>${GAMES[h.g].emoji}<b>${h.p[id]}</b></i>`).join('')}</span>`;
}
function renderBoard() {
  const final = state.phase === 'final';
  $('boardTitle').textContent = final ? '🎉 최종 순위 🎉' : '🏆 누적 순위';
  const bd = state.board || [];
  podium($('boardPodium'), bd);
  $('boardPodium').hidden = !final;
  $('boardList').innerHTML = bd.map((x, i) => {
    return `<li style="animation-delay:${Math.min(i, 25) * 50}ms"><span class="rk">${x.rank}등</span><span>${esc(x.name)}</span>${perGame(state.hist, x.id)}<span class="pts">${x.total}점</span></li>`;
  }).join('');
  $('toLobby').textContent = final ? '🎁 새 게임방 만들기' : '게임 고르기 ▶';
  show('board');
  if (final) { confetti(300); setTimeout(() => confetti(200, 0.2), 700); setTimeout(() => confetti(200, 0.8), 1200); sfx.win(); } else sfx.bells();
}
$('toLobby').onclick = async () => {
  if (state.phase !== 'final') return setState({ phase: 'lobby' });
  if (await ask('새 게임방을 만들까요?', '새 코드가 생겨요. 학생들은 새 코드로 다시 들어와요.', { ok: '새 방 만들기', icon: '🎁' })) makeRoom();
};

// ---------- 메뉴 ----------
$('hMenu').onclick = () => ($('menu').hidden = false);
$('mClose').onclick = () => ($('menu').hidden = true);
$('mLobby').onclick = () => { $('menu').hidden = true; finalizing = false; setState({ phase: 'lobby' }); };
function fastLabel() { $('mFast').textContent = state && state.fast ? '⚡ 빠른 테스트 모드 끄기' : '⚡ 빠른 테스트 모드 켜기 (달라진 곳 찾기 관찰 10초)'; $('hFast').hidden = !(state && state.fast); }
$('hMenu').addEventListener('click', fastLabel);
$('mFast').onclick = async () => { await setState({ fast: !state.fast }); fastLabel(); };
$('mReset').onclick = async () => {
  $('menu').hidden = true;
  if (!(await ask('모든 학생의 점수를<br>0점으로 만들까요?', '지금까지 모은 점수가 모두 사라져요.', { ok: '0점으로', icon: '🔄', danger: true }))) return;
  players = await B.listPlayers(code); players.forEach((p) => (p.total = 0));
  await B.saveTotals(players);
  $('menu').hidden = true;
  setState({ phase: 'lobby', board: [], done: [], hist: [] });
};
$('mNew').onclick = async () => { $('menu').hidden = true; if (await ask('지금 방을 닫고<br>새 방을 만들까요?', '새 게임 코드가 생기고, 학생들은 다시 들어와야 해요.', { ok: '새 방 만들기', icon: '🎁', danger: true })) { await closeRoom(code, state); localStorage.removeItem('mg_host'); location.reload(); } };
