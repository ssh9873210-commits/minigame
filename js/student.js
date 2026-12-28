import { readJSON, cleanOld } from './safe.js'; // 맨 먼저
import { getBackend, isTemporary, stateKey, sleep } from './backend.js';
import { netState, isDown, onBack, keepAwake } from './net.js';
import { startSnow, toggleMute, isMuted, sfx, confetti, esc } from './fx.js';
import { bearDataURL } from './bear.js';
import { GAMES, gameDef, ruleHTML, rulesListHTML } from './games/index.js';
import { runGame, preloadGame } from './runner.js';
import { rankCell } from './scoring.js';
import { liveVote } from './games/vote.js';
import { liveHoney } from './games/honey.js';
import { liveRoulette } from './games/roulette.js';

const $ = (id) => document.getElementById(id);
const snow = startSnow($('snow'));
$('joinBear').src = $('waitBear').src = bearDataURL(220, { arm: 0.6 });
$('muteBtn').textContent = isMuted() ? '🔇' : '🔊';
$('muteBtn').onclick = () => ($('muteBtn').textContent = toggleMute() ? '🔇' : '🔊');

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  document.body.classList.toggle('playing', id === 'play');
  if (id === 'play') snow.stop(); else snow.resume();
}

const params = new URLSearchParams(location.search);
let B, me = null, room = null, runner = null, runnerRound = null, unsub = null, lastPhaseKey = '';

// ---------- 미리보기: index.html?play=1 (1~12) ----------
if (params.has('play')) {
  const gi = Math.max(0, Math.min(GAMES.length - 1, Number(params.get('play')) - 1));
  show('play');
  runGame({ root: $('play'), gameIdx: gi, seed: Number(params.get('seed')) || 12345, preview: true, fast: params.has('fast'), variant: Number(params.get('v')) || 0, onSubmit: (r) => console.log('result', r) });
} else {
  init();
}

async function init() {
  const saved = readJSON('mg_me');
  $('nick').value = (saved && saved.nickname) || localStorage.getItem('mg_nick') || '';
  $('code').value = params.get('code') || (saved && saved.code) || '';
  // 자동 재입장 (새로고침 대비). 인터넷이 잠깐 안 되는 것이면 입장 화면으로 내보내지 않고 될 때까지 다시 시도
  if (saved) { show('wait'); $('waitMsg').textContent = '게임방에 다시 들어가는 중... 🎄'; } else show('join');
  for (let i = 0; ; i++) {
    try {
      B = B || (await getBackend());
      $('modeBadge').textContent = B.mode === 'local' ? '로컬 테스트 모드' : '';
      netState('boot', true);
      if (!saved || me) return;
      const [r, p] = await Promise.all([B.getRoom(saved.code), B.getPlayer(saved.id), syncClock()]);
      if (me) return; // 기다리는 동안 직접 입장함
      if (r && p && !roomOver(r)) { me = p; flushOutbox(); return enter(r); }
      localStorage.removeItem('mg_me'); show('join');
      if (r && p) { $('code').value = params.get('code') || ''; $('joinErr').textContent = '지난 게임방은 끝났어요. 새 코드를 입력해요!'; }
      return;
    } catch (e) {
      console.warn(e); netState('boot', false);
      if (saved && !me) $('waitMsg').textContent = '인터넷이 불안정해요. 다시 연결하는 중... 📡';
      await sleep(Math.min(8000, 1000 + i * 1000) + Math.random() * 500);
    }
  }
}

let joining = false;
$('joinForm').onsubmit = async (e) => {
  e.preventDefault();
  const code = $('code').value.trim(), nick = $('nick').value.trim();
  $('joinErr').textContent = '';
  if (!code || !nick) { $('joinErr').textContent = '코드와 닉네임을 모두 입력해요!'; return; }
  if (joining) return; // 여러 번 눌러도 한 번만
  joining = true; const btn = $('joinForm').querySelector('button'); btn.disabled = true;
  try {
    B = B || (await getBackend());
    const r = await B.getRoom(code);
    if (!r) { $('joinErr').textContent = '그런 게임방이 없어요. 코드를 확인해요!'; sfx.bad(); return; }
    if (roomOver(r)) { $('joinErr').textContent = '이미 끝난 게임방이에요. 선생님께 새 코드를 물어봐요!'; sfx.bad(); return; }
    [me] = await Promise.all([B.joinPlayer(code, nick), syncClock()]);
    localStorage.setItem('mg_me', JSON.stringify({ code, id: me.id, nickname: me.nickname }));
    localStorage.setItem('mg_nick', nick);
    sfx.bells();
    enter(r);
  } catch (err) { console.error(err); $('joinErr').textContent = isTemporary(err) ? '인터넷 연결이 불안정해요. 잠시 뒤 다시 눌러요!' : '접속 오류: ' + (err.message || err); }
  finally { joining = false; btn.disabled = false; }
};

