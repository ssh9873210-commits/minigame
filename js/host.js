import { readJSON } from './safe.js'; // 맨 먼저
import { getBackend, sleep } from './backend.js';
import { netState, isDown, onBack, keepAwake } from './net.js';
import { JARS, ROUNDS, PICK_MS, jarSVG, settle } from './games/honey.js';
import { startSnow, toggleMute, isMuted, sfx, confetti, esc, ask, notice, choose } from './fx.js';
import { bearDataURL } from './bear.js';
import { GAMES, gameDef, ruleHTML, rulesListHTML, SPOT_TYPES } from './games/index.js';
import { SPOTS } from './puzzles.js';
import { CUBE_TYPES } from './games/cube.js';
import { rankRound, rankBoard, fmtTime, resultText, rankCell } from './scoring.js';
import { minority, noWinWhy, safeQ } from './games/vote.js';
import { mountRoulette, plan as rlPlan } from './games/roulette.js';

const $ = (id) => document.getElementById(id);
const snow = startSnow($('snow'), 90);
$('setupBear').src = bearDataURL(220, { arm: 0.8, mood: 'yay' });
$('muteBtn').textContent = isMuted() ? '🔇' : '🔊';
$('muteBtn').onclick = () => ($('muteBtn').textContent = toggleMute() ? '🔇' : '🔊');

const COUNTDOWN_MS = 3700, GRACE_MS = 5000, LATE_MS = 12000; // 시간이 끝난 뒤 5초는 꼭, 아직 안 온 기록이 있으면 12초까지 기다림
let B, code = null, state = null, players = [], results = new Map(), unsubs = [], playStart = 0, ticker = 0, finalizing = false;

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  $('hbar').hidden = id === 'setup';
  if (id === 'playing') snow.stop(); else snow.resume();
}
/** 진행 화면 갱신: 1초에 10번. 다른 탭·창을 보고 있어도 계속 돌아가게 화면 그리기(rAF)가 아닌 타이머를 씀 */
let off = null; // 서버 시각 - 이 기기 시각
const srvNow = () => Date.now() + (off || 0);
function startTick(fn) { clearInterval(ticker); ticker = setInterval(fn, 100); fn(); }
const setText = (id, t) => { const el = $(id); if (el.textContent !== t) el.textContent = t; };

(async function init() {
  show('setup');
  for (let i = 0; !B; i++) {
    try { B = await getBackend(); $('setupErr').textContent = ''; }
    catch (e) { console.warn(e); $('setupErr').textContent = '인터넷 연결이 불안정해요. 다시 연결하는 중...'; await sleep(Math.min(6000, 1500 + i * 1000)); }
  }
  $('modeBadge').textContent = B.mode === 'local' ? '로컬 테스트 모드 (config.js에 Supabase 키를 넣으면 온라인 모드)' : 'Supabase 연결됨';
  const saved = localStorage.getItem('mg_host');
  if (saved) {
    const r = await B.getRoom(saved).catch(() => null);
    if (!r || !(r.state && r.state.closed)) { // 못 불러왔을 때도 버튼은 보여 주고, 누를 때 다시 받음
      $('resumeBox').hidden = false; $('resumeRoom').textContent = `▶ 이어서 진행 (코드 ${saved})`;
      $('resumeRoom').onclick = async () => {
        try { const now = await B.getRoom(saved); if (!now) { $('resumeBox').hidden = true; localStorage.removeItem('mg_host'); return; } await open(now); }
        catch (e) { console.error(e); $('setupErr').textContent = '방을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'; }
      };
    }
  }
})();

