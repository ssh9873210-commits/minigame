import { sfx, confetti } from './fx.js';
import { fmtTime } from './scoring.js';
import { GAMES } from './games/index.js';

const loaders = {
  spot: () => import('./games/spot.js'),
  water: () => import('./games/watersort.js'),
  stairs: () => import('./games/stairs.js'),
  memory: () => import('./games/memory.js'),
  numbers: () => import('./games/numbers.js'),
};

/** 한 라운드 실행: 카운트다운 → 게임 → (완료/시간종료) → onSubmit({score, cleared, time_ms}) */
export function runGame(opts) {
  const ctl = { dead: false, game: null, raf: 0, destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.game && this.game.destroy && this.game.destroy(); opts.root.innerHTML = ''; } };
  start(opts, ctl).catch((e) => console.error(e));
  return ctl;
}

async function start({ root, gameIdx, seed, storeKey, onSubmit, preview = false }, ctl) {
  const def = GAMES[gameIdx];
  root.innerHTML = `
    <div class="hud"><span class="title">${def.emoji} ${def.title}</span><span class="prog" hidden></span><span class="timer">--:--</span></div>
    <div class="tbar"><i></i></div>
    <div class="stage"></div>`;
  const stage = root.querySelector('.stage'), timerEl = root.querySelector('.timer'), progEl = root.querySelector('.prog'), barEl = root.querySelector('.tbar i');
  const mod = await loaders[def.id]();
  let startAt = null, done = false, raf = 0;
  const ctx = {
    seed, def, sfx,
    setProgress(t) { progEl.hidden = !t; progEl.textContent = t; },
    elapsed: () => (startAt ? performance.now() - startAt : 0),
    finish(res) { end(res, false); },
  };
  if (ctl.dead) return;
  const game = mod.default(stage, ctx);
  ctl.game = game;

  // 새로고침으로 다시 들어온 경우: 저장된 시작 시각으로 이어서 (진행 상황은 처음부터)
  let resumeElapsed = 0;
  const saved = storeKey && Number(localStorage.getItem(storeKey));
  if (saved && Date.now() - saved < def.limitMs + 60000) resumeElapsed = Date.now() - saved;

  if (!resumeElapsed) await countdown(stage);
  if (ctl.dead) return;
  startAt = performance.now() - resumeElapsed;
  if (storeKey && !saved) localStorage.setItem(storeKey, String(Date.now()));
  game.start(resumeElapsed);
  tick();

  function tick() {
    if (done || ctl.dead) return;
    const el = ctx.elapsed();
    const left = Math.max(0, def.limitMs - el);
    const custom = game.timer && game.timer(el);
    timerEl.textContent = custom ? custom.text : fmtTime(left).slice(0, -3);
    const frac = custom ? custom.frac : left / def.limitMs;
    barEl.style.transform = `scaleX(${frac})`;
    timerEl.classList.toggle('warn', custom ? !!custom.warn : left < 10000);
    if (left <= 0) { end(game.snapshot(), true); return; }
    raf = ctl.raf = requestAnimationFrame(tick);
  }
  function end(res, timeout) {
    if (done || ctl.dead) return; done = true; cancelAnimationFrame(raf);
    const time_ms = timeout ? def.limitMs : Math.min(def.limitMs, Math.round(ctx.elapsed()));
    game.stop && game.stop();
    const out = { score: res.score | 0, cleared: !!res.cleared, time_ms };
    if (res.cleared) { sfx.win(); confetti(140); } else if (timeout && !res.reviewMs) sfx.bells();
    const ov = document.createElement('div'); ov.className = 'overlay-msg';
    ov.innerHTML = `<div class="big-msg">${timeout ? '⏰ 시간 종료!' : res.cleared ? '🎉 완료!' : '📮 제출 완료!'}</div>
      <div class="card center" style="font-size:24px">${recordText(def, out)}<div class="muted" style="font-size:18px;margin-top:8px">${preview ? '미리보기 모드' : '다른 친구들을 기다리는 중... 🎄'}</div></div>`;
    setTimeout(() => stage.appendChild(ov), res.reviewMs || (res.cleared ? 900 : 200));
    onSubmit && onSubmit(out);
  }
}

export function recordText(def, r) {
  if (def.rank === 'scoreTime') return `정답 <b>${r.score}</b>개 · ${fmtTime(r.time_ms)}`;
  if (def.rank === 'score') return `정답 <b>${r.score}</b>개`;
  return r.cleared ? `기록 <b>${fmtTime(r.time_ms)}</b>` : `아쉽게 미완료 (${def.id === 'stairs' ? '최고 ' + r.score + '칸' : def.id === 'numbers' ? r.score + '까지' : '다음엔 꼭!'})`;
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