// ---------- 방이 끝났는지 ----------
// 닫힌 방(최종 발표·새 방 만들기)이거나, 2시간 넘게 아무 변화가 없던 방은 들어갈 수 없음
const STALE_MS = 2 * 3600 * 1000, HOST_GONE_MS = 12 * 60 * 1000;
function roomOver(r) {
  const s = r.state || {};
  if (s.closed) return true;
  const t = Date.parse(r.updated_at || r.created_at || '');
  return t > 0 && Date.now() - t > STALE_MS;
}
// 선생님 화면이 1분마다 보내는 신호(updated_at)가 12분 넘게 안 바뀌면 방을 나감 (기기 시계와 상관없이 '바뀌었는지'만 봄)
let stamp = '', stampAt = 0;
function seen(r) { const t = r.updated_at || ''; if (t !== stamp) { stamp = t; stampAt = performance.now(); } }
setInterval(async () => {
  if (!me || !room || (room.state || {}).phase === 'final') return;
  if (document.body.classList.contains('playing')) return; // 게임 중에는 끊지 않음
  if (performance.now() - stampAt < HOST_GONE_MS) return;
  try { const r = await B.getRoom(me.room_code); if (r) { room = r; seen(r); } } catch { return; }
  if (performance.now() - stampAt >= HOST_GONE_MS) leave('선생님 화면이 닫혀서 게임방이 끝났어요. 새 코드를 입력해요!');
}, 60000);

function leave(msg) {
  unsub && unsub(); unsub = null; clearTimeout(peekT); netState('room', true);
  runner && runner.destroy(); runner = null; runnerRound = null;
  localStorage.removeItem('mg_me');
  me = null; room = null; lastPhaseKey = '';
  $('code').value = ''; $('joinErr').textContent = msg || '';
  show('join');
}
$('newCode').onclick = () => leave('');

function enter(r) {
  room = r; seen(r); cleanOld(r.code); keepAwake();
  unsub && unsub();
  unsub = B.onRoom(r.code, (row) => {
    // 방 상태(state)가 크면 '시각만 바뀐' 알림에 state가 빠져 올 수 있음 → 기존 상태를 그대로 두고 새로 받아 옴 (게임이 끊기지 않게)
    if (!row || row.state == null || typeof row.state !== 'object') { if (room) { room = { ...room, updated_at: row && row.updated_at || room.updated_at }; seen(room); } refetch(); return; }
    take(row);
  }, refetch, (up) => netState('room', up));
  render(); peekLater();
}
/** 새로 받은 방 상태 적용. 늦게 도착한 옛날 응답이 새 상태를 덮어 게임이 꺼지는 일을 막음 */
function take(row) {
  if (!room || row.code !== room.code) return;
  if ((row.state || {}).v < (room.state || {}).v) return; // v: 선생님 화면이 저장할 때마다 1씩 커지는 순번
  room = row; seen(row); render();
}
let fetching = false;
async function refetch() {
  if (!me || fetching) return;
  fetching = true;
  try { const r = await B.getRoom(me.room_code); if (r && me) take(r); } catch {} finally { fetching = false; }
}
// 실시간 알림을 놓쳤는지 가끔 짧게 확인 (연결이 이상하면 자주). 학생마다 시각을 흩어 한꺼번에 몰리지 않게
let peekT = 0;
function peekLater() {
  clearTimeout(peekT);
  peekT = setTimeout(async () => {
    if (!me || !room) return;
    if (document.visibilityState === 'visible') {
      try {
        const p = await B.peekRoom(me.room_code);
        if (me && room && p) { if (p.key !== stateKey(room.state)) await refetch(); else if (p.updated_at !== room.updated_at) { room = { ...room, updated_at: p.updated_at }; seen(room); } }
      } catch {}
    }
    if (me) peekLater();
  }, (isDown() ? 4000 : 15000) * (0.8 + Math.random() * 0.4));
}
onBack(() => { if (me) { refetch(); flushOutbox(); peekLater(); } });

// 서버 시각 - 이 기기 시각(ms). 기기마다 시계가 달라도 선생님 화면과 시간을 맞추는 데 씀 (못 재면 null)
let off = null;
async function syncClock() { if (off == null) off = await B.clockOffset(); }
/** 게임이 시작되고 얼마나 지나서 들어왔는지(ms). 8초 이내면 0 (제시간) */
function lateBy(s) { if (!s.srv || off == null || !s.startedAt) return 0; const l = Date.now() + off - s.startedAt; return l > 8000 ? l : 0; }

