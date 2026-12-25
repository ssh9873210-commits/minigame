// 🏮 등불 켜기: 스위치 6개가 저마다 정해진 등불 여러 개를 켜고 끔. 여러 번 눌러 등불 6개를 모두 밝히면 다음 판 (3판)
// - 스위치마다 연결된 등불은 처음엔 모르고, 한 번 누르면 스위치 아래 점 6개에 표시됨
// - 문제(연결 모양·난이도)는 모두 같고, 등불·스위치 자리만 학생마다 섞음 (옆 사람 답을 그대로 누를 수 없게)
// - 답은 문제마다 딱 한 가지: 눌러야 하는 스위치가 1판 2개 → 2판 3개 → 3판 4개
import { rng, randInt, shuffle } from '../rng.js';

export const N = 6, FULL = 63, STAGES = [2, 3, 4];
const bits = (m) => { let c = 0; for (; m; m &= m - 1) c++; return c; };
/** 스위치 6개의 연결이 서로 겹치지 않는 조합인지 (답이 딱 하나가 되는 조건) */
function independent(sw) {
  const base = [];
  for (let v of sw) { for (const b of base) v = Math.min(v, v ^ b); if (!v) return false; base.push(v); }
  return true;
}
/** k 개를 눌러야 풀리는 문제: sw[i] = 스위치 i 가 바꾸는 등불(비트), start = 처음 켜진 등불 */
export function makePuzzle(r, k) {
  for (;;) {
    const sw = Array.from({ length: N }, () => { let m; do m = 1 + randInt(r, FULL); while (bits(m) < 2 || bits(m) > 3); return m; });
    if (!independent(sw)) continue;
    let used = 0; for (let l = 0; l < N; l++) if (sw.filter((m) => m >> l & 1).length > 1) used++;
    if (used < 5) continue;
    const ans = shuffle(r, [0, 1, 2, 3, 4, 5]).slice(0, k);
    const start = ans.reduce((s, i) => s ^ sw[i], FULL);
    if (bits(start) < 1 || bits(start) > 4) continue;
    return { sw, start, ans };
  }
}
export const makeAll = (seed) => { const r = rng(seed); return STAGES.map((k) => makePuzzle(r, k)); };
/** 자리 섞기: 등불 l → lp[l] 자리, 스위치 i → sp[i] 자리 */
export function permute({ sw, start, ans }, lp, sp) {
  const mv = (m) => { let o = 0; for (let l = 0; l < N; l++) if (m >> l & 1) o |= 1 << lp[l]; return o; };
  const out = []; sw.forEach((m, i) => (out[sp[i]] = mv(m)));
  return { sw: out, start: mv(start), ans: ans.map((i) => sp[i]) };
}

const lampSVG = `<svg viewBox="0 0 100 130" aria-hidden="true"><path d="M50 0v18" stroke="#2A1D14" stroke-width="4"/><path d="M34 24q16-14 32 0" fill="none" stroke="#2A1D14" stroke-width="4"/>
  <rect x="28" y="22" width="44" height="12" rx="5" fill="#8A5A36" stroke="#2A1D14" stroke-width="4"/>
  <path class="lp-glass" d="M26 34h48q14 32 0 66H26q-14-34 0-66z" stroke="#2A1D14" stroke-width="4" stroke-linejoin="round"/>
  <path d="M42 36q-7 31 0 62M58 36q7 31 0 62" fill="none" stroke="#2A1D14" stroke-width="2.5" opacity=".45"/>
  <path class="lp-fire" d="M50 50c10 12 13 19 13 26a13 13 0 0 1-26 0c0-7 6-12 13-26z" fill="#FFF3B8" stroke="#E98A2E" stroke-width="3"/>
  <rect x="24" y="99" width="52" height="11" rx="5" fill="#8A5A36" stroke="#2A1D14" stroke-width="4"/><path d="M50 110v12" stroke="#C9604E" stroke-width="5" stroke-linecap="round"/></svg>`;

