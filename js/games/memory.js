import { MEMORY } from '../puzzles.js';
import { makePic, makeMarker, showAnswerView } from './finder.js';
import { fmtTime } from '../scoring.js';

const REVIEW_MS = 4500;

export default function create(stage, ctx) {
  const P = MEMORY, aspect = P.w / P.h, total = P.zones.length, def = ctx.def;
  const T1 = def.observeMs, T2 = def.observeMs + def.gapMs;
  let phase = 'wait', raf = 0, dead = false;
  stage.classList.add('g-memory');
  const wrap = document.createElement('div'); wrap.className = 'spot-wrap';
  const picA = makePic(P.a, aspect), picB = makePic(P.b, aspect);
  picB.style.display = 'none';
  wrap.append(picA, picB);
  const foot = document.createElement('div'); foot.className = 'game-foot';
  const info = document.createElement('div'); info.className = 'mk-info';
  foot.append(info);
  const gap = document.createElement('div'); gap.className = 'mem-gap'; gap.hidden = true;
  const toast = document.createElement('div'); toast.className = 'mk-toast';
  stage.append(wrap, foot, gap, toast);
  new Image().src = P.b; // 두 번째 그림 미리 로드
  const setInfo = (n) => { info.innerHTML = `표시 <b>${n}</b> / ${total}`; ctx.setProgress(`표시 ${n} / ${total}`); };
  const mk = makeMarker({ pics: [picB], zones: P.zones, max: total, sfx: ctx.sfx, onChange: setInfo, toastEl: toast });
  info.innerHTML = '👀 그림을 잘 기억하세요!';
  ctx.setProgress('👀 관찰 시간');

  function layout() {
    const W = stage.clientWidth - 16, H = stage.clientHeight - foot.offsetHeight - 16;
    picA.style.width = picB.style.width = Math.floor(Math.min(W, H * aspect)) + 'px';
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  let lastN = -1;
  function loop() {
    if (dead) return;
    const el = ctx.elapsed();
    if (el < T1) setPhase('observe');
    else if (el < T2) {
      setPhase('gap');
      const n = Math.ceil((T2 - el) / 1000);
      if (n !== lastN) { lastN = n; gap.innerHTML = `<div class="big-msg">달라진 그림이 나와요!</div><b>${n}</b>`; ctx.sfx.count(); }
    } else setPhase('find');
    if (phase !== 'done') raf = requestAnimationFrame(loop);
  }
  function setPhase(p) {
    if (phase === p || phase === 'done') return; phase = p;
    if (p === 'gap') { wrap.style.visibility = 'hidden'; gap.hidden = false; info.innerHTML = '곧 시작해요!'; ctx.setProgress('준비'); }
    if (p === 'find') {
      gap.hidden = true; wrap.style.visibility = ''; picA.style.display = 'none'; picB.style.display = '';
      setInfo(0); mk.enable(true); ctx.sfx.go(); layout();
    }
  }
  function reveal() {
    phase = 'done';
    if (picB.style.display === 'none') { picA.style.display = 'none'; picB.style.display = ''; gap.hidden = true; wrap.style.visibility = ''; }
    const r = mk.review();
    info.innerHTML = `정답 <b>${r.score}</b>개 / ${total}개 <span class="mk-legend"><i class="ok"></i>정답 <i class="bad"></i>오답 <i class="miss"></i>못 찾은 곳</span>`;
    ctx.setProgress(`정답 ${r.score} / ${total}`);
    return { score: r.score, reviewMs: REVIEW_MS };
  }
  return {
    start() { loop(); },
    timer(el) {
      if (el < T1) return { text: '관찰 ' + fmtTime(T1 - el).slice(0, -3), frac: 1 - el / T1, warn: T1 - el < 10000 };
      if (el < T2) return { text: '준비', frac: 0 };
      const left = Math.max(0, def.limitMs - el);
      return { text: fmtTime(left).slice(0, -3), frac: left / def.findMs, warn: left < 10000 };
    },
    snapshot: () => reveal(),
    stop() { mk.enable(false); },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}

/** 정답 공개 (선생님 화면): 원래 그림과 달라진 그림을 나란히 */
export function showKey() { showAnswerView({ P: MEMORY, title: '🧠 달라진 곳 찾기 정답' }); }
