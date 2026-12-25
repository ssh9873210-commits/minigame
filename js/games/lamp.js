// 🏮 등불 켜기: 스위치 6개가 저마다 정해진 등불 2~3개를 켜고 끔. 여러 번 눌러 등불 6개를 모두 밝히면 성공 (1판)
// - 어떤 스위치가 어떤 등불과 이어졌는지는 알려 주지 않음: 눌러 보며 직접 기억해야 함
// - 문제(연결 모양·난이도)는 모두 같고, 등불·스위치 자리만 학생마다 섞음 (옆 사람 답을 그대로 누를 수 없게)
// - 답은 딱 한 가지(스위치 4개). 한 번 누르면 GAP 동안 쉬어서 마구 누르기보다 살펴보는 쪽이 유리함
import { rng, randInt, shuffle } from '../rng.js';

export const N = 6, FULL = 63, PRESS = 4, GAP = 400; // 눌러야 하는 스위치 수 · 한 번 누른 뒤 쉬는 시간(ms)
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
    if (bits(start) < 1 || bits(start) > 3) continue;
    return { sw, start, ans };
  }
}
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
  if (!sv || !sv.lp) { // 자리는 기기마다 무작위, 새로고침해도 그대로
    const p = () => shuffle(Math.random, [0, 1, 2, 3, 4, 5]);
    sv = { lp: p(), sp: p(), on: null, down: 0 };
  }
  const q = permute(makePuzzle(rng(ctx.seed), PRESS), sv.lp, sv.sp);
  if (sv.on == null) sv.on = q.start;
  const save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  let active = false, rest = 0, tid = 0;

  stage.classList.add('g-lamp');
  stage.innerHTML = `<div class="lp-lamps">${Array.from({ length: N }, () => `<div class="lp-lamp">${lampSVG}</div>`).join('')}</div>
    <div class="lp-sws">${Array.from({ length: N }, (_, i) => `<button type="button" class="lp-sw" data-i="${i}" aria-label="스위치 ${i + 1}"><span class="lp-key"><i></i></span><b>${i + 1}</b></button>`).join('')}</div>
    <div class="lp-foot"><span class="lp-tip">어떤 스위치가 어떤 등불을 바꾸는지 잘 기억하세요!</span><button type="button" class="lp-reset">↩ 처음으로</button></div>`;
  const $ = (x) => stage.querySelector(x), lamps = [...stage.querySelectorAll('.lp-lamp')], sws = [...stage.querySelectorAll('.lp-sw')];

  function draw() {
    lamps.forEach((el, l) => el.classList.toggle('on', !!(sv.on >> l & 1)));
    sws.forEach((el, i) => el.classList.toggle('down', !!(sv.down >> i & 1)));
    ctx.setProgress(`🏮 ${bits(sv.on)} / ${N}`);
  }
  const result = () => ({ score: sv.on === FULL ? 1 : 0, cleared: sv.on === FULL });
  function press(i) {
    if (!active || performance.now() < rest) return;
    rest = performance.now() + GAP; stage.classList.add('rest');
    clearTimeout(tid); tid = setTimeout(() => stage.classList.remove('rest'), GAP);
    sv.on ^= q.sw[i]; sv.down ^= 1 << i; draw(); save();
    lamps.forEach((el, l) => { if (q.sw[i] >> l & 1) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } });
    if (sv.on !== FULL) return ctx.sfx.tap();
    active = false; stage.classList.add('clear'); $('.lp-tip').textContent = '모든 등불을 밝혔어요! 🎉'; ctx.sfx.good(); ctx.finish(result());
  }
  sws.forEach((b, i) => {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(i); });
    b.addEventListener('click', (e) => { if (e.detail === 0) press(i); }); // 키보드로 누른 경우
  });
  $('.lp-reset').onclick = () => { if (!active) return; sv.on = q.start; sv.down = 0; ctx.sfx.pop(); draw(); save(); };
  const onKey = (e) => { if (!e.repeat && /^[1-6]$/.test(e.key)) press(Number(e.key) - 1); };
  window.addEventListener('keydown', onKey);
  draw();
  window.__lamp = { q, sv };
  return {
    start() { if (sv.on === FULL) { ctx.finish(result()); return; } active = true; save(); },
    snapshot: result,
    stop() { active = false; },
    destroy() { clearTimeout(tid); window.removeEventListener('keydown', onKey); },
  };
}
