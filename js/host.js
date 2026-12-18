import { getBackend } from './backend.js';
import { startSnow, toggleMute, isMuted, sfx, confetti, esc, ask, notice } from './fx.js';
import { bearDataURL } from './bear.js';
import { GAMES, gameDef, ruleHTML, rulesListHTML } from './games/index.js';
import { rankRound, rankBoard, fmtTime, resultText, rankCell } from './scoring.js';
import { QUESTIONS, TIMELINE, scoreVotes, majority } from './games/vote.js';

const $ = (id) => document.getElementById(id);
startSnow($('snow'), 90);
$('setupBear').src = bearDataURL(220, { arm: 0.8, mood: 'yay' });
$('muteBtn').textContent = isMuted() ? '🔇' : '🔊';
$('muteBtn').onclick = () => ($('muteBtn').textContent = toggleMute() ? '🔇' : '🔊');

const COUNTDOWN_MS = 3700, GRACE_MS = 5000;
let B, code = null, state = null, players = [], results = new Map(), votes = new Map(), unsubs = [], playStart = 0, timerRaf = 0, finalizing = false;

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
    if (r) { $('resumeBox').hidden = false; $('resumeRoom').textContent = `▶ 이어서 진행 (코드 ${saved})`; $('resumeRoom').onclick = () => open(r); }
  }
  show('setup');
})();

$('newRoom').onclick = async () => {
  try {
    let c;
    for (let i = 0; i < 10; i++) { c = String(1000 + Math.floor(Math.random() * 9000)); if (!(await B.getRoom(c))) break; }
    const r = await B.createRoom(c, { phase: 'lobby', round: 0, game: null, done: [], board: [] });
    localStorage.setItem('mg_host', c);
    open(r);
  } catch (e) { console.error(e); $('setupErr').textContent = '방 만들기 실패: ' + (e.message || e); }
};