// ---------- 결과 보관함: 보내기에 실패해도 기기에 남겨 두고, 받아 줄 때까지 다시 보냄 ----------
const OUT = 'mg_outbox';
let flushing = false;
function putOutbox(row) { const l = readJSON(OUT, []).filter((x) => !(x.r.room_code === row.room_code && x.r.round === row.round && x.r.player_id === row.player_id)); l.push({ r: row, at: Date.now() }); localStorage.setItem(OUT, JSON.stringify(l)); flushOutbox(); }
async function flushOutbox() {
  if (flushing || !B) return;
  flushing = true;
  try {
    for (let i = 0; ;) {
      const x = readJSON(OUT, [])[0]; if (!x) break;
      let done = Date.now() - x.at > 2 * 3600 * 1000;
      if (!done) try { await B.submitResult(x.r); done = true; } catch (e) { console.warn(e); done = !isTemporary(e); }
      if (done) { localStorage.setItem(OUT, JSON.stringify(readJSON(OUT, []).filter((y) => y.at !== x.at))); netState('send', true); i = 0; }
      else { netState('send', false); await sleep(Math.min(6000, 1000 + i++ * 1000)); }
    }
  } finally { flushing = false; }
}

const doneKey = (round) => `mg_done_${me.room_code}_${round}`;

function render() {
  if (!me || !room) return;
  const s = room.state || {};
  // 선생님이 새 방을 만들어 이 방이 닫히면 바로 코드 입력 화면으로
  if (s.closed && s.phase !== 'final') return leave('선생님이 새 게임방을 만들었어요. 새 코드를 입력해요!');
  const isVote = s.phase === 'playing' && GAMES[s.game] && GAMES[s.game].id === 'vote';
  const isHoney = s.phase === 'playing' && GAMES[s.game] && GAMES[s.game].id === 'honey';
  const key = s.phase + ':' + s.round + (isHoney && s.hy ? `:${s.hy.n}:${s.hy.res ? 1 : 0}` : '') + (isVote && s.vq ? `:${s.vq.n}:${s.vq.res ? 1 : 0}` : '');
  if (s.phase !== 'playing' && runner) { runner.destroy(); runner = null; runnerRound = null; }
  if (key === lastPhaseKey && s.phase !== 'lobby') return;
  lastPhaseKey = key;
  $('meChip').textContent = '🎅 ' + me.nickname;
  const myBoard = (s.board || []).find((b) => b.id === me.id);
  switch (s.phase) {
    case 'intro': {
      const g = gameDef(s.game, s.fast, s.sv);
      $('introTitle').innerHTML = `<span class="nw">${g.emoji} ${g.title}</span>`;
      $('introRules').innerHTML = rulesListHTML(g, esc) + (s.fast && g.id === 'memory' ? '<li>⚡ 빠른 테스트 모드: 관찰 10초 · 찾기 30초</li>' : '');
      show('intro'); sfx.bells(); preloadGame(s.game, s.sv); break; // 설명을 읽는 동안 게임을 미리 받아 둠
    }
    case 'playing': {
      if (isVote) { // 소수결 게임: 선생님이 질문을 낼 때마다 방 상태로 받음
        if (!runner || runnerRound !== s.round || !runner.update) { runner && runner.destroy(); show('play'); runnerRound = s.round; runner = liveVote($('play'), { me, round: s.round, B, sfx }); }
        runner.update(s);
        break;
      }
      if (isHoney) { // 꿀단지 나누기: 라운드 시작·결과를 방 상태로 받음
        if (!runner || runnerRound !== s.round || !runner.update) { runner && runner.destroy(); show('play'); runnerRound = s.round; runner = liveHoney($('play'), { me, round: s.round, B, sfx }); }
        runner.update(s);
        break;
      }
      if (GAMES[s.game] && GAMES[s.game].id === 'roulette') { // 러시안 룰렛: 선생님 화면과 같은 시각에 같은 장면을 봄 (누를 것 없음)
        if (!runner || runnerRound !== s.round) { runner && runner.destroy(); show('play'); runnerRound = s.round; runner = liveRoulette($('play'), { roster: s.rp || [], seed: s.seed, t0: s.srv && off != null ? s.rlT0 - off : s.rlT0, meId: me.id, sfx, emoji: GAMES[s.game].emoji }); }
        break;
      }
      const done = localStorage.getItem(doneKey(s.round));
      if (done) { show('wait'); $('waitMsg').textContent = '제출 완료! 결과를 기다리는 중... ⏳'; break; }
      if (runner && runnerRound === s.round) break;
      show('play');
      runnerRound = s.round;
      runner = runGame({
        root: $('play'), gameIdx: s.game, seed: s.seed, fast: !!s.fast, variant: s.sv || 0, storeKey: `mg_start_${me.room_code}_${s.round}`, lateMs: lateBy(s),
        onSubmit: (res) => {
          localStorage.setItem(doneKey(s.round), JSON.stringify(res));
          putOutbox({ room_code: me.room_code, round: s.round, player_id: me.id, score: res.score, cleared: res.cleared, time_ms: res.time_ms });
        },
      });
      break;
    }
    case 'round_result': renderResult(s); break;
    case 'leaderboard': case 'final': renderBoard(s); break;
    default:
      show('wait');
      $('waitMsg').textContent = '선생님이 게임을 시작할 때까지 기다려요';
      $('meTotal').textContent = myBoard && myBoard.total ? `지금까지 내 점수 ${myBoard.total}점` : ''; // 순위는 올림픽이 끝날 때 발표
  }
}