export default function create(stage, ctx) {
  const KEY = ctx.storeKey ? ctx.storeKey + '_lamp' : null;
  let sv = null; try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  if (!sv) { // 자리는 기기마다 무작위, 새로고침해도 그대로
    const p = () => shuffle(Math.random, [0, 1, 2, 3, 4, 5]);
    sv = { perm: STAGES.map(() => [p(), p()]), st: 0, on: null, known: 0, down: 0 };
  }
  const puz = makeAll(ctx.seed).map((q, i) => permute(q, ...sv.perm[i]));
  const save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  let active = false, busy = false, dead = false, tid = 0;

  stage.classList.add('g-lamp');
  stage.innerHTML = `<div class="lp-head"><span class="hn-no"></span><span class="lp-cnt"></span></div>
    <div class="lp-lamps">${Array.from({ length: N }, () => `<div class="lp-lamp">${lampSVG}</div>`).join('')}</div>
    <div class="lp-sws">${Array.from({ length: N }, (_, i) => `<button type="button" class="lp-sw" data-i="${i}" aria-label="스위치 ${i + 1}"><span class="lp-key"><i></i></span><b>${i + 1}</b><span class="lp-dots">${'<u></u>'.repeat(N)}</span></button>`).join('')}</div>
    <div class="lp-foot"><span class="lp-tip"></span><button type="button" class="lp-reset">↩ 이 판 처음으로</button></div>`;
  const $ = (q) => stage.querySelector(q), lamps = [...stage.querySelectorAll('.lp-lamp')], sws = [...stage.querySelectorAll('.lp-sw')], tip = $('.lp-tip');

  function draw() {
    const q = puz[Math.min(sv.st, STAGES.length - 1)];
    if (sv.on == null) sv.on = q.start;
    $('.hn-no').innerHTML = `<b>${Math.min(sv.st + 1, STAGES.length)}</b> / ${STAGES.length}판`;
    $('.lp-cnt').textContent = `켜진 등불 ${bits(sv.on)} / ${N}`;
    lamps.forEach((el, l) => el.classList.toggle('on', !!(sv.on >> l & 1)));
    sws.forEach((el, i) => {
      const k = !!(sv.known >> i & 1); el.classList.toggle('known', k); el.classList.toggle('down', !!(sv.down >> i & 1));
      el.querySelectorAll('u').forEach((u, l) => u.classList.toggle('on', k && !!(q.sw[i] >> l & 1)));
    });
    ctx.setProgress(`🏮 ${sv.st}판`);
  }
  function press(i) {
    if (!active || busy) return;
    const q = puz[sv.st]; sv.on ^= q.sw[i]; sv.known |= 1 << i; sv.down ^= 1 << i;
    lamps.forEach((el, l) => { if (q.sw[i] >> l & 1) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } });
    tip.textContent = '같은 스위치를 두 번 누르면 원래대로 돌아와요';
    if (sv.on !== FULL) { ctx.sfx.tap(); draw(); save(); return; }
    // 모두 켜짐
    busy = true; draw(); stage.classList.add('clear'); ctx.sfx.good();
    const last = sv.st + 1 >= STAGES.length; sv.st++;
    ctx.setProgress(`🏮 ${sv.st}판`); tip.textContent = last ? '모든 등불을 밝혔어요! 🎉' : '모두 밝혔어요! 다음 판으로 🏮';
    if (last) { save(); active = false; return ctx.finish(result()); }
    sv.on = null; sv.known = 0; sv.down = 0; save();
    tid = setTimeout(() => { if (dead) return; stage.classList.remove('clear'); busy = false; tip.textContent = '스위치를 눌러 어떤 등불이 바뀌는지 알아봐요'; draw(); save(); }, 1100);
  }
  const result = () => ({ score: Math.min(sv.st, STAGES.length), cleared: sv.st >= STAGES.length });
  sws.forEach((b, i) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(i); }));
  sws.forEach((b, i) => b.addEventListener('click', (e) => { if (e.detail === 0) press(i); })); // 키보드로 누른 경우
  $('.lp-reset').onclick = () => { if (!active || busy) return; sv.on = puz[sv.st].start; sv.down = 0; ctx.sfx.pop(); draw(); save(); };
  const onKey = (e) => { if (!e.repeat && /^[1-6]$/.test(e.key)) press(Number(e.key) - 1); };
  window.addEventListener('keydown', onKey);
  tip.textContent = '스위치를 눌러 어떤 등불이 바뀌는지 알아봐요'; draw();
  window.__lamp = { puz, sv };
  return {
    start() { if (sv.st >= STAGES.length) { ctx.finish(result()); return; } active = true; save(); },
    snapshot: result,
    stop() { active = false; },
    destroy() { dead = true; clearTimeout(tid); window.removeEventListener('keydown', onKey); },
  };
}