// 방 닫기: 학생 화면은 이 표시를 보고 코드 입력 화면으로 돌아감
async function closeRoom(c, st) {
  if (!c) return;
  try { const cur = st || (await B.getRoom(c))?.state; if (cur && !cur.closed) await B.setState(c, { ...cur, closed: true }); } catch (e) { console.warn(e); }
}
$('newRoom').onclick = () => makeRoom();
async function makeRoom() {
  if (!B || $('newRoom').disabled) return;
  $('newRoom').disabled = true;
  try {
    await closeRoom(localStorage.getItem('mg_host')); // 예전 방에 남아 있던 학생들을 내보냄
    let c;
    for (let i = 0; i < 10; i++) { c = String(1000 + Math.floor(Math.random() * 9000)); if (!(await B.getRoom(c))) break; }
    const r = await B.createRoom(c, { phase: 'lobby', round: 0, game: null, done: [], board: [] });
    localStorage.setItem('mg_host', c);
    await open(r);
  } catch (e) { console.error(e); $('setupErr').textContent = '방 만들기 실패: ' + (e.message || e); }
  finally { $('newRoom').disabled = false; }
}
// 선생님 화면이 켜져 있다는 신호: 1분마다. 신호가 오래 끊기면 학생 화면이 방을 나감
let beat = 0;
function heartbeat() {
  clearInterval(beat);
  beat = setInterval(() => { if (code && state && !state.closed) B.touch(code).catch(() => {}); }, 60000);
}

async function open(r) {
  if (off == null) off = await B.clockOffset();
  const list = await B.listPlayers(r.code), had = r.state.phase === 'playing' ? await B.listResults(r.code, r.state.round) : [];
  code = r.code; state = r.state; players = list; keepAwake();
  unsubs.forEach((u) => u()); unsubs = [];
  heartbeat(); if (!state.closed) B.touch(code).catch(() => {});
  $('hCode').textContent = code; $('codeBig').textContent = code;
  const url = new URL('index.html', location.href); url.search = '';
  $('joinUrl').textContent = url.href.replace(/index\.html$/, '');
  unsubs.push(B.onPlayers(code, addPlayer, syncPlayers, (up) => netState('players', up)));
  unsubs.push(B.onResults(code, addResult, syncResults, (up) => netState('results', up)));
  if (state.phase === 'playing') { // 새로고침 복구
    results = new Map(had.map((x) => [x.player_id, x]));
    playStart = performance.now() - Math.min(srvNow() - (state.startedAt || srvNow()), gameDef(state.game, state.fast, state.sv).limitMs);
  }
  render();
}

// ---------- 놓친 입장·기록 따라잡기 (실시간 알림이 끊겼다 다시 붙었을 때, 화면으로 돌아왔을 때) ----------
function addPlayer(p) { if (players.find((x) => x.id === p.id)) return; players.push(p); sfx.pop(); renderPlayers(true); updatePlayCount(); }
function addResult(row) { if (state.phase !== 'playing' || row.round !== state.round || results.has(row.player_id)) return; results.set(row.player_id, row); onResult(); }
async function syncPlayers() { const c = code; try { const l = await B.listPlayers(c); if (c === code) l.forEach(addPlayer); } catch {} }
const usesResults = () => state && state.phase === 'playing' && !['vote', 'honey', 'roulette'].includes(GAMES[state.game].id);
async function syncResults() { if (!usesResults()) return; const c = code, n = state.round; try { const l = await B.listResults(c, n); if (c === code && n === state.round) l.forEach(addResult); } catch {} }
onBack(() => { if (code && B) { syncPlayers(); syncResults(); } });
let syncN = 0; // 평소엔 10초마다 한 번 확인, 연결이 이상하면 5초마다
setInterval(() => {
  if (!code || !B || !state || state.closed || (++syncN % 2 && !isDown())) return;
  if (state.phase === 'lobby' || state.phase === 'intro' || usesResults()) syncPlayers();
  syncResults();
}, 5000);

/** 방 상태 저장. 끝내 실패하면 화면도 이전 상태로 되돌림 (선생님 화면만 앞서가서 학생과 어긋나지 않게) */
async function setState(patch) {
  const before = state;
  const v = (state.v || 0) + 1; // 순번: 학생 화면이 늦게 도착한 옛 상태를 가려내는 데 씀
  state = { ...state, ...patch, v };
  try { await B.setState(code, state); } catch (e) { state = { ...before, v }; netState('save', false); throw e; }
  netState('save', true);
  render();
}
/** 버튼용: 두 번 눌러도 한 번만, 실패하면 안내 */
let going = false;
async function go(patch) {
  if (going) return false; going = true;
  try { await setState(patch); return true; }
  catch (e) { console.error(e); notice('인터넷 연결이 불안정해요', '바뀐 내용을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.', { icon: '📡' }); return false; }
  finally { going = false; }
}

