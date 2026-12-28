import { sfx, confetti } from './fx.js';
import { fmtTime } from './scoring.js';
import { gameDef } from './games/index.js';
import { frame, resetFrames } from './perf.js';
import { SPOTS, MEMORY } from './puzzles.js';

// 게임 id 와 파일 이름이 다른 것만
const FILE = { water: 'watersort', link: 'colorlink' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** 게임 파일 받기. 와이파이가 끊겨 실패하면 될 때까지 다시 (한 번 실패한 주소는 브라우저가 기억할 수 있어 주소를 바꿔 요청) */
async function load(id, alive = () => true, onFail) {
  for (let i = 0; alive(); i++) {
    try { return await import(`./games/${FILE[id] || id}.js${i ? '?r=' + i : ''}`); }
    catch (e) { console.warn(e); onFail && onFail(); await wait(Math.min(5000, 700 + i * 800)); }
  }
  return null;
}

/** 게임 설명을 보는 동안 게임 파일과 큰 그림을 미리 받아 둠 */
const kept = [];
export function preloadGame(gameIdx, variant = 0) {
  const def = gameDef(gameIdx, false, variant); if (!def || def.gone) return;
  let tries = 0; load(def.id, () => tries++ < 3).then((m) => m && m.preload && m.preload()).catch(() => {});
  const P = def.id === 'spot' ? SPOTS[variant] : def.id === 'memory' ? MEMORY : null;
  const pics = P ? [P.a, P.b] : def.id === 'hidden' ? ['assets/hidden_winter.webp'] : def.id === 'pair' ? ['img/pair/bg.jpg'] : def.id === 'bear' ? ['img/bear/bg.jpg'] : [];
  kept.length = 0; for (const p of pics) { const im = new Image(); im.src = p; kept.push(im); }
}

/** 한 라운드 실행: 카운트다운 → 게임 → (완료/시간종료) → onSubmit({score, cleared, time_ms}) */
export function runGame(opts) {
  const ctl = { dead: false, game: null, raf: 0, iv: 0, destroy() { this.dead = true; cancelAnimationFrame(this.raf); clearInterval(this.iv); this.game && this.game.destroy && this.game.destroy(); opts.root.innerHTML = ''; } };
  start(opts, ctl).catch((e) => {
    console.error(e); if (ctl.dead) return;
    // 게임을 여는 중 오류가 나면 빈 화면 대신 다시 열기 (진행 상황은 저장된 데서 이어짐)
    const d = document.createElement('div'); d.className = 'overlay-msg'; d.innerHTML = '<div class="big-msg">앗, 게임을 열지 못했어요</div><button class="btn green">🔄 다시 열기</button>';
    d.querySelector('button').onclick = () => location.reload(); opts.root.appendChild(d);
  });
  return ctl;
}

async function start({ root, gameIdx, seed, storeKey, onSubmit, preview = false, fast = false, variant = 0, net = null, lateMs = 0 }, ctl) {
  const def = gameDef(gameIdx, fast, variant);
  root.innerHTML = `
    <div class="hud"><span class="title">${def.emoji} ${def.title}</span><span class="prog" hidden></span><span class="timer">--:--</span></div>
    <div class="tbar"><i></i></div>
    <div class="stage"></div>`;
  const stage = root.querySelector('.stage'), timerEl = root.querySelector('.timer'), progEl = root.querySelector('.prog'), barEl = root.querySelector('.tbar i');
  const mod = await load(def.id, () => !ctl.dead, () => { stage.innerHTML = '<div class="overlay-msg"><div class="big-msg">게임을 불러오는 중... 📡</div></div>'; });
  if (!mod || ctl.dead) return;
  stage.innerHTML = '';
  let startAt = null, done = false, raf = 0;
  const ctx = {
    seed, def, sfx, storeKey, net,
    setProgress(t) { progEl.hidden = !t; progEl.textContent = t; },
    elapsed: () => (startAt ? performance.now() - startAt : 0),
    finish(res) { end(res, false); },
  };
  const game = mod.default(stage, ctx);
  ctl.game = game;

  // 새로고침으로 다시 들어온 경우: 저장된 시작 시각으로 이어서 (진행 상황은 처음부터)
  let resumeElapsed = 0;
  const saved = storeKey && Number(localStorage.getItem(storeKey));
  if (saved && Date.now() - saved < def.limitMs + 60000) resumeElapsed = Date.now() - saved;

  // 게임이 한참 진행된 뒤에 들어온 학생: 선생님 화면과 같은 시각에 끝나게 남은 시간만 줌 (끝까지 못 하고 끊기지 않게)
  else if (lateMs > 3700) resumeElapsed = Math.min(lateMs - 3700, def.limitMs - 5000);

  if (!resumeElapsed) await countdown(stage);
  if (ctl.dead) return;
  startAt = performance.now() - resumeElapsed;
  if (storeKey && !saved) localStorage.setItem(storeKey, String(Date.now() - Math.round(resumeElapsed)));
  try { window.focus(); } catch {} // 키보드가 바로 먹도록
  game.start(resumeElapsed);
  let prev = 0; resetFrames();
  let lastTxt = '', lastFrac = -1, lastWarn = null;
  tick();
  // 다른 앱을 보고 있으면 화면 그리기가 멈춤 → 그때도 시간이 끝나면 기록을 보냄
  ctl.iv = setInterval(() => { if (done || ctl.dead) clearInterval(ctl.iv); else if (document.hidden && ctx.elapsed() >= def.limitMs) end(game.snapshot(), true); }, 1000);

  function tick(now) {
    if (done || ctl.dead) return;
    if (now) { if (prev) frame(now - prev); prev = now; }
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
  if (def.id === 'side') return `니편내편 <b>${r.score}점</b>`;
  if (def.id === 'bubble') return `버블 슈터 <b>${r.score}점</b>`;
  if (def.id === 'snake') return `마지막 길이 <b>${r.score}칸</b>`;
  if (def.id === 'hidden') return `숨은 그림 <b>${r.score}개</b> 찾음${r.score ? ' · ' + fmtTime(r.time_ms) : ''}`;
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
  return r.cleared ? `기록 <b>${fmtTime(r.time_ms)}</b>` : `아쉽게 미완료 (${def.id === 'stairs' ? '최고 ' + r.score + '칸' : def.id === 'numbers' ? r.score + '까지' : def.id === 'gems' ? '빨간 보석 ' + r.score + '개' : def.id === 'sacheon' ? r.score + '라운드' : def.id === 'link' ? r.score + '쌍 연결' : def.id === 'duel' ? '반격 ' + r.score + '번' : def.id === 'davinci' ? '타일 ' + r.score + '개' : def.id === 'pair' ? '짝 ' + r.score + '개' : def.id === 'who' ? r.score + '라운드 성공' : '다음엔 꼭!'})`;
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
