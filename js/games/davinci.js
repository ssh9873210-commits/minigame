// 🎴 다빈치 코드 (1인용 숫자 추리)
// - 0~9 흰·검 타일 20개 중 10개를 골라 왼쪽부터 작은 숫자 순으로 놓음 (같은 숫자는 검은색이 왼쪽)
// - 가려진(세워진) 타일을 눌러 숫자를 맞히면 앞으로 펼쳐짐, 틀리면 8초 기다려야 함
// - 배치는 학생마다 다름 (새로고침해도 같은 배치가 나오도록 학생 기기에 저장)
import { rng, shuffle } from '../rng.js';
import { burst } from '../fx.js';

const N = 10, MAXN = 10, OPEN0 = 1, WAIT_MS = 8000;

/** 타일 10개 (정렬됨) + 처음부터 펼쳐 둘 타일 번호 */
export function makeTiles(seed) {
  const r = rng(seed ^ 0xda71c1);
  // 흰·검 비율은 5:5 또는 6:4 (어느 색이 많을지도 무작위)
  const nb = [4, 5, 6][Math.floor(r() * 3)];
  const pickC = (c, k) => shuffle(r, [...Array(MAXN + 1).keys()]).slice(0, k).map((n) => ({ n, c }));
  const tiles = [...pickC('b', nb), ...pickC('w', N - nb)].sort((a, b) => a.n - b.n || (a.c === 'b' ? -1 : 1));
  const open = shuffle(r, [3, 4, 5]).slice(0, OPEN0); // 힌트: 가운데쯤(4~6번째) 타일 하나를 펼쳐 둠
  return { tiles, open };
}

// 학생마다 다른 배치: 이 판의 저장 키가 있으면 기기에 시드를 저장해 새로고침해도 같은 배치
function mySeed(ctx) {
  const key = ctx.storeKey && ctx.storeKey + '_dv';
  const saved = key && Number(localStorage.getItem(key));
  if (saved) return saved;
  const s = (Math.random() * 2 ** 31) | 0 || 1;
  if (key) localStorage.setItem(key, String(s));
  return s;
}

const faceHTML = (t) => `<b${t.n >= 10 ? ' class="two"' : ''}>${t.n}</b>`;