function render() {
  $('hFast').hidden = !state.fast;
  $('hCount').textContent = players.length;
  clearInterval(ticker);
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
    if (GAMES[i].id === 'spot') { // 틀린 그림 찾기: 그림 유형 A·B 고르기
      const v = await choose('어떤 그림으로 할까요?', SPOTS.map((P, k) => ({ label: `유형 ${SPOT_TYPES[k]}` })), { icon: '🔍' });
      if (v < 0) return;
      return go({ phase: 'intro', game: i, sv: v });
    }
    if (GAMES[i].id === 'cube') { // 큐브 세기: 모형 유형 A·B 고르기 (모형은 미리 보여주지 않음)
      const v = await choose('어떤 모형으로 할까요?', CUBE_TYPES.map((T, k) => ({ label: `유형 ${SPOT_TYPES[k]}` })), { icon: '🧊' });
      if (v < 0) return;
      return go({ phase: 'intro', game: i, sv: v });
    }
    go({ phase: 'intro', game: i, sv: 0 });
  }));
  const n = fresh().length; $('rndGame').innerHTML = `🎲 랜덤 게임 <small>${n ? `남은 ${n}개` : '모두 했어요'}</small>`;
  renderPlayers(false);
  show('lobby');
}
/** 이 방에서 아직 안 한 게임 번호들 (끝까지 한 게임만 '한 것'으로 침) */
const fresh = () => GAMES.flatMap((g, i) => (g.gone || (state.done || []).includes(i) ? [] : [i]));
/** 🎲 랜덤 게임: 안 한 게임 중 하나를 뽑아 보여 주고, 선생님이 정하면 설명 화면으로 */
let drawing = false;
$('rndGame').onclick = async () => {
  if (drawing || going || state.phase !== 'lobby') return; drawing = true;
  try {
    let pool = fresh();
    if (!pool.length) { if (!(await ask('모든 게임을 다 했어요! 🎉', '한 게임까지 모두 넣고 다시 뽑을까요?', { ok: '🎲 다시 뽑기', icon: '🎲' }))) return; pool = GAMES.flatMap((g, i) => (g.gone ? [] : [i])); }
    const i = await drawGame(pool); if (i < 0) return;
    const kinds = { spot: SPOTS.length, cube: CUBE_TYPES.length }[GAMES[i].id] || 1; // 그림·모형 유형이 있는 게임은 유형도 랜덤
    await go({ phase: 'intro', game: i, sv: Math.floor(Math.random() * kinds) });
  } finally { drawing = false; }
};
function drawGame(pool) {
  return new Promise((done) => {
    const m = document.createElement('div'); m.className = 'modal gdlg rnd';
    m.innerHTML = '<div class="card" role="dialog" aria-modal="true"><div class="gd-t">오늘의 게임은…</div><div class="rnd-box"></div><div class="row"><button class="btn gd-no">취소</button><button class="btn gold rnd-re">🎲 다시 뽑기</button><button class="btn green gd-ok">이 게임 하기 ▶</button></div></div>';
    const box = m.querySelector('.rnd-box'), re = m.querySelector('.rnd-re'), ok = m.querySelector('.gd-ok'); let pick = -1, t = 0;
    const face = (i) => { box.innerHTML = `<span class="e">${GAMES[i].emoji}</span><b>${GAMES[i].title}</b>`; };
    const any = (not) => { const l = pool.length > 1 ? pool.filter((x) => x !== not) : pool; return l[Math.floor(Math.random() * l.length)]; };
    function spin() {
      const goal = any(pick); let n = 0, cur = pick; pick = -1; ok.disabled = re.disabled = true; box.classList.remove('hit');
      const steps = pool.length > 1 ? 20 : 0;
      (function next() {
        if (n >= steps) { pick = goal; face(goal); box.classList.add('hit'); sfx.win(); confetti(60); ok.disabled = false; re.disabled = pool.length < 2; ok.focus(); return; }
        cur = any(cur); face(cur); sfx.tap(); n++; t = setTimeout(next, 45 + (n / steps) ** 3 * 260); // 점점 느려짐
      })();
    }
    const close = (v) => { clearTimeout(t); removeEventListener('keydown', onKey, true); m.classList.add('out'); setTimeout(() => m.remove(), 160); done(v); };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(-1); } };
    m.querySelector('.gd-no').onclick = () => close(-1); re.onclick = spin; ok.onclick = () => { if (pick >= 0) close(pick); };
    addEventListener('keydown', onKey, true); document.body.appendChild(m); spin();
  });
}
function renderPlayers(animLast) {
  $('hCount').textContent = players.length;
  $('players').innerHTML = players.length
    ? players.map((p, i) => `<span class="pchip" style="${animLast && i < players.length - 1 ? 'animation:none' : ''}">🎅 ${esc(p.nickname)}<button data-id="${p.id}" title="내보내기">✕</button></span>`).join('')
    : '<div class="big-msg muted">친구들이 들어오기를 기다리는 중... ❄️</div>';
  $('players').querySelectorAll('button[data-id]').forEach((b) => (b.onclick = async () => {
    const p = players.find((x) => x.id === b.dataset.id);
    if (!p || !(await ask(`<b>${esc(p.nickname)}</b> 학생을 내보낼까요?`, '내보내면 그 학생의 점수도 사라져요.', { ok: '내보내기', icon: '👋', danger: true }))) return;
    try { await B.removePlayer(p.id); } catch (e) { console.error(e); return notice('내보내지 못했어요', '잠시 뒤 다시 눌러 주세요.', { icon: '📡' }); }
    players = players.filter((x) => x.id !== p.id); renderPlayers(false);
  }));
}
$('toFinal').onclick = async () => {
  if (!(await ask('미니게임 올림픽을 끝내고<br>최종 순위를 발표할까요?', '두구두구… 모두 화면을 봐 주세요!', { ok: '🏁 발표하기', icon: '🏆' }))) return;
  try { players = await B.listPlayers(code); } catch (e) { console.error(e); return notice('인터넷 연결이 불안정해요', '잠시 뒤 다시 눌러 주세요.', { icon: '📡' }); }
  go({ phase: 'final', board: rankBoard(players), closed: true }); // 최종 발표 = 방 끝 (학생은 새 코드를 입력)
};

