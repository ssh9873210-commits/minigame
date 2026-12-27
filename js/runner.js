import { sfx, confetti } from './fx.js';
import { fmtTime } from './scoring.js';
import { gameDef } from './games/index.js';

const loaders = {
  spot: () => import('./games/spot.js'),
  water: () => import('./games/watersort.js'),
  stairs: () => import('./games/stairs.js'),
  memory: () => import('./games/memory.js'),
  numbers: () => import('./games/numbers.js'),
  parking: () => import('./games/parking.js'),
  cube: () => import('./games/cube.js'),
  gems: () => import('./games/gems.js'),
  fire: () => import('./games/fire.js'),
  link: () => import('./games/colorlink.js'),
  balloon: () => import('./games/balloon.js'),
  duel: () => import('./games/duel.js'),
  toast: () => import('./games/toast.js'),
  davinci: () => import('./games/davinci.js'),
  bear: () => import('./games/bear.js'),
  pair: () => import('./games/pair.js'),
  vote: () => import('./games/vote.js'),
  who: () => import('./games/who.js'),
  train: () => import('./games/train.js'),
  roulette: () => import('./games/roulette.js'),
  greed: () => import('./games/greed.js'),
  fly: () => import('./games/fly.js'),
  honey: () => import('./games/honey.js'),
  lamp: () => import('./games/lamp.js'),
  pond: () => import('./games/pond.js'),
  cave: () => import('./games/cave.js'),
  liar: () => import('./games/liar.js'),
  penguin: () => import('./games/penguin.js'),
  blocks: () => import('./games/blocks.js'),
  hidden: () => import('./games/hidden.js'),
  snake: () => import('./games/snake.js'),
  tower: () => import('./games/tower.js'),
  bubble: () => import('./games/bubble.js'),
};

/** 한 라운드 실행: 카운트다운 → 게임 → (완료/시간종료) → onSubmit({score, cleared, time_ms}) */
export function runGame(opts) {
  const ctl = { dead: false, game: null, raf: 0, destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.game && this.game.destroy && this.game.destroy(); opts.root.innerHTML = ''; } };
  start(opts, ctl).catch((e) => console.error(e));
  return ctl;
}

