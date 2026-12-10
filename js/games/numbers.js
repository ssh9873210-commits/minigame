import { rng, shuffle, randInt } from '../rng.js';
import { burst } from '../fx.js';

export default function create(stage, ctx) {
  const r = rng(ctx.seed);
  const vals = shuffle(r, Array.from({ length: 25 }, (_, i) => i + 1));
  const decoy = rng(ctx.seed ^ 0x5bd1e995);
  let next = 1, active = false, lockUntil = 0;
  stage.classList.add('g-num');
  stage.innerHTML = `<div class="num-next">다음 숫자 <b>1</b></div><div class="num-grid"></div>`;
  const grid = stage.querySelector('.num-grid'), nextEl = stage.querySelector('.num-next b');
  const cells = vals.map((v, i) => {
    const b = document.createElement('button'); b.className = 'num-cell';
    b.innerHTML = `<span>${v}</span>`; b.dataset.v = v; grid.appendChild(b);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(b, e); });
    return b;
  });
  function tier(b, v) { b.classList.toggle('tier2', v > 25 && v <= 50); b.classList.toggle('tier3', v > 50); }
  function layout() {
    const W = stage.clientWidth - 40, H = stage.clientHeight - 100;
    const s = Math.floor(Math.min(W, H, 620) / 5) - 8;
    grid.style.gridTemplateColumns = `repeat(5, ${s}px)`;
    cells.forEach((c) => { c.style.width = c.style.height = s + 'px'; c.style.fontSize = Math.floor(s * 0.42) + 'px'; });
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  function press(b, e) {
    if (!active || performance.now() < lockUntil) return;
    const v = Number(b.dataset.v);
    if (v === next) {
      ctx.sfx.step(next); 
      const rc = b.getBoundingClientRect(), gr = grid.getBoundingClientRect();
      burst(grid, rc.left - gr.left + rc.width / 2, rc.top - gr.top + rc.height / 2, ['#ffd54f', '#ff5252', '#69f0ae'][next % 3], 12);
      const g = document.createElement('span'); g.className = 'ghost'; g.textContent = v; b.appendChild(g); setTimeout(() => g.remove(), 500);
      // 빈칸 없이: 1~25 → +25, 이후는 51~99 사이 장식 숫자
      const nv = v <= 25 ? v + 25 : 51 + randInt(decoy, 49);
      b.dataset.v = nv;
      const sp = b.querySelector('span'); sp.textContent = nv;
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); tier(b, nv);
      next++;
      ctx.setProgress(`${next - 1} / 50`);
      if (next > 50) { active = false; nextEl.textContent = '🎉'; ctx.finish({ score: 50, cleared: true }); return; }
      nextEl.textContent = next;
    } else {
      ctx.sfx.bad(); lockUntil = performance.now() + 400;
      b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong'); setTimeout(() => b.classList.remove('wrong'), 400);
    }
  }
  ctx.setProgress('0 / 50');
  return {
    start() { active = true; },
    snapshot: () => ({ score: next - 1, cleared: false }),
    stop() { active = false; },
    destroy() { ro.disconnect(); },
  };
}