// ---------- 게임 소개 ----------
function renderIntro() {
  const g = gameDef(state.game, state.fast, state.sv);
  $('introTitle').innerHTML = `<span class="nw">${g.emoji} ${g.title}</span>`;
  $('introRules').innerHTML = rulesListHTML(g, esc) + (state.fast && g.id === 'memory' ? '<li>⚡ 빠른 테스트 모드: 관찰 10초 · 찾기 30초</li>' : '');
  show('intro');
}
$('introBack').onclick = () => go({ phase: 'lobby' });
let lastRound = 0; // 보낸 줄 몰랐던 라운드 번호를 다시 쓰지 않게
$('startGame').onclick = async () => {
  if ($('startGame').disabled) return;
  $('startGame').disabled = true;
  try {
    const id = GAMES[state.game].id;
    results = new Map(); finalizing = false; voteMode = 'compose';
    if (id === 'roulette') { // 시작할 때 방에 있는 학생이 참가자. 2초 뒤에 모두 같은 시각으로 시작
      players = await B.listPlayers(code);
      if (players.length < 2) return notice('참가자가 2명 이상 있어야 해요', '학생들이 들어온 뒤에 시작해요.', { icon: '🎯' });
    }
    // 보내기가 늦어지면 그만큼 시작 시각도 새로 잡음 (학생들 시간이 깎이지 않게)
    const round = Math.max(state.round || 0, lastRound) + 1, seed = Math.floor(Math.random() * 1e9);
    lastRound = round; playStart = performance.now();
    const at = srvNow();
    const extra = id === 'roulette' ? { rp: players.map((p) => ({ id: p.id, n: p.nickname })), rlT0: at + 2000 } : id === 'honey' ? { hy: { n: 1, sentAt: Date.now() }, hsc: {} } : {};
    await setState({ phase: 'playing', round, hy: null, hsc: null, seed, startedAt: at, srv: off == null ? 0 : 1, vq: null, vn: 0, vscore: {}, ...extra });
    playStart = performance.now(); sfx.go();
  } catch (e) { console.error(e); notice('게임을 시작하지 못했어요', '인터넷 연결을 확인하고 다시 눌러 주세요.', { icon: '📡' }); }
  finally { $('startGame').disabled = false; }
};

