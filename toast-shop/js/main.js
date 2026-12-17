// 🍞 토스트집 (단독 게임): 시작 화면 → 3·2·1 → 3분 플레이 → 결과 (최고 점수는 이 기기에 저장)
import createToast from './toast.js';
import { sfx, confetti, isMuted, toggleMute } from './fx.js';

const LIMIT_MS = 180000, BEST_KEY = 'toast_best';
const $ = (id) => document.getElementById(id);
const best = () => Number(localStorage.getItem(BEST_KEY)) || 0;
const fmt = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  document.body.classList.toggle('playing', id === 'play');
}
function showTitle() {
  const b = best();
  $('bestTxt').hidden = !b; $('bestTxt').innerHTML = `🏆 최고 점수 <b>${b.toLocaleString()}</b>점`;
  show('title');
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
    $('resBest').innerHTML = isBest ? '🎉 <b>새 최고 점수!</b>' : `🏆 최고 점수 ${Math.max(old, r.score).toLocaleString()}점`;
    show('result');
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

$('startBtn').onclick = play;
$('againBtn').onclick = play;
$('homeBtn').onclick = showTitle;
$('quitBtn').onclick = () => { if (game && startAt && !done) end(game.snapshot()); };
const mute = $('muteBtn'); const setMute = () => (mute.textContent = isMuted() ? '🔇' : '🔊');
mute.onclick = () => { toggleMute(); setMute(); }; setMute();
showTitle();