async function start({ root, gameIdx, seed, storeKey, onSubmit, preview = false, fast = false, variant = 0, net = null }, ctl) {
  const def = gameDef(gameIdx, fast, variant);
  root.innerHTML = `
    <div class="hud"><span class="title">${def.emoji} ${def.title}</span><span class="prog" hidden></span><span class="timer">--:--</span></div>
    <div class="tbar"><i></i></div>
    <div class="stage"></div>`;
  const stage = root.querySelector('.stage'), timerEl = root.querySelector('.timer'), progEl = root.querySelector('.prog'), barEl = root.querySelector('.tbar i');
  const mod = await loaders[def.id]();
  let startAt = null, done = false, raf = 0;
  const ctx = {
    seed, def, sfx, storeKey, net,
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
  let lastTxt = '', lastFrac = -1, lastWarn = null;
  tick();

  function tick() {
    if (done || ctl.dead) return;
    const el = ctx.elapsed();
    const left = Math.max(0, def.limitMs - el);
    const custom = game.timer && game.timer(el);
    // 글자·클래스는 바뀔 때만 건드림 (매 프레임 DOM 을 고치면 태블릿에서 버벅임)
    const txt = custom ? custom.text : fmtTime(left).slice(0, -3);
    if (txt !== lastTxt) { timerEl.textContent = lastTxt = txt; }
    const frac = custom ? custom.frac : left / def.limitMs;
    const fr = Math.round(frac * 400) / 400;
    if (fr !== lastFrac) { barEl.style.transform = `scaleX(${lastFrac = fr})`; }
    const warn = custom ? !!custom.warn : left < 10000;
    if (warn !== lastWarn) timerEl.classList.toggle('warn', lastWarn = warn);
    if (left <= 0) { end(game.snapshot(), true); return; }
    raf = ctl.raf = requestAnimationFrame(tick);
  }
  function end(res, timeout) {
    if (done || ctl.dead) return; done = true; cancelAnimationFrame(raf);
    const time_ms = res.at ? Math.min(def.limitMs, res.at) /* 최고 기록을 낸 시각 */ : timeout ? def.limitMs : Math.min(def.limitMs, Math.round(ctx.elapsed()));
    game.stop && game.stop();
    const out = { score: res.score | 0, cleared: !!res.cleared, time_ms };
    if (res.marks) out.marks = res.marks;
    // 정답 여부를 숨기는 게임은 맞아도 축하 효과 없음
    const celebrate = res.cleared && !res.revealLater;
    if (celebrate) { sfx.win(); confetti(140); } else if (timeout && !res.reviewMs) sfx.bells();
    const ov = document.createElement('div'); ov.className = 'overlay-msg';
    ov.innerHTML = `<div class="big-msg">${timeout ? '⏰ 시간 종료!' : celebrate ? '🎉 완료!' : def.id === 'balloon' ? '🎈 게임 끝!' : def.id === 'vote' ? '🗳️ 게임 끝!' : def.id === 'honey' ? '🍯 게임 끝!' : '📮 제출 완료!'}</div>
      <div class="card center" style="font-size:24px">${recordText(def, out)}${res.revealLater ? '<div style="font-size:19px;margin-top:6px;color:var(--green)">🤫 정답은 게임이 모두 끝나면 공개돼요!</div>' : ''}<div class="muted" style="font-size:18px;margin-top:8px">${preview ? '미리보기 모드' : '다른 친구들을 기다리는 중... 🎄'}</div>${preview && res.revealLater ? '<button class="btn small gold" style="margin-top:12px">(미리보기) 정답 확인하기</button>' : ''}</div>`;
    const rb = ov.querySelector('button'); if (rb) rb.onclick = () => game.reveal && game.reveal();
    setTimeout(() => stage.appendChild(ov), res.reviewMs || (celebrate ? 900 : 200));
    onSubmit && onSubmit(out);
  }
}

export function recordText(def, r) {
  if (def.id === 'cube') return r.score > 0 ? `내 답 <b>${r.score}</b>개 · ${fmtTime(r.time_ms)}` : '시간 안에 제출하지 못했어요';
  if (def.hideAnswers) return `표시 <b>${(r.marks || []).length}</b>곳 제출 · ${fmtTime(r.time_ms)}`;
  if (def.id === 'penguin') return `물고기 <b>${r.score}마리</b> · ${fmtTime(r.time_ms)}에 달성`;
  if (def.id === 'bubble') return `버블 슈터 <b>${r.score}점</b>`;
  if (def.id === 'tower') return `탑 높이 <b>${r.score}층</b>`;
  if (def.id === 'snake') return `마지막 길이 <b>${r.score}칸</b>`;
  if (def.id === 'hidden') return `숨은 그림 <b>${r.score}개</b> 찾음${r.score ? ' · ' + fmtTime(r.time_ms) : ''}`;
  if (def.id === 'blocks') return `최고 <b>${r.score}점</b> · ${fmtTime(r.time_ms)}에 달성`;
  if (def.id === 'liar') return r.cleared ? `3라운드 모두 성공! <b>${fmtTime(r.time_ms)}</b>` : `<b>${r.score}라운드</b> 성공`;
  if (def.rank === 'scoreTime') return `정답 <b>${r.score}</b>개 · ${fmtTime(r.time_ms)}`;
  if (def.id === 'stairs') return `<b>${r.score}</b>계단`;
  if (def.id === 'pond') return `가장 멀리 <b>${r.score}줄</b>`;
  if (def.id === 'fly') return `<b>${r.score}m</b> 날았어요`;
  if (def.id === 'fire' || def.id === 'balloon' || def.id === 'toast' || def.id === 'bear') return `<b>${r.score}</b>점`;
  if (def.id === 'honey') return `꿀 <b>${r.score}점</b>을 모았어요`;
  if (def.id === 'vote') return `소수결 <b>${r.score}</b>번 성공`;
  if (def.id === 'train') return `제 역에 도착 <b>${r.score}</b>대`;
  if (def.id === 'greed') return r.cleared ? `두 기회 중 최고 <b>${r.score}점</b>` : '💣 <b>두 번 모두 폭탄!</b> 0점';
  if (def.id === 'roulette') return r.cleared ? '🎉 <b>살아남았어요!</b> (+2점)' : '💥 <b>맞았어요…</b> (0점)';
  if (def.rank === 'score') return `정답 <b>${r.score}</b>개`;
  if (def.id === 'duel') return r.cleared ? '🏆 <b>고블린 처치!</b>' : `아쉽게 실패 (반격 ${r.score}번)`;
  return r.cleared ? `기록 <b>${fmtTime(r.time_ms)}</b>` : `아쉽게 미완료 (${def.id === 'stairs' ? '최고 ' + r.score + '칸' : def.id === 'numbers' ? r.score + '까지' : def.id === 'gems' ? '빨간 보석 ' + r.score + '개' : def.id === 'link' ? r.score + '쌍 연결' : def.id === 'duel' ? '반격 ' + r.score + '번' : def.id === 'davinci' ? '타일 ' + r.score + '개' : def.id === 'pair' ? '짝 ' + r.score + '개' : def.id === 'who' ? r.score + '라운드 성공' : '다음엔 꼭!'})`;
}

function countdown(stage) {
  return new Promise((resolve) => {
    const ov = document.createElement('div'); ov.className = 'countdown'; stage.appendChild(ov);
    const seq = ['3', '2', '1', '시작!']; let i = 0;
    (function next() {
      if (i >= seq.length) { ov.remove(); resolve(); return; }
      ov.innerHTML = `<span${i === 3 ? ' style="font-size:120px"' : ''}>${seq[i]}</span>`;
      i === 3 ? sfx.cdGo() : sfx.cd(i);
      i++; setTimeout(next, i === 4 ? 600 : 900);
    })();
  });
}