async function open(r) {
  code = r.code; state = r.state;
  unsubs.forEach((u) => u()); unsubs = [];
  players = await B.listPlayers(code);
  $('hCode').textContent = code; $('codeBig').textContent = code;
  const url = new URL('index.html', location.href); url.search = '';
  $('joinUrl').textContent = url.href.replace(/index\.html$/, '');
  unsubs.push(B.onPlayers(code, (p) => { if (!players.find((x) => x.id === p.id)) { players.push(p); sfx.pop(); renderPlayers(true); updatePlayCount(); } }));
  unsubs.push(B.onVotes(code, (v) => { if (state.phase === 'playing' && v.round === state.round) { votes.set(v.player_id + ':' + v.q, v); } }));
  unsubs.push(B.onResults(code, (row) => { if (state.phase === 'playing' && row.round === state.round && !results.has(row.player_id)) { results.set(row.player_id, row); onResult(); } }));
  if (state.phase === 'playing') { // 새로고침 복구
    results = new Map((await B.listResults(code, state.round)).map((x) => [x.player_id, x]));
    if (GAMES[state.game].id === 'vote') votes = new Map((await B.listVotes(code, state.round)).map((v) => [v.player_id + ':' + v.q, v]));
    playStart = performance.now() - Math.min(Date.now() - (state.startedAt || Date.now()), gameDef(state.game, state.fast).limitMs);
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
  $('gameCards').innerHTML = GAMES.map((g, i) => `<button class="gcard ${state.done.includes(i) ? 'done' : ''}" data-i="${i}"><span class="e">${g.emoji}</span>${g.title}</button>`).join('');
  $('gameCards').querySelectorAll('.gcard').forEach((b) => (b.onclick = () => setState({ phase: 'intro', game: Number(b.dataset.i) })));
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
  setState({ phase: 'final', board: rankBoard(players) });
};

// ---------- 게임 소개 ----------
function renderIntro() {
  const g = GAMES[state.game];
  $('introTitle').innerHTML = `<span class="nw">${g.emoji} ${g.title}</span>`;
  $('introRules').innerHTML = rulesListHTML(g, esc) + (state.fast && g.id === 'memory' ? '<li>⚡ 빠른 테스트 모드: 관찰 10초 · 찾기 30초</li>' : '');
  show('intro');
}
$('introBack').onclick = () => setState({ phase: 'lobby' });
$('startGame').onclick = async () => {
  $('startGame').disabled = true;
  results = new Map(); votes = new Map(); finalizing = false;
  playStart = performance.now();
  await setState({ phase: 'playing', round: (state.round || 0) + 1, seed: Math.floor(Math.random() * 1e9), startedAt: Date.now() });
  $('startGame').disabled = false;
  sfx.go();
};

// ---------- 진행 중 ----------
function renderPlaying() {
  const g = gameDef(state.game, state.fast);
  $('playTitle').innerHTML = `${g.emoji} ${g.title}`;
  $('statLabel').textContent = g.endAfter ? `성공 (${g.endAfter}명이면 종료)` : '제출';
  const isVote = g.id === 'vote';
  $('liveList').hidden = isVote; voteBox().hidden = !isVote;
  renderLive(); show('playing');
  const tick = () => {
    const el = performance.now() - playStart - COUNTDOWN_MS;
    if (isVote) renderVoteLive(el);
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
  const n = g.endAfter ? [...results.values()].filter((r) => r.cleared).length : results.size;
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
  const g = GAMES[state.game];
  const cleared = [...results.values()].filter((r) => r.cleared).length;
  if (results.size >= players.length) setTimeout(finalize, 1200);
  else if (g.endAfter && cleared >= g.endAfter) setTimeout(finalize, 800);
}
$('endNow').onclick = async () => { if (await ask('지금 게임을 끝내고 결과를 집계할까요?', '아직 끝내지 못한 학생은 기록이 없는 것으로 처리돼요.', { ok: '지금 끝내기', icon: '⏱️', danger: true })) finalize(); };

// ---------- 다수결 게임: 선생님 화면 (고르는 동안은 몇 명이 골랐는지만, 시간이 끝나면 양쪽 인원 공개) ----------
function voteBox() {
  let el = $('voteLive');
  if (!el) { el = document.createElement('div'); el.id = 'voteLive'; el.className = 'vt-live'; $('liveList').before(el); }
  return el;
}
let voteKey = '', voteShown = -1;
function renderVoteLive(el) {
  const i = TIMELINE.findIndex(([, , e]) => el < e);
  const box = voteBox();
  if (el < 0 || i < 0) { const k = el < 0 ? 'ready' : 'end'; if (voteKey !== k) { voteKey = k; box.innerHTML = `<div class="vt-live-msg">${el < 0 ? '🗳️ 곧 첫 번째 질문이 나와요!' : '🎉 6문제 끝! 결과를 모으는 중…'}</div>`; } return; }
  const q = QUESTIONS[i], [, a] = TIMELINE[i], reveal = el >= a;
  const c = [0, 0]; for (const v of votes.values()) if (v.q === i) c[v.pick]++;
  const k = `${i}:${reveal}:${c}`; if (voteKey === k) return; voteKey = k;
  const m = majority(c), tot = Math.max(1, c[0] + c[1]);
  const side = (p, [emo, txt]) => `<div class="vl-card ${reveal ? (m === p ? 'win' : m >= 0 ? 'lose' : '') : ''}"><span class="vl-crown">👑</span><span class="vl-emo">${emo}</span><span class="vl-txt">${txt}</span>${reveal ? `<span class="vl-bar"><i style="transform:scaleX(${c[p] / tot})"></i><b>${c[p]}명</b></span>` : ''}</div>`;
  box.innerHTML = `<div class="vl-head">질문 <b>${i + 1}</b> / ${QUESTIONS.length} · ${q.ms > 5000 ? '🤔 8초' : '⚡ 5초'}</div>
    <div class="vl-cards">${side(0, q.a)}<span class="vl-vs">VS</span>${side(1, q.b)}</div>
    <div class="vl-foot">${reveal ? (c[0] + c[1] === 0 ? '아무도 고르지 않았어요' : m < 0 ? '😮 동점! 모두 0점' : `👑 <b>${(m ? q.b : q.a)[1]}</b> 쪽이 다수결! +1점`) : `✋ ${c[0] + c[1]}명이 골랐어요`}</div>`;
  if (reveal && voteShown !== i) { voteShown = i; sfx.bells(); }
}

async function finalize() {
  if (finalizing || state.phase !== 'playing') return;
  finalizing = true; cancelAnimationFrame(timerRaf);
  try {
    const fresh = await B.listResults(code, state.round);
    for (const r of fresh) results.set(r.player_id, r);
    // 다수결 게임: 학생 화면이 계산한 점수 대신 모든 선택을 모아 다시 계산 (늦게 들어온 선택까지 반영)
    if (GAMES[state.game].id === 'vote') {
      const { score } = scoreVotes(await B.listVotes(code, state.round));
      results = new Map([...score].map(([id, sc]) => [id, { player_id: id, score: sc, cleared: false, time_ms: GAMES[state.game].limitMs }]));
    }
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
  const g = GAMES[state.game];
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
  mod.showKey();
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
  $('toLobby').textContent = final ? '로비로' : '게임 고르기 ▶';
  show('board');
  if (final) { confetti(300); setTimeout(() => confetti(200, 0.2), 700); setTimeout(() => confetti(200, 0.8), 1200); sfx.win(); } else sfx.bells();
}
$('toLobby').onclick = () => setState({ phase: 'lobby' });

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
$('mNew').onclick = async () => { $('menu').hidden = true; if (await ask('지금 방을 닫고<br>새 방을 만들까요?', '새 게임 코드가 생기고, 학생들은 다시 들어와야 해요.', { ok: '새 방 만들기', icon: '🎁', danger: true })) { localStorage.removeItem('mg_host'); location.reload(); } };
