// 🍯 거짓말쟁이 곰: 곰들이 한마디씩 하는데 딱 한 마리만 거짓말. 말을 비교해 꿀을 훔친 곰 찾기 (4라운드)
// - 틀리면 그 라운드를 새 문제로 다시. 정답을 보여 주며 쉬는데, 틀릴수록 더 오래 쉬어서 찍기가 불리함
// - 문제는 모두 같고, 곰의 색깔과 자리는 학생마다 섞음 (옆 사람 답을 그대로 고를 수 없게)
import { rng, shuffle } from '../rng.js';

export const COUNT = [3, 4, 4, 5]; // 라운드마다 곰 수
export const wrongMs = (k) => Math.min(9000, 1000 + 2000 * k); // k번째 틀렸을 때 쉬는 시간: 3초·5초·7초·9초…
export const RIGHT = 1300, POP = 380; // 맞힌 뒤 쉬는 시간 · 말풍선이 하나씩 나오는 간격(ms)
const BEARS = [['빨강곰', 'w20', '#E0584F'], ['노랑곰', 'w19', '#E2A712'], ['파랑곰', 'w23', '#3F7FC4'], ['초록곰', 'w15', '#3E8A52'], ['보라곰', 'w21', '#8A5BC2']];

// 말: { k, a, b } — self 나는 안 했어 · did a가 했어 · not a는 안 했어 · or a 아니면 b · nor a도 b도 아니야 · lie a가 거짓말
/** 곰 i 의 말 s 가, 범인 t · 거짓말쟁이 l 일 때 참인가 */
export const truth = (s, i, t, l) => s.k === 'self' ? t !== i : s.k === 'did' ? t === s.a : s.k === 'not' ? t !== s.a : s.k === 'or' ? t === s.a || t === s.b : s.k === 'nor' ? t !== s.a && t !== s.b : l === s.a;
/** 딱 한 마리만 거짓말일 때 가능한 [범인, 거짓말쟁이] */
export function worlds(say) {
  const n = say.length, out = [];
  for (let t = 0; t < n; t++) for (let l = 0; l < n; l++) if (say.every((s, i) => truth(s, i, t, l) === (i !== l))) out.push([t, l]);
  return out;
}
/** 가장 많이 의심받는 곰이 범인뿐인가 (이런 문제만 나오면 읽지 않고도 맞힘) */
export function obvious({ say, thief }) {
  const v = say.map(() => 0);
  say.forEach((s, i) => { if (s.k === 'did') v[s.a] += 2; if (s.k === 'or') { v[s.a]++; v[s.b]++; } if (s.k === 'not') v[s.a]--; if (s.k === 'nor') { v[s.a]--; v[s.b]--; } if (s.k === 'self') v[i]--; });
  return v.every((x, i) => i === thief || x < v[thief]);
}
export function makeCase(r, round) {
  const tricky = round > 0 && r() < 0.6; // 뻔하지 않은 문제를 섞음
  const n = COUNT[round], pool = round === 0 ? ['self', 'did', 'not'] : round === 1 ? ['self', 'did', 'not', 'or', 'nor'] : ['did', 'not', 'or', 'nor', 'self'];
  for (;;) {
    const same = r() < 0.4, t = Math.floor(r() * n); let l = t; while (!same && l === t) l = Math.floor(r() * n);
    const say = [], used = new Set(), cnt = {}, meta = round >= 2 ? Math.floor(r() * n) : -1;
    for (let i = 0; i < n; i++) {
      let ok = null;
      for (let z = 0; z < 40 && !ok; z++) {
        const k = i === meta ? 'lie' : pool[Math.floor(r() * pool.length)], o = shuffle(r, [...Array(n).keys()].filter((x) => x !== i)), s = { k };
        if (k !== 'self') s.a = o[0]; if (k === 'or' || k === 'nor') { s.b = o[1]; if (s.a > s.b) [s.a, s.b] = [s.b, s.a]; }
        const key = k === 'lie' ? 'L' : [...Array(n).keys()].map((q) => +truth(s, i, q, l)).join(''); // 같은 뜻의 말은 한 번만
        if (truth(s, i, t, l) !== (i !== l) || used.has(key) || (cnt[k] || 0) >= 2) continue;
        ok = s; used.add(key); cnt[k] = (cnt[k] || 0) + 1;
      }
      if (!ok) break; say.push(ok);
    }
    if (say.length < n) continue;
    if (worlds(say).length !== 1) continue; // 범인도 거짓말쟁이도 한 가지로 정해지는 문제만
    const c = { say, thief: t, liar: l }; if (tricky && obvious(c)) continue;
    return c;
  }
}
export const caseOf = (seed, round, tries) => makeCase(rng((seed ^ Math.imul(round * 97 + tries + 1, 0x9E3779B1)) >>> 0), round);

const HONEY = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9 13h22c4 4 5 9 5 13 0 7-5 11-16 11S4 33 4 26c0-4 1-9 5-13z" fill="#F6C85F" stroke="#4A3222" stroke-width="2.6"/><path d="M8 13h24v5c-2 0-2 4-4 4s-2-3-4-3-2 6-5 6-2-6-5-6-2 2-3 2-3-2-3-3z" fill="#E9925F" stroke="#4A3222" stroke-width="2"/><rect x="7" y="6" width="26" height="8" rx="3" fill="#FFF6DF" stroke="#4A3222" stroke-width="2.6"/></svg>';

