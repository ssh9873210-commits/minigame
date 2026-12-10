import { SPOT } from '../puzzles.js';
import { makePic, makeMarker } from './finder.js';

export const REVIEW_MS = 4500;

export default function create(stage, ctx) {
  const P = SPOT, aspect = P.w / P.h, total = P.zones.length;
  stage.classList.add('g-spot');
  const wrap = document.createElement('div'); wrap.className = 'spot-wrap';
  const A = makePic(P.a, aspect), Bp = makePic(P.b, aspect);
  wrap.append(A, Bp);
  const foot = document.createElement('div'); foot.className = 'game-foot';
  const info = document.createElement('div'); info.className = 'mk-info';
  const submit = document.createElement('button'); submit.className = 'btn green'; submit.textContent = '📮 정답 제출';
  foot.append(info, submit);
  const toast = document.createElement('div'); toast.className = 'mk-toast';
  stage.append(wrap, foot, toast);
  const setInfo = (n) => { info.innerHTML = `표시 <b>${n}</b> / ${total}`; ctx.setProgress(`표시 ${n} / ${total}`); };
  const mk = makeMarker({ pics: [A, Bp], zones: P.zones, max: total, sfx: ctx.sfx, onChange: setInfo, toastEl: toast });
  setInfo(0);

  function layout() {
    const W = stage.clientWidth - 16, H = stage.clientHeight - foot.offsetHeight - 16, gap = 10;
    const side = Math.min((W - gap) / 2, H * aspect);
    const stack = Math.min(W, ((H - gap) / 2) * aspect);
    const horiz = side >= stack;
    wrap.style.flexDirection = horiz ? 'row' : 'column';
    A.style.width = Bp.style.width = Math.floor(horiz ? side : stack) + 'px';
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  function reveal() {
    const r = mk.review();
    submit.disabled = true;
    info.innerHTML = `정답 <b>${r.score}</b>개 / ${total}개 <span class="mk-legend"><i class="ok"></i>정답 <i class="bad"></i>오답 <i class="miss"></i>못 찾은 곳</span>`;
    ctx.setProgress(`정답 ${r.score} / ${total}`);
    r.score >= 7 ? ctx.sfx.win() : ctx.sfx.bells();
    return { score: r.score, reviewMs: REVIEW_MS };
  }
  submit.onclick = () => {
    if (submit.disabled) return;
    confirmBox(`<b>${mk.count}</b>곳을 표시했어요.<br>제출하면 더 이상 고칠 수 없어요!<br>제출할까요?`, () => ctx.finish(reveal()));
  };
  return {
    start() { mk.enable(true); },
    snapshot: () => reveal(),
    stop() { mk.enable(false); submit.disabled = true; },
    destroy() { ro.disconnect(); document.querySelectorAll('.modal.cfm').forEach((m) => m.remove()); },
  };
}

export function confirmBox(html, yes) {
  const m = document.createElement('div'); m.className = 'modal cfm';
  m.innerHTML = `<div class="card">${html}<div class="row"><button class="btn ghost" style="color:var(--ink)">취소</button><button class="btn green">제출!</button></div></div>`;
  const [no, ok] = m.querySelectorAll('button');
  no.onclick = () => m.remove(); ok.onclick = () => { m.remove(); yes(); };
  document.body.appendChild(m);
}