export default function create(stage, ctx) {
  const { tiles, open: open0 } = makeTiles(mySeed(ctx));
  const opened = tiles.map((_, i) => open0.includes(i));
  let active = false, sel = -1, pick = -1, lockUntil = 0, raf = 0, wrong = 0;

  stage.classList.add('g-davinci');
  stage.innerHTML = `
    <div class="dv-table"><div class="dv-felt">
      <div class="dv-row">${tiles.map((t, i) => `<button class="dv-tile ${t.c}${opened[i] ? ' open' : ''}" data-i="${i}" aria-label="${i + 1}번 타일"><span class="back"><i></i></span><span class="face">${faceHTML(t)}</span></button>`).join('')}</div>
      <div class="dv-pad">
        <div class="dv-q">타일을 골라 숫자를 추리하세요</div>
        <div class="dv-nums">${[...Array(MAXN + 1).keys()].map((n) => `<button data-n="${n}">${n}</button>`).join('')}</div>
        <button class="dv-go" disabled>추리 제출</button>
        <div class="dv-wait" hidden><i></i><span></span></div>
      </div>
    </div></div>`;
  const $ = (s) => stage.querySelector(s);
  const tileEls = [...stage.querySelectorAll('.dv-tile')], numEls = [...stage.querySelectorAll('.dv-nums button')];
  const qEl = $('.dv-q'), goEl = $('.dv-go'), padEl = $('.dv-pad'), waitEl = $('.dv-wait'), waitBar = waitEl.querySelector('i'), waitTx = waitEl.querySelector('span');
  const progress = () => ctx.setProgress(`맞힌 타일 ${opened.filter(Boolean).length} / ${N}`);

  function refresh() {
    tileEls.forEach((el, i) => el.classList.toggle('sel', i === sel));
    numEls.forEach((el, n) => el.classList.toggle('on', n === pick));
    goEl.disabled = sel < 0 || pick < 0 || !active;
    qEl.innerHTML = sel < 0 ? '타일을 골라 숫자를 추리하세요' : `<b class="dot ${tiles[sel].c}"></b>${sel + 1}번째 타일의 숫자는?`;
  }
  const shake = (el) => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
  const locked = () => performance.now() < lockUntil;

  function choose(i) {
    if (!active || opened[i]) return;
    sel = i; ctx.sfx.tap(); refresh();
  }
  function setPick(n) { if (!active) return; pick = n; ctx.sfx.tap(); refresh(); }
  function guess() {
    if (!active || sel < 0 || pick < 0) return;
    if (locked()) { shake(waitEl); return; }
    const i = sel, el = tileEls[i];
    if (tiles[i].n === pick) {
      opened[i] = true; el.classList.add('open', 'flip'); ctx.sfx.good();
      const fr = $('.dv-felt').getBoundingClientRect(), r = el.getBoundingClientRect();
      burst($('.dv-felt'), r.left - fr.left + r.width / 2, r.top - fr.top + r.height / 2, '#F6D77A', 16);
      sel = -1; pick = -1; refresh(); progress();
      if (opened.every(Boolean)) { active = false; refresh(); qEl.textContent = '🎉 모두 맞혔어요!'; ctx.finish({ score: N, cleared: true }); }
    } else {
      wrong++; ctx.sfx.bad(); shake(el);
      const x = document.createElement('span'); x.className = 'dv-x'; x.textContent = pick; el.appendChild(x); setTimeout(() => x.remove(), 1200);
      pick = -1; refresh();
      lockUntil = performance.now() + WAIT_MS; padEl.classList.add('locked'); waitEl.hidden = false;
      cancelAnimationFrame(raf); tick();
    }
  }
  function tick() {
    const left = lockUntil - performance.now();
    if (left <= 0 || !active) { padEl.classList.remove('locked'); waitEl.hidden = true; if (active) ctx.sfx.tap(); return; }
    waitBar.style.transform = `scaleX(${left / WAIT_MS})`;
    waitTx.textContent = `❌ 틀렸어요! ${Math.ceil(left / 1000)}초 뒤에 다시 추리`;
    raf = requestAnimationFrame(tick);
  }

  tileEls.forEach((el, i) => el.addEventListener('click', () => choose(i)));
  numEls.forEach((el, n) => el.addEventListener('click', () => setPick(n)));
  goEl.addEventListener('click', guess);
  let lastKey = 0;
  const onKey = (e) => {
    if (!active) return;
    if (/^[0-9]$/.test(e.key)) { // 1 다음 바로 0을 누르면 10
      const t = performance.now(), d = +e.key;
      setPick(d === 0 && pick === 1 && t - lastKey < 900 ? 10 : d); lastKey = t;
    }
    else if (e.key === 'Enter') guess();
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const d = e.key === 'ArrowRight' ? 1 : -1; let i = sel;
      for (let k = 0; k < N; k++) { i = (i + d + N) % N; if (!opened[i]) { sel = i; refresh(); break; } }
    }
  };
  window.addEventListener('keydown', onKey);

  // 크기: 가로 화면은 한 줄 10개, 세로 화면(휴대폰)은 5개씩 두 줄
  const row = $('.dv-row');
  function layout() {
    const felt = $('.dv-felt'), W = felt.clientWidth - 24, H = felt.clientHeight, two = stage.clientWidth < stage.clientHeight * 0.9;
    row.classList.toggle('two', two);
    const per = two ? 5 : N;
    const tw = Math.floor(Math.min(120, W / (per + (per - 1) * 0.14), (H * (two ? 0.22 : 0.4)) / 1.45));
    stage.style.setProperty('--tw', `${Math.max(30, tw)}px`);
  }
  const ro = new ResizeObserver(layout); ro.observe($('.dv-felt')); layout();

  progress(); refresh();
  window.__dv = { tiles, opened, choose, setPick, guess };
  return {
    start() { active = true; refresh(); },
    snapshot: () => ({ score: opened.filter(Boolean).length, cleared: false }),
    stop() {
      active = false; cancelAnimationFrame(raf); padEl.classList.remove('locked'); waitEl.hidden = true; sel = -1; refresh();
      // 시간이 끝나면 남은 타일을 펼쳐 정답 보여주기
      setTimeout(() => tileEls.forEach((el, i) => { if (!opened[i]) el.classList.add('open', 'late'); }), 600);
    },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); },
  };
}