export default function create(stage, ctx) {
  const KEY = ctx.storeKey ? ctx.storeKey + '_liar' : null, R = COUNT.length;
  let sv = null; try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  if (!sv) sv = { round: 0, tries: 0, miss: 0, until: 0, mix: Math.floor(Math.random() * 1e9) };
  const save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  let active = false, dead = false, sel = -1, canPick = false, q = null, col = [], timers = [];
  const later = (f, ms) => { timers.push(setTimeout(() => { if (!dead) f(); }, ms)); };

  stage.classList.add('g-liar');
  stage.innerHTML = `<div class="lr-head"><span class="lr-round"></span><span class="lr-ask">${HONEY}<b>꿀을 훔친 곰은 누구?</b></span><span class="lr-rule">딱 한 마리만 거짓말</span></div>
    <div class="lr-list"></div><div class="lr-foot"><button type="button" class="btn lr-go" disabled>곰을 골라 주세요</button></div>`;
  const $ = (x) => stage.querySelector(x), list = $('.lr-list'), go = $('.lr-go');
  const name = (i) => `<em style="--c:${BEARS[col[i]][2]}">${BEARS[col[i]][0]}</em>`;
  function text(s) {
    const a = s.a != null && name(s.a), b = s.b != null && name(s.b);
    return { self: () => '나는 안 훔쳤어!', did: () => `${a}이 훔쳤어!`, not: () => `${a}은 안 훔쳤어.`, or: () => `${a} 아니면 ${b}이 훔쳤어.`, nor: () => `${a}도 ${b}도 아니야.`, lie: () => `${a}이 거짓말하고 있어!` }[s.k]();
  }
  function show() {
    timers.forEach(clearTimeout); timers = [];
    q = caseOf(ctx.seed, sv.round, sv.tries); const n = q.say.length, mr = rng(sv.mix + sv.round * 131 + sv.tries * 7);
    col = shuffle(mr, [0, 1, 2, 3, 4]).slice(0, n); const order = shuffle(mr, [...Array(n).keys()]); // 색깔·자리 섞기
    sel = -1; canPick = false; go.disabled = true; go.textContent = '잘 들어 보세요…'; stage.dataset.n = n;
    $('.lr-round').textContent = `${sv.round + 1} / ${R} 라운드`; ctx.setProgress(`🍯 ${sv.round} / ${R}`);
    list.innerHTML = order.map((i, z) => `<button type="button" class="lr-bear" data-i="${i}" style="--c:${BEARS[col[i]][2]};--z:${z}"><span class="lr-say"><span>${text(q.say[i])}</span></span><span class="lr-who"><img src="${new URL(`../../img/who/${BEARS[col[i]][1]}.webp`, import.meta.url).href}" alt="" draggable="false"><b>${BEARS[col[i]][0]}</b></span></button>`).join('');
    [...list.children].forEach((b, z) => { b.onclick = () => choose(Number(b.dataset.i)); later(() => { b.classList.add('talk'); if (active) ctx.sfx.pop(); }, 150 + z * POP); });
    later(() => { canPick = true; go.textContent = '곰을 골라 주세요'; }, 150 + n * POP);
  }
  function choose(i) {
    if (!active || !canPick) return; sel = i; ctx.sfx.tap();
    [...list.children].forEach((b) => b.classList.toggle('sel', Number(b.dataset.i) === i));
    go.disabled = false; go.innerHTML = `범인은 ${BEARS[col[i]][0]}!`;
  }
  const result = () => ({ score: sv.round, cleared: sv.round >= R });
  go.onclick = () => {
    if (!active || !canPick || sel < 0) return; canPick = false; go.disabled = true;
    const ok = sel === q.thief;
    [...list.children].forEach((b) => { const i = Number(b.dataset.i); b.classList.remove('sel'); b.classList.toggle('thief', i === q.thief); b.classList.toggle('liar', i === q.liar); b.classList.toggle('miss', !ok && i === sel); if (i === q.thief) b.insertAdjacentHTML('beforeend', `<span class="lr-honey">${HONEY}</span>`); if (i === q.liar) b.insertAdjacentHTML('beforeend', '<span class="lr-tag">거짓말!</span>'); });
    if (ok) {
      sv.round++; sv.tries = 0; save(); ctx.sfx.good(); ctx.setProgress(`🍯 ${sv.round} / ${R}`); go.textContent = '정답이에요! 🎉';
      if (sv.round >= R) { active = false; ctx.finish(result()); return; }
      later(show, RIGHT);
    } else {
      sv.tries++; sv.miss++; const ms = wrongMs(sv.miss); sv.until = ctx.elapsed() + ms; save(); ctx.sfx.bad(); for (let k = ms / 1000; k > 0; k--) later(() => { go.textContent = `땡! 범인은 ${BEARS[col[q.thief]][0]} · ${k}초 뒤 새 문제`; }, ms - k * 1000);
      later(show, ms);
    }
  };
  $('.lr-round').textContent = `${Math.min(R, sv.round + 1)} / ${R} 라운드`; ctx.setProgress(`🍯 ${sv.round} / ${R}`);
  window.__liar = { sv, get q() { return q; }, get ready() { return canPick && active; } };
  return {
    start() {
      active = true; save(); if (sv.round >= R) { ctx.finish(result()); return; }
      const wait = Math.min(9000, sv.until - ctx.elapsed()); // 틀린 직후 새로고침해도 쉬는 시간은 그대로
      if (wait > 0) { go.textContent = '잠시 뒤 새 문제가 나와요…'; later(show, wait); } else show();
    },
    snapshot: result,
    stop() { active = false; timers.forEach(clearTimeout); },
    destroy() { dead = true; timers.forEach(clearTimeout); },
  };
}