function renderResult(s) {
  const g = gameDef(s.game, s.fast, s.sv);
  $('resTitle').innerHTML = `${g.emoji} ${g.title} 결과`;
  const rr = s.roundResult || [];
  const mine = rr.find((x) => x.id === me.id);
  $('resMine').innerHTML = mine
    ? `${g.id === 'roulette' ? (mine.ok ? '<b>🎉 살아남았어요!</b>' : mine.text === '탈락' ? '<b>💥 맞았어요…</b>' : '<b>이번 판은 구경했어요</b>') : g.noRank ? (g.rank === 'clearTime' ? (mine.ok ? '<b>🏆 성공!</b>' : '<b>아쉬워요!</b>') : mine.pts >= 4 ? '<b>🎉 잘했어요!</b>' : '<b>수고했어요!</b>') : mine.rank ? `<b>${mine.rank}등</b>` : g.id === 'cube' || g.rank === 'score' ? '<b>아쉬워요!</b>' : '<b>완주 실패</b>'} · ${esc(mine.text)}<br>${mine.pts > 0 ? `<span style="color:var(--green)">+${mine.pts}점 획득!</span>` : `<span style="color:#8B5A3C">${g.id === 'cube' ? '정답을 맞히지 못해' : g.id === 'vote' ? '아쉽지만' : '시간 안에 끝내지 못해'} 이번엔 0점이에요</span>`}`
    : '이번 게임에는 참여하지 않았어요';
  // 틀린 그림 찾기: 내 답 확인 (정답은 게임이 끝난 뒤에만 공개)
  const saved = readJSON(doneKey(s.round));
  if (g.id === 'spot' && saved && saved.marks) {
    $('resMine').insertAdjacentHTML('beforeend', '<br><button class="btn small gold" id="myAns" style="margin-top:10px">🔍 내 답 확인하기</button>');
    $('myAns').onclick = async () => (await import('./games/spot.js')).showAnswers(saved.marks, s.sv || 0);
  }
  $('resList').innerHTML = rr.map((x, i) => li(rankCell(g, x), x.name, x.text, '+' + x.pts, x.id === me.id, i)).join('');
  show('result');
  if (mine && ((mine.rank && mine.rank <= 3) || (g.noRank && (g.rank === 'clearTime' || g.id === 'roulette' ? mine.ok : mine.pts >= 4)))) { confetti(160); sfx.win(); } else sfx.bells();
  scrollMe('resList');
}
function renderBoard(s) {
  const final = s.phase === 'final';
  $('boardTitle').textContent = final ? '🎉 최종 순위 🎉' : '🏆 누적 순위';
  $('boardNext').hidden = !final;
  if (final) localStorage.removeItem('mg_me'); // 최종 발표로 방이 끝남 → 새로고침하면 코드 입력 화면
  const bd = s.board || [];
  const mine = bd.find((x) => x.id === me.id);
  const myGames = (s.hist || []).filter((h) => h.p[me.id] != null).map((h) => `${GAMES[h.g].emoji}${h.p[me.id]}`).join(' ');
  $('boardMine').innerHTML = mine ? `나는 <b>${mine.rank}등</b> · 총 ${mine.total}점${myGames ? `<div style="font-size:.75em;margin-top:4px">${myGames}</div>` : ''}` : '';
  $('boardList').innerHTML = bd.map((x, i) => {
    return li(x.rank + '등', x.name, '', x.total + '점', x.id === me.id, i, true);
  }).join('');
  show('board');
  if (final && mine && mine.rank <= 3) { confetti(220); sfx.win(); } else sfx.bells();
  scrollMe('boardList');
}
function li(rk, name, sub, pts, isMe, i, rawSub) {
  return `<li class="${isMe ? 'me' : ''}" style="animation-delay:${Math.min(i, 20) * 40}ms"><span class="rk">${rk}</span><span>${esc(name)}</span><span class="sub">${rawSub ? sub : esc(sub)}</span><span class="pts">${pts}</span></li>`;
}
function scrollMe(id) { setTimeout(() => { const el = $(id).querySelector('.me'); el && el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 400); }