// ---------- 진행 중 ----------
function renderPlaying() {
  const g = gameDef(state.game, state.fast, state.sv);
  $('playTitle').innerHTML = `${g.emoji} ${g.title}`;
  $('statLabel').textContent = g.failZero && !g.hideAnswers ? '성공' : '제출'; // 큐브 세기는 진행 중에 정답 수를 숨김
  const isVote = g.id === 'vote', isRl = g.id === 'roulette', isHoney = g.id === 'honey';
  $('liveList').hidden = isVote || isRl || isHoney; voteBox().hidden = !isVote; honeyBox().hidden = !isHoney; $('endNow').hidden = isVote || isRl || isHoney;
  document.querySelector('#playing .play-stats').hidden = isRl; rlBox().hidden = !isRl;
  if (isVote) return renderVoteHost();
  if (isRl) return renderRouletteHost();
  if (isHoney) return renderHoneyHost();
  renderLive(); show('playing');
  const tick = () => {
    const el = performance.now() - playStart - COUNTDOWN_MS;
    const left = g.limitMs - Math.max(0, el);
    setText('playTimer', el < 0 ? '준비' : left > 0 ? fmtTime(left).slice(0, -3) : '기록 모으는 중');
    if (left < -GRACE_MS + 1500 && !swept) { swept = true; syncResults(); } // 알림으로 못 받은 기록이 있는지 한 번 더 확인
    if (left < -GRACE_MS && (results.size >= players.length || left < -LATE_MS)) finalize();
  };
  let swept = false;
  startTick(tick);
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
  if (results.size >= players.length) { const n = state.round; setTimeout(() => { if (state.round === n) finalize(); }, 1200); }
}
$('endNow').onclick = async () => { if (await ask('지금 게임을 끝내고 결과를 집계할까요?', '아직 끝내지 못한 학생은 기록이 없는 것으로 처리돼요.', { ok: '지금 끝내기', icon: '⏱️', danger: true })) finalize(); };

