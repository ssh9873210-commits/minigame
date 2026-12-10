import { MEMORY } from '../puzzles.js';
import { makePic, hitZone, markFound, markWrong, relPos, dots } from './finder.js';
import { fmtTime } from '../scoring.js';

export default function create(stage, ctx) {
  const P = MEMORY, aspect = P.w / P.h, total = P.zones.length, def = ctx.def;
  const T1 = def.observeMs, T2 = def.observeMs + def.gapMs;
  const found = new Set();
  let phase = 'wait', lockUntil = 0, raf = 0, dead = false;
  stage.classList.add('g-memory');
  const wrap = document.createElement('div'); wrap.className = 'spot-wrap';
  const picA = makePic(P.a, aspect), picB = makePic(P.b, aspect);
  picB.style.display = 'none';
  wrap.append(picA, picB);
  const banner = document.createElement('div'); banner.className = 'mem-banner';
  const foot = document.createElement('div'); foot.className = 'game-foot';
  const d = dots(total); foot.append(d.el); foot.style.visibility = 'hidden';
  const gap = document.createElement('div'); gap.className = 'mem-gap'; gap.hidden = true;
  stage.append(wrap, foot, banner, gap);
  // 두 번째 그림 미리 로드
  new Image().src = P.b;

  function layout() {
    const W = stage.clientWidth - 16, H = stage.clientHeight - foot.offsetHeight - 16;
    const w = Math.floor(Math.min(W, H * aspect));
    picA.style.width = picB.style.width = w + 'px';
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  function loop() {
    if (dead) return;
    const el = ctx.elapsed();
    if (el < T1) { setPhase('observe'); banner.textContent = `👀 잘 기억하세요! ${Math.ceil((T1 - el) / 1000)}초`; }
    else if (el < T2) { setPhase('gap'); gap.innerHTML = `<div class="big-msg">달라진 그림이 나와요!</div><b>${Math.ceil((T2 - el) / 1000)}</b>`; }
    else { setPhase('find'); banner.textContent = `🔍 달라진 곳을 찾아요! (${found.size}/${total})`; }
    raf = requestAnimationFrame(loop);
  }
  function setPhase(p) {
    if (phase === p) return; phase = p;
    if (p === 'gap') { picA.style.visibility = 'hidden'; gap.hidden = false; banner.hidden = true; ctx.sfx.bells(); }
    if (p === 'find') {
      gap.hidden = true; banner.hidden = false; picA.style.display = 'none'; picB.style.display = '';
      foot.style.visibility = 'visible'; ctx.setProgress(`0 / ${total}`); ctx.sfx.go(); layout();
    }
  }
  picB.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (phase !== 'find' || performance.now() < lockUntil) return;
    const [x, y] = relPos(picB, e);
    const hit = hitZone(P.zones, found, x, y);
    if (hit >= 0) {
      found.add(hit); markFound(picB, P.zones[hit], hit); ctx.sfx.good(); d.set(found.size);
      ctx.setProgress(`${found.size} / ${total}`);
      if (found.size === total) { phase = 'done'; setTimeout(() => ctx.finish({ score: total }), 400); }
    } else if (hit === -1) {
      markWrong(picB, x, y); ctx.sfx.bad(); lockUntil = performance.now() + 1000;
      wrap.classList.add('locked'); setTimeout(() => wrap.classList.remove('locked'), 1000);
    }
  });
  return {
    start() { loop(); },
    timer(el) {
      if (el < T1) return { text: '관찰 ' + fmtTime(T1 - el).slice(0, -3), frac: 1 - el / T1 };
      if (el < T2) return { text: '준비', frac: 0 };
      const left = Math.max(0, def.limitMs - el);
      return { text: fmtTime(left).slice(0, -3), frac: left / def.findMs, warn: left < 10000 };
    },
    snapshot: () => ({ score: found.size }),
    stop() { phase = 'done'; },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
