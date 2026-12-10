import { SPOT } from '../puzzles.js';
import { makePic, hitZone, markFound, markWrong, relPos, dots } from './finder.js';

export default function create(stage, ctx) {
  const P = SPOT, aspect = P.w / P.h, total = P.zones.length;
  const found = new Set();
  let locked = true, lockUntil = 0;
  stage.classList.add('g-spot');
  const wrap = document.createElement('div'); wrap.className = 'spot-wrap';
  const A = makePic(P.a, aspect), Bp = makePic(P.b, aspect);
  wrap.append(A, Bp);
  const foot = document.createElement('div'); foot.className = 'game-foot';
  const d = dots(total);
  const submit = document.createElement('button'); submit.className = 'btn green'; submit.textContent = '📮 정답 제출';
  foot.append(d.el, submit);
  stage.append(wrap, foot);
  ctx.setProgress(`0 / ${total}`);

  function layout() {
    const W = stage.clientWidth - 16, H = stage.clientHeight - foot.offsetHeight - 16, gap = 10;
    const side = Math.min((W - gap) / 2, H * aspect);
    const stack = Math.min(W, ((H - gap) / 2) * aspect);
    const horiz = side >= stack;
    wrap.style.flexDirection = horiz ? 'row' : 'column';
    const w = Math.floor(horiz ? side : stack);
    A.style.width = Bp.style.width = w + 'px';
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  function onTap(e) {
    e.preventDefault();
    if (locked || performance.now() < lockUntil) return;
    const pic = e.currentTarget;
    const [x, y] = relPos(pic, e);
    const hit = hitZone(P.zones, found, x, y);
    if (hit >= 0) {
      found.add(hit);
      markFound(A, P.zones[hit], hit); markFound(Bp, P.zones[hit], hit);
      ctx.sfx.good(); d.set(found.size); ctx.setProgress(`${found.size} / ${total}`);
      if (found.size === total) { locked = true; setTimeout(() => ctx.finish({ score: total }), 400); }
    } else if (hit === -1) {
      markWrong(pic, x, y); ctx.sfx.bad();
      lockUntil = performance.now() + 1000;
      wrap.classList.add('locked'); setTimeout(() => wrap.classList.remove('locked'), 1000);
    }
  }
  A.addEventListener('pointerdown', onTap); Bp.addEventListener('pointerdown', onTap);
  submit.onclick = () => {
    if (locked) return;
    confirmBox(`${found.size}개 찾았어요. 제출하면 더 찾을 수 없어요!<br>제출할까요?`, () => { locked = true; ctx.finish({ score: found.size }); });
  };
  return {
    start() { locked = false; },
    snapshot: () => ({ score: found.size }),
    stop() { locked = true; submit.disabled = true; },
    destroy() { ro.disconnect(); },
  };
}

export function confirmBox(html, yes) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card">${html}<div class="row"><button class="btn ghost" style="color:var(--ink)">취소</button><button class="btn green">제출!</button></div></div>`;
  const [no, ok] = m.querySelectorAll('button');
  no.onclick = () => m.remove(); ok.onclick = () => { m.remove(); yes(); };
  document.body.appendChild(m);
}
