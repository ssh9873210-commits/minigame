import { SPOTS } from '../puzzles.js';
const pick = (v) => SPOTS[v] || SPOTS[0];
import { ask } from '../fx.js';
import { makePic, makeMarker, showAnswerView } from './finder.js';

export default function create(stage, ctx) {
  const P = pick(ctx.def.variant), aspect = P.w / P.h, total = P.zones.length;
  stage.classList.add('g-spot');
  const wrap = document.createElement('div'); wrap.className = 'spot-wrap';
  const A = makePic(P.a, aspect), Bp = makePic(P.b, aspect);
  wrap.append(A, Bp);
  const foot = document.createElement('div'); foot.className = 'game-foot';
  const info = document.createElement('div'); info.className = 'mk-info';
  foot.append(info);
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

  // 제출 버튼 없음: 제한 시간이 끝나면 표시한 곳을 한꺼번에 채점하고 정답을 보여 줌
  function result() {
    const marks = mk.list(), r = mk.review();
    info.innerHTML = `정답 <b>${r.score}</b>개 / ${total}개 <span class="mk-legend"><i class="ok"></i>정답 <i class="bad"></i>오답 <i class="miss"></i>못 찾은 곳</span>`;
    ctx.setProgress(`정답 ${r.score} / ${total}`);
    return { score: r.score, marks, reviewMs: 4500 };
  }
  return {
    start() { mk.enable(true); },
    snapshot: () => result(),
    reveal() { showAnswers(mk.list()); },
    stop() { mk.enable(false); },
    destroy() { ro.disconnect(); document.querySelectorAll('.modal.cfm').forEach((m) => m.remove()); },
  };
}

// 게임 안 안내 창 (선생님 화면과 같은 디자인). 시간이 끝나면 .cfm 으로 찾아 닫음
export function confirmBox(title, msg, yes, opt = {}) {
  ask(title, msg, { ok: '제출!', icon: '📮', cls: 'cfm', ...opt }).then((v) => { if (v) yes(); });
}

/** 내 답 확인하기 (결과 화면에서 사용) */
export function showAnswers(list, v = 0) { showAnswerView({ P: pick(v), marks: list || [], title: '🔍 내 답 확인' }); }
/** 정답 공개 (선생님 화면) */
export function showKey(v = 0) { showAnswerView({ P: pick(v), title: `🔍 틀린 그림 찾기 ${'ABC'[v] || 'A'} 정답` }); }
