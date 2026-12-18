// 🍞 토스트집 (단독 게임): 시작 화면(닉네임) → 3·2·1 → 5분 플레이 → 결과 + 랭킹 (서버 랭킹 · 이 기기 최고 점수)
import createToast from './toast.js?v=20261218b';
import { sfx, confetti, isMuted, toggleMute } from './fx.js?v=20261218b';
import { topRanks, submitScore } from './rank.js?v=20261218b';

const LIMIT_MS = 300000, BEST_KEY = 'toast_best', NICK_KEY = 'toast_nick';
const $ = (id) => document.getElementById(id);
const best = () => Number(localStorage.getItem(BEST_KEY)) || 0;
const fmt = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  document.body.classList.toggle('playing', id === 'play');
}
function showTitle() {
  const b = best();
  $('bestTxt').hidden = !b; $('bestTxt').innerHTML = `🏆 내 최고 점수 <b>${b.toLocaleString()}</b>점`;
  $('nickIn').value = nick; $('nickErr').textContent = '';
  show('title');
  loadBoard('rankTitle');
}

// ── 닉네임 · 랭킹
let nick = (localStorage.getItem(NICK_KEY) || '').slice(0, 10);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function drawBoard(id, rows, me) {
  const ol = $(id);
  if (!rows) { ol.innerHTML = '<li class="empty">랭킹을 불러오지 못했어요.<br>게임은 그대로 할 수 있어요.</li>'; return; }
  if (!rows.length) { ol.innerHTML = '<li class="empty">아직 기록이 없어요.<br>첫 번째 주인공이 되어 보세요!</li>'; return; }
  const medal = ['🥇', '🥈', '🥉'];
  ol.innerHTML = rows.map((r, i) => `<li${r.nickname === me ? ' class="me"' : ''}><span class="n">${medal[i] || i + 1}</span><span class="who">${esc(r.nickname)}</span><span class="pts">${Number(r.score).toLocaleString()}점</span></li>`).join('');
}
async function loadBoard(id) {
  const ol = $(id); if (!ol.children.length) ol.innerHTML = '<li class="empty">랭킹 불러오는 중…</li>';
  try { drawBoard(id, await topRanks(10), nick); } catch { drawBoard(id, null); }
}
function checkNick() {
  const v = $('nickIn').value.replace(/\s+/g, ' ').trim();
  if (!v) { $('nickErr').textContent = '닉네임을 먼저 써 주세요.'; $('nickIn').focus(); return false; }
  if (v.length > 10) { $('nickErr').textContent = '닉네임은 10글자까지 쓸 수 있어요.'; $('nickIn').focus(); return false; }
  nick = v; localStorage.setItem(NICK_KEY, v); $('nickErr').textContent = '';
  return true;
}
async function postScore(r) {
  const el = $('resRank'); el.textContent = '랭킹에 기록하는 중…';
  $('rankResult').innerHTML = '';
  if (Math.round(r.score) <= 0) { el.textContent = '0점은 랭킹에 올라가지 않아요. 다시 도전해 보세요!'; loadBoard('rankResult'); return; }
  try {
    const res = await submitScore(nick, r);
    el.innerHTML = res.improved
      ? `<b>${esc(nick)}</b>님, 랭킹 <b>${res.rank}위</b>에 올랐어요!`
      : `<b>${esc(nick)}</b>님의 랭킹 최고 기록은 ${Number(res.best).toLocaleString()}점 (<b>${res.rank}위</b>)`;
  } catch { el.textContent = '랭킹 서버에 연결하지 못해 기록하지 못했어요.'; }
  loadBoard('rankResult');
}

let game = null, raf = 0, startAt = 0, done = false;
async function play() {
  show('play'); done = false;
  const stage = $('stage'); stage.className = 'stage'; stage.innerHTML = '';
  $('timer').textContent = fmt(LIMIT_MS); $('bar').style.transform = 'scaleX(1)'; $('timer').classList.remove('warn');
  const ctx = {
    seed: (Math.random() * 2 ** 31) | 0, sfx,
    setProgress: (t) => { $('prog').textContent = t; },
    elapsed: () => (startAt ? performance.now() - startAt : 0),
    finish: (r) => end(r),
  };
  startAt = 0;
  game = createToast(stage, ctx);
  await countdown(stage);
  startAt = performance.now();
  game.start();
  tick();
}
function tick() {
  if (done) return;
  const left = Math.max(0, LIMIT_MS - (performance.now() - startAt));
  $('timer').textContent = fmt(left);
  $('bar').style.transform = `scaleX(${left / LIMIT_MS})`;
  $('timer').classList.toggle('warn', left < 10000);
  if (left <= 0) { end(game.snapshot()); return; }
  raf = requestAnimationFrame(tick);
}
function end(r) {
  if (done) return; done = true; cancelAnimationFrame(raf);
  game.stop();
  const old = best(), isBest = r.score > old && r.score > 0;
  if (isBest) localStorage.setItem(BEST_KEY, String(r.score));
  sfx.bells();
  const ov = document.createElement('div'); ov.className = 'overlay-msg';
  ov.innerHTML = `<div class="big-msg">⏰ 영업 끝!</div>`;
  $('stage').appendChild(ov);
  setTimeout(() => {
    game.destroy(); game = null;
    $('resScore').textContent = r.score.toLocaleString();
    $('resDetail').textContent = `성공 ${r.ok}개 · 실패 ${r.bad}개`;
    $('resBest').innerHTML = isBest ? '🎉 <b>새 최고 점수!</b>' : `🏆 내 최고 점수 ${Math.max(old, r.score).toLocaleString()}점`;
    show('result');
    postScore(r);
    if (isBest) { sfx.win(); confetti(140); }
  }, 1600);
}
function countdown(stage) {
  return new Promise((resolve) => {
    const ov = document.createElement('div'); ov.className = 'countdown'; stage.appendChild(ov);
    const seq = ['3', '2', '1', '시작!']; let i = 0;
    (function next() {
      if (i >= seq.length) { ov.remove(); resolve(); return; }
      ov.innerHTML = `<span${i === 3 ? ' style="font-size:120px"' : ''}>${seq[i]}</span>`;
      i === 3 ? sfx.go() : sfx.count();
      i++; setTimeout(next, i === 4 ? 600 : 900);
    })();
  });
}

$('startBtn').onclick = () => { if (checkNick()) play(); };
$('nickForm').onsubmit = (e) => { e.preventDefault(); if (checkNick()) play(); };
$('nickIn').oninput = () => { $('nickErr').textContent = ''; };
$('againBtn').onclick = play;
$('homeBtn').onclick = showTitle;
$('quitBtn').onclick = () => { if (game && startAt && !done) end(game.snapshot()); };
const mute = $('muteBtn'); const setMute = () => (mute.textContent = isMuted() ? '🔇' : '🔊');
mute.onclick = () => { toggleMute(); setMute(); }; setMute();
showTitle();
