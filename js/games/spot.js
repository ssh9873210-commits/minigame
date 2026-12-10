import { SPOT } from '../puzzles.js';
import { makePic, makeMarker } from './finder.js';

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

  // 제출해도 정답은 숨김 → 게임이 모두 끝난 뒤 결과 화면에서 공개 (친구끼리 정답 공유 방지)
  function result() {
    mk.enable(false); submit.disabled = true;
    info.innerHTML = `표시 <b>${mk.count}</b>곳 제출 완료!`;
    ctx.setProgress('제출 완료');
    return { score: mk.evaluate(), marks: mk.list(), revealLater: true };
  }
  submit.onclick = () => {
    if (submit.disabled) return;
    confirmBox(`<b>${mk.count}</b>곳을 표시했어요.<br>제출하면 더 이상 고칠 수 없어요!<br>제출할까요?`, () => ctx.finish(result()));
  };
  return {
    start() { mk.enable(true); },
    snapshot: () => result(),
    reveal() { showAnswers(mk.list()); },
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

/** 내 답 확인하기: 내가 표시한 곳 + 정답 공개 (결과 화면에서 사용) */
export function showAnswers(list) {
  const P = SPOT, aspect = P.w / P.h, total = P.zones.length;
  const m = document.createElement('div'); m.className = 'answer-modal';
  m.innerHTML = `<div class="am-head"><span class="am-title">🔍 내 답 확인</span><span class="mk-info"></span><button class="btn small">닫기 ✕</button></div><div class="spot-wrap"></div>`;
  const wrap = m.querySelector('.spot-wrap'), info = m.querySelector('.mk-info');
  const A = makePic(P.a, aspect), B = makePic(P.b, aspect); wrap.append(A, B);
  document.body.appendChild(m);
  const mk = makeMarker({ pics: [A, B], zones: P.zones, max: total, sfx: { tap() {}, pop() {}, bad() {} } });
  mk.load(list || []);
  const r = mk.review();
  info.innerHTML = `정답 <b>${r.score}</b>개 / ${total}개 <span class="mk-legend"><i class="ok"></i>정답 <i class="bad"></i>오답 <i class="miss"></i>못 찾은 곳</span>`;
  function layout() {
    const W = innerWidth - 24, H = innerHeight - m.querySelector('.am-head').offsetHeight - 24, gap = 10;
    const side = Math.min((W - gap) / 2, H * aspect), stack = Math.min(W, ((H - gap) / 2) * aspect);
    const horiz = side >= stack; wrap.style.flexDirection = horiz ? 'row' : 'column';
    A.style.width = B.style.width = Math.floor(horiz ? side : stack) + 'px';
  }
  layout(); addEventListener('resize', layout);
  m.querySelector('button').onclick = () => { removeEventListener('resize', layout); m.remove(); };
}