// ---------- 소수결 게임: 선생님이 질문을 내고, 시간이 끝나면 바로 집계해서 소수 쪽에 +1점 ----------
// state.vq = { n, q, a:[이모지, 글], b:[이모지, 글], ms, sentAt, res?:{cnt, maj} }, state.vscore = { 학생id: 이번 소수결 게임 점수 }
const VOTE_GRACE = 1200; // 학생 화면에 늦게 도착한 선택까지 기다리는 시간
let voteMode = 'compose', voteKey = '', closing = false, voteRetry = 0;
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
      if (left < -VOTE_GRACE && Date.now() > voteRetry) closeQuestion();
    } else $('playTimer').textContent = vq ? '결과' : '-';
    drawVoteBox();
  };
  startTick(tick);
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
// 점수 저장 뒤 화면 전환만 실패했을 때, 다시 집계해도 점수가 두 번 더해지지 않게 계산 결과를 남겨 둠 (새로고침해도 유지)
const pendKey = () => 'mg_pend_' + code;
function getPend(tag) { const p = readJSON(pendKey()); return p && p.tag === tag ? p : null; }
async function commit(tag, make) {
  let p = getPend(tag);
  if (!p) { p = { tag, ...(await make()) }; localStorage.setItem(pendKey(), JSON.stringify(p)); }
  await B.saveTotals(p.players); players = p.players;
  await setState(p.patch);
  localStorage.removeItem(pendKey());
}
async function closeQuestion() {
  const vq = state.vq;
  if (closing || !vq || vq.res) return;
  closing = true;
  try {
   await commit(`v${state.round}:${vq.n}`, async () => {
    const vs = (await B.listVotes(code, state.round)).filter((v) => v.q === vq.n);
    const cnt = [0, 0]; vs.forEach((v) => cnt[v.pick]++);
    const maj = minority(cnt), win = new Set(maj < 0 ? [] : vs.filter((v) => v.pick === maj).map((v) => v.player_id)); // maj = 점수 받는 쪽(소수)
    const players = await B.listPlayers(code);
    const vscore = { ...(state.vscore || {}) };
    for (const p of players) if (win.has(p.id)) { p.total = (p.total || 0) + 1; vscore[p.id] = (vscore[p.id] || 0) + 1; }
    // 게임별 점수 기록: 이번 소수결 게임 한 줄에 계속 더함
    const hist = (state.hist || []).filter((h) => !(h.g === state.game && h.r === state.round));
    hist.push({ g: state.game, r: state.round, p: Object.fromEntries(players.map((p) => [p.id, vscore[p.id] || 0])) });
    voteMode = 'result';
    return { players, patch: { vq: { ...vq, res: { cnt, maj } }, vscore, hist, board: rankBoard(players) } };
   });
  } catch (e) { console.error(e); voteRetry = Date.now() + 2000; netState('save', false); } // 2초 뒤 저절로 다시 집계
  finally { closing = false; }
}
async function endVote() {
  if (!(await ask('소수결 게임을 끝낼까요?', `지금까지 질문 ${state.vn || 0}개 · 받은 점수는 이미 더해졌어요.`, { ok: '끝내기', icon: '🗳️' }))) return;
  try { players = await B.listPlayers(code); } catch (e) { console.error(e); return notice('인터넷 연결이 불안정해요', '잠시 뒤 다시 눌러 주세요.', { icon: '📡' }); }
  const vs = state.vscore || {}, nq = state.vn || 0;
  const rr = players.map((p) => ({ id: p.id, name: p.nickname, rank: null, ok: false, pts: vs[p.id] || 0, text: `소수결 ${vs[p.id] || 0}번 / ${nq}문제` }))
    .sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name));
  await go({ phase: 'round_result', roundResult: rr, board: rankBoard(players), done: [...new Set([...(state.done || []), state.game])], vq: null });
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
  };
  startTick(tick);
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
    roster: state.rp || [], seed: state.seed, now: () => srvNow() - state.rlT0, sfx,
    onEnd: () => setTimeout(finalizeRoulette, 2500),
  });
}
async function finalizeRoulette() {
  if (rlDone || state.phase !== 'playing' || GAMES[state.game].id !== 'roulette') return;
  rlDone = true;
  try {
    const rp = state.rp || [], P = rlPlan(state.seed, rp.length);
    const inGame = new Map(rp.map((x, i) => [x.id, i]));
   await commit('l' + state.round, async () => {
    const players = await B.listPlayers(code);
    const rr = players.map((p) => {
      const i = inGame.get(p.id), joined = i != null, ok = joined && !P.dead.has(i);
      return { id: p.id, name: p.nickname, rank: null, ok, pts: ok ? 2 : 0, text: !joined ? '참여 안 함' : ok ? '살아남음' : '탈락' };
    }).sort((a, b) => b.pts - a.pts || (a.text === '탈락') - (b.text === '탈락') || a.name.localeCompare(b.name));
    for (const p of players) if (rr.find((x) => x.id === p.id && x.ok)) p.total = (p.total || 0) + 2;
    const done = [...new Set([...(state.done || []), state.game])];
    const hist = [...(state.hist || []), { g: state.game, p: Object.fromEntries(rr.filter((x) => inGame.has(x.id)).map((x) => [x.id, x.pts])) }];
    return { players, patch: { phase: 'round_result', roundResult: rr, board: rankBoard(players), done, hist } };
   });
  } catch (e) { console.error(e); rlDone = false; netState('save', false); setTimeout(finalizeRoulette, 3000); }
}

async function finalize() {
  if (finalizing || state.phase !== 'playing') return;
  finalizing = true; clearInterval(ticker);
  const round = state.round;
  try {
   await commit('g' + round, async () => {
    const fresh = await B.listResults(code, state.round);
    for (const r of fresh) results.set(r.player_id, r);
    const players = await B.listPlayers(code);
    const prev = players.some((p) => p.total > 0) ? ranksOf(rankBoard(players)) : {};
    const rr = rankRound(state.game, players, [...results.values()]);
    const pts = new Map(rr.map((x) => [x.id, x.pts]));
    for (const p of players) p.total = (p.total || 0) + (pts.get(p.id) || 0);
    const done = [...new Set([...(state.done || []), state.game])];
    // 게임별 점수 기록 (최종 발표 때 게임마다 받은 점수를 함께 보여 줌)
    const hist = [...(state.hist || []), { g: state.game, p: Object.fromEntries(rr.map((x) => [x.id, x.pts])) }];
    return { players, patch: { phase: 'round_result', roundResult: rr, board: rankBoard(players, prev), done, hist } };
   });
  } catch (e) { // 통신이 끊기면 저절로 다시 집계 (학생 기록은 서버에 그대로 있음)
    console.error(e); netState('save', false); finalizing = false; setText('playTimer', '다시 연결 중');
    setTimeout(() => { if (state.phase === 'playing' && state.round === round) finalize(); }, 3000);
  }
}
const ranksOf = (board) => Object.fromEntries((board || []).map((b) => [b.id, b.rank]));

// ---------- 결과 ----------
function podium(el, top) {
  const order = [top[1], top[0], top[2]];
  el.innerHTML = order.map((x, i) => x ? `<div class="p"><div class="nm">${esc(x.name)}</div><b>${x.rank || [2, 1, 3][i]}</b></div>` : '<div class="p"></div>').join('');
}
function renderResult() {
  const g = gameDef(state.game, state.fast, state.sv);
  $('showKey').hidden = !['spot', 'memory', 'cube', 'hidden'].includes(g.id);
  $('resTitle').innerHTML = `${g.emoji} ${g.title} 결과`;
  const rr = state.roundResult || [];
  podium($('podium'), rr.filter((x) => x.rank));
  $('podium').hidden = !!g.noRank; // 순위 없는 게임은 시상대 없이 성공·실패만
  $('resList').innerHTML = rr.map((x, i) => `<li style="animation-delay:${Math.min(i, 25) * 50}ms"><span class="rk">${rankCell(g, x)}</span><span>${esc(x.name)}</span><span class="sub">${esc(x.text)}</span><span class="pts">+${x.pts}</span></li>`).join('');
  show('result'); confetti(180); sfx.win();
}
$('showKey').onclick = async () => {
  const g = GAMES[state.game];
  const mod = g.id === 'spot' ? await import('./games/spot.js') : g.id === 'cube' ? await import('./games/cube.js') : g.id === 'hidden' ? await import('./games/hidden.js') : await import('./games/memory.js');
  mod.showKey(state.sv || 0);
};
$('toBoard').onclick = () => go({ phase: 'lobby' }); // 누적 순위는 올림픽을 끝낼 때만 발표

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
  if (state.phase !== 'final') return go({ phase: 'lobby' });
  if (await ask('새 게임방을 만들까요?', '새 코드가 생겨요. 학생들은 새 코드로 다시 들어와요.', { ok: '새 방 만들기', icon: '🎁' })) makeRoom();
};

// ---------- 메뉴 ----------
$('hMenu').onclick = () => ($('menu').hidden = false);
$('mClose').onclick = () => ($('menu').hidden = true);
$('mLobby').onclick = () => { $('menu').hidden = true; finalizing = false; go({ phase: 'lobby' }); };
function fastLabel() { $('mFast').textContent = state && state.fast ? '⚡ 빠른 테스트 모드 끄기' : '⚡ 빠른 테스트 모드 켜기 (달라진 곳 찾기 관찰 10초)'; $('hFast').hidden = !(state && state.fast); }
$('hMenu').addEventListener('click', fastLabel);
$('mFast').onclick = async () => { await go({ fast: !state.fast }); fastLabel(); };
$('mReset').onclick = async () => {
  $('menu').hidden = true;
  if (!(await ask('모든 학생의 점수를<br>0점으로 만들까요?', '지금까지 모은 점수가 모두 사라져요.', { ok: '0점으로', icon: '🔄', danger: true }))) return;
  try { players = await B.listPlayers(code); players.forEach((p) => (p.total = 0)); await B.saveTotals(players); }
  catch (e) { console.error(e); return notice('초기화하지 못했어요', '잠시 뒤 다시 눌러 주세요.', { icon: '📡' }); }
  go({ phase: 'lobby', board: [], done: [], hist: [] });
};
$('mNew').onclick = async () => { $('menu').hidden = true; if (await ask('지금 방을 닫고<br>새 방을 만들까요?', '새 게임 코드가 생기고, 학생들은 다시 들어와야 해요.', { ok: '새 방 만들기', icon: '🎁', danger: true })) { await closeRoom(code, state); localStorage.removeItem('mg_host'); localStorage.removeItem(pendKey()); location.reload(); } };
