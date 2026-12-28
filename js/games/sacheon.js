// 🀄 사천성: 같은 그림 2개를 꺾이는 곳 2번 안의 길로 이으면 사라짐. 3라운드를 먼저 끝내는 순서로 순위
// - 판마다 모양과 층이 다름: 2층 하트 → 3층 트리 → 3층 보석 산. 위 타일을 없애야 아래 타일이 나타나고, 길은 자기 층보다 낮은 곳으로 지나감 (2층 길은 1층 타일 위로)
// - 같은 그림이라도 같은 층에 있는 타일끼리만 이을 수 있음
// - 판은 끝까지 풀 수 있게 만듦. 하다가 이을 짝이 없어지면 남은 타일을 저절로 섞음
// - 판은 모두 같고, 그림 종류와 좌우는 학생마다 다름 (옆 화면을 보고 따라 할 수 없게)
import { rng, shuffle } from '../rng.js';

// 숫자 = 쌓인 층수, 점 = 빈 곳. 층마다 타일 수는 짝수. KINDS: 라운드마다 그림 종류 수 (한 그림이 4장 또는 2장)
export const KINDS = [10, 14, 18];
export const MAPS = [
  ['.11..11.', '12222221', '.112211.', '..1111..', '...11...'], // 하트 32장
  ['...22...', '..2332..', '.123321.', '12233221', '...33...'], // 트리 48장
  ['..2332..', '.123321.', '12333321', '.223322.', '..2332..'], // 보석 산 64장
].map((m) => ({ C: m[0].length, R: m.length, h: [...m.join('')].map((c) => +c || 0) }));
export const NEXT = 900, MIX = 1000; // 라운드 사이 · 섞을 때 쉬는 시간(ms)

/** 층수 h 의 판에서 같은 층인 a → b 까지 2번 안에 꺾이는 가장 짧은 길 (칸 좌표 목록) 또는 null. 판 바깥 한 줄도 지날 수 있음 */
export function link(h, C, R, a, b) {
  const l = h[a]; if (a === b || !l || h[b] !== l) return null;
  const ax = a % C, ay = Math.floor(a / C), bx = b % C, by = Math.floor(b / C);
  const free = (x, y) => x < 0 || y < 0 || x >= C || y >= R || h[y * C + x] < l || (x === ax && y === ay) || (x === bx && y === by);
  const row = (y, p, q) => { for (let x = Math.min(p, q); x <= Math.max(p, q); x++) if (!free(x, y)) return false; return true; };
  const col = (x, p, q) => { for (let y = Math.min(p, q); y <= Math.max(p, q); y++) if (!free(x, y)) return false; return true; };
  let best = null, len = 1e9;
  for (let x = -1; x <= C; x++) { const n = Math.abs(x - ax) + Math.abs(x - bx) + Math.abs(ay - by); if (n < len && row(ay, ax, x) && col(x, ay, by) && row(by, x, bx)) { len = n; best = [[ax, ay], [x, ay], [x, by], [bx, by]]; } }
  for (let y = -1; y <= R; y++) { const n = Math.abs(y - ay) + Math.abs(y - by) + Math.abs(ax - bx); if (n < len && col(ax, ay, y) && row(y, ax, bx) && col(bx, y, by)) { len = n; best = [[ax, ay], [ax, y], [bx, y], [bx, by]]; } }
  return best && best.filter((p, i) => !i || p[0] !== best[i - 1][0] || p[1] !== best[i - 1][1]);
}
/** 몇 번을 꺾든 이어지는 길이 있는가 (안내 문구용) */
export function reach(h, C, R, a, b) {
  const W = C + 2, l = h[a], id = (i) => (Math.floor(i / C) + 1) * W + (i % C) + 1, end = id(b), seen = new Set([id(a)]), q = [id(a)];
  while (q.length) { const c = q.pop(), x = c % W, y = Math.floor(c / W); for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const k = Y * W + X; if (k === end) return true; if (X < 0 || Y < 0 || X >= W || Y >= R + 2 || seen.has(k)) continue; if (X > 0 && Y > 0 && X <= C && Y <= R && h[(Y - 1) * C + X - 1] >= l) continue; seen.add(k); q.push(k); } }
  return false;
}
export const highs = (st) => st.map((q) => q.length);
/** 지금 이을 수 있는 짝 하나 */
export function anyMove(st, C, R) {
  const g = tops(st), h = highs(st);
  for (let a = 0; a < g.length; a++) if (g[a] >= 0) for (let b = a + 1; b < g.length; b++) if (g[b] === g[a] && link(h, C, R, a, b)) return [a, b];
  return null;
}
export const tops = (st) => st.map((q) => (q.length ? q[q.length - 1] * 4 + q.length : -1)); // 칸마다 맨 위 타일: 그림 × 4 + 층 (그림과 층이 모두 같아야 같은 수)
/** 층수 h 대로 kinds(한 짝에 하나씩)를 쌓음: 이을 수 있는 같은 층 두 장을 차례로 비워 가며 정해서 끝까지 풀 수 있음. 못 만들면 null */
export function fill(r, C, R, h, kinds, tries = 400) {
  for (let z = 0; z < tries; z++) {
    const n = h.slice(), out = h.map(() => []), ks = shuffle(r, kinds.slice());
    while (ks.length) {
      const w = n.map((v) => v * 0.45 + r()), on = [...n.keys()].filter((i) => n[i]).sort((a, b) => w[b] - w[a]); let hit = null; // 높은 곳부터 비워야 한 자리에만 쌓여 남지 않음
      for (let i = 0; i < on.length && !hit; i++) for (let j = i + 1; j < on.length; j++) if (link(n, C, R, on[i], on[j])) { hit = [on[i], on[j]]; break; }
      if (!hit) break;
      const k = ks.pop(); for (const c of hit) { n[c]--; out[c].unshift(k); }
    }
    if (!ks.length) return out;
  }
  return null;
}
export function board(seed, round) {
  const { C, R, h } = MAPS[round], n = h.reduce((a, b) => a + b, 0); return fill(rng((seed ^ Math.imul(round + 1, 0x9E3779B1)) >>> 0), C, R, h, [...Array(n / 2).keys()].map((i) => i % KINDS[round]), 1e6);
}
/** 남은 타일 섞기. 한 자리에만 높이 쌓여 풀 수 없으면 판에 납작하게 다시 폄 */
export function remix(r, round, st) {
  const { C, R, h } = MAPS[round], ks = st.flat().sort((a, b) => a - b).filter((_, i) => i % 2 === 0), same = fill(r, C, R, highs(st), ks, 40); if (same) return same;
  for (;;) { const flat = h.map(() => 0); let n = ks.length * 2; for (let l = 0; n; l++) for (const c of shuffle(r, [...h.keys()])) if (n && h[c] > l) { flat[c]++; n--; } const o = fill(r, C, R, flat, ks, 40); if (o) return o; }
}

const S = (b) => `<g stroke="#4A3222" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${b}</g>`;
export const PICS = [
  S('<path d="M21 38h6v6h-6z" fill="#A8703F"/><path d="M24 5l9 12h-4l8 10h-4l8 12H7l8-12h-4l8-10h-4z" fill="#5FA35F"/><g stroke="none"><circle cx="24" cy="18" r="2.4" fill="#F6C945"/><circle cx="18" cy="27" r="2.4" fill="#E5604F"/><circle cx="29" cy="29" r="2.4" fill="#F6C945"/><circle cx="22" cy="35" r="2.4" fill="#fff"/></g>'), // 트리
  S('<path d="M24 5l5.7 12.3 13.4 1.6-9.9 9.2 2.6 13.3L24 34.8l-11.8 6.6 2.6-13.3-9.9-9.2 13.4-1.6z" fill="#F9CE46"/><path d="M19.500 24v2M28.500 24v2" stroke-width="3"/><path d="M22 29.500q2 1.800 4 0" fill="none" stroke-width="2"/>'), // 별
  S('<rect x="8" y="21" width="32" height="22" rx="2" fill="#E5604F"/><rect x="5" y="14" width="38" height="9" rx="2" fill="#EF7A68"/><path d="M20.500 14h7v29h-7z" fill="#FBE08A"/><path d="M24 14C17 13 12 9 15 6s8 2 9 8c1-6 6-11 9-8s-2 7-9 8z" fill="#FBE08A"/>'), // 선물
  S('<path d="M15 43V17c0-14 20-14 20 0v3h-7v-3c0-5-6-5-6 0v26z" fill="#fff"/><g stroke="none" fill="#E5604F"><path d="M16.300 38l4.400-5v5l-4.400 4zM16.300 28l4.400-5v5l-4.400 5zM16.500 17l4.800-1-.6 3-4.400 4zM20 10l4 2-2 2-4-1zM28 8l-1 4 2 1 3-3zM33.700 15l-4.500 1v2.700h4.500z"/></g>'), // 지팡이 사탕
  S('<circle cx="24" cy="33" r="11" fill="#fff"/><circle cx="24" cy="18" r="8" fill="#fff"/><path d="M15 24q9 5 18 0v4q-9 5-18 0z" fill="#5B9BD5"/><path d="M17 11h14M19 11V4h10v7z" fill="#4A3222"/><path d="M24 19l7 1.500-7 1.500z" fill="#F39A3D" stroke-width="1.600"/><path d="M21 17v.5M27 17v.5M24 33v.1M24 38v.1" stroke-width="3"/>'), // 눈사람
  S('<circle cx="24" cy="39" r="4.500" fill="#C98A2B"/><path d="M24 8c9 0 11 8 11 16 0 6 2 8 5 11H8c3-3 5-5 5-11 0-8 2-16 11-16z" fill="#F6B73C"/><path d="M13 27h22" stroke="#C98A2B" stroke-width="3"/><path d="M24 9c-6 1-10-1-9-4s7-1 9 3c2-4 8-6 9-3s-3 5-9 4z" fill="#E5604F"/>'), // 종
  S('<path d="M13 32c-1-8-2-14 1-19 4-8 17-7 19 2l1 6c2-4 8-4 8 1 0 4-4 8-8 11z" fill="#5B9BD5"/><path d="M18 14l3 3 3-3 3 3" fill="none" stroke="#fff" stroke-width="2.600"/><rect x="10" y="31" width="25" height="11" rx="4" fill="#fff"/>'), // 장갑
  S('<path d="M15 13h17v14l8 6c5 5 0 11-7 10-7-1-18-6-18-13z" fill="#6BB36B"/><path d="M34 29c-4 1-6 6-3 12 9 3 14-2 9-8zM15.500 27l1 5 5 4 3-6-4-4z" fill="#F9CE46"/><rect x="12" y="6" width="23" height="9" rx="4" fill="#fff"/>'), // 양말
  S('<rect x="19.500" y="5" width="9" height="7" rx="2" fill="#F6C945"/><circle cx="24" cy="28" r="16" fill="#9B6BC7"/><path d="M8.500 25l5 4 5-4 5.500 4 5.500-4 5 4 5-4" fill="none" stroke="#FBE08A" stroke-width="3"/><path d="M15 19q3-4 7-4" fill="none" stroke="#fff" stroke-width="3"/>'), // 방울 장식
  S('<path d="M24 5c6 0 9 4 9 8 0 3-1 4-2 6h8c5 0 5 7 0 7h-7l5 12c2 5-5 7-7 3l-6-9-6 9c-2 4-9 2-7-3l5-12H9c-5 0-5-7 0-7h8c-1-2-2-3-2-6 0-4 3-8 9-8z" fill="#C98548"/><path d="M20.500 12v.5M27.500 12v.5" stroke-width="3"/><path d="M21 16q3 2 6 0M10 22.500h4M34 22.500h4" fill="none" stroke="#fff" stroke-width="2.200"/><path d="M24 23.500v.1M24 29v.1" stroke="#E5604F" stroke-width="4"/>'), // 진저브레드
  S('<g fill="none"><path d="M24 5v38M7.500 14.500l33 19M7.500 33.500l33-19M19 8l5 5 5-5M19 40l5-5 5 5M8 21l6.500-2.500L13.500 11M40 27l-6.500 2.500 1 7.500M8 27l6.500 2.500-1 7.500M40 21l-6.500-2.500 1-7.500" stroke-width="7.500"/><path d="M24 5v38M7.500 14.500l33 19M7.500 33.500l33-19M19 8l5 5 5-5M19 40l5-5 5 5M8 21l6.500-2.500L13.500 11M40 27l-6.500 2.500 1 7.500M8 27l6.500 2.500-1 7.500M40 21l-6.500-2.500 1-7.500" stroke="#7CCBEE" stroke-width="3.400"/></g>'), // 눈송이
  S('<path d="M34 21h4c7 0 7 14-1 14h-3" fill="none" stroke-width="7"/><path d="M34 21h4c7 0 7 14-1 14h-3" fill="none" stroke="#F291A8" stroke-width="2.600"/><path d="M8 16h27v20c0 5-3 7-7 7H15c-4 0-7-2-7-7z" fill="#F291A8"/><path d="M8 17c0-4 27-4 27 0s-27 4-27 0z" fill="#7A4A2B"/><circle cx="18" cy="15" r="3.500" fill="#fff" stroke-width="1.800"/><circle cx="25" cy="15.500" r="3.500" fill="#fff" stroke-width="1.800"/><path d="M21.500 36c-9-5-5-10 0-6.500 5-3.500 9 1.500 0 6.500z" fill="#fff" stroke="none"/><path d="M15 9q-2-2 0-5M23 9q-2-2 0-5" fill="none" stroke-width="2"/>'), // 코코아
  S('<path d="M9 35C10 18 20 7 33 9c6 1 8 7 8 14l-5 1c0-4-2-6-4-6 3 5 4 11 4 17z" fill="#E5604F"/><rect x="5" y="33" width="35" height="10" rx="5" fill="#fff"/><circle cx="39" cy="26" r="5" fill="#fff"/>'), // 산타 모자
  S('<path d="M24 4c5 6 6 8 6 11a6 6 0 0 1-12 0c0-3 1-5 6-11z" fill="#FFB02E"/><path d="M24 12v10" fill="none"/><rect x="16" y="21" width="16" height="20" rx="2" fill="#FFF3C9"/><path d="M16 24q3 7 5 1 2 10 5 1 3 5 6-2v-3H16z" fill="#fff"/><path d="M8 39h32c0 5-4 6-8 6H16c-4 0-8-1-8-6z" fill="#8E6BBF"/>'), // 촛불
  S('<path d="M24 14c12 0 18 6 18 14s-7 16-18 16S6 36 6 28s6-14 18-14z" fill="#FF9A3C"/><path d="M24 15c0-7 6-11 13-10-1 7-6 11-13 10z" fill="#5FA35F"/><path d="M24 15v-5M14 27v.1M20 35v.1M31 33v.1" stroke-width="3"/><path d="M13 22q3-3 6-3" fill="none" stroke="#FFE0B8" stroke-width="3"/>'), // 귤
  S('<path d="M24 5c10 0 14 8 14 18 0 12-4 20-14 20S10 35 10 23C10 13 14 5 24 5z" fill="#4C5B78"/><path d="M24 14c4-5 10-2 9 5-1 4 1 6 1 11 0 7-4 11-10 11s-10-4-10-11c0-5 2-7 1-11-1-7 5-10 9-5z" fill="#fff" stroke="none"/><path d="M19 18v.6M29 18v.6" stroke-width="3.400"/><path d="M20.500 22h7L24 27zM14 43h7M27 43h7" fill="#FFB02E"/>'), // 펭귄
  S('<circle cx="24" cy="25" r="18" fill="#D99A55"/><path d="M24 8c10 0 17 7 17 16 0 6-4 5-6 9s-6 1-10 4-7-2-11-2-7-5-7-11C7 15 14 8 24 8z" fill="#F58FB0"/><circle cx="24" cy="24" r="5.500" fill="#FFFBEF"/><g stroke-width="3"><path d="M14 18l2 2" stroke="#fff"/><path d="M24 12h3" stroke="#FBE08A"/><path d="M34 19l-1 3" stroke="#7CCBEE"/><path d="M14 28l2-2" stroke="#7CCBEE"/><path d="M32 30l2-1" stroke="#fff"/><path d="M23 33h3" stroke="#FBE08A"/></g>'), // 도넛
  S('<path d="M23 25C20 13 11 8 4 9c2 3 1 5 0 8 3 0 4 2 4 5 3-1 5 1 6 4 3-2 6-2 9-1z" fill="#4E9A57"/><path d="M25 25c3-12 12-17 19-16-2 3-1 5 0 8-3 0-4 2-4 5-3-1-5 1-6 4-3-2-6-2-9-1z" fill="#6BB36B"/><circle cx="17" cy="32" r="6.500" fill="#E5604F"/><circle cx="31" cy="32" r="6.500" fill="#E5604F"/><circle cx="24" cy="38" r="6.500" fill="#F07B6B"/>'), // 호랑가시
  S('<path d="M10 37h28l4 7H6z" fill="#A8703F"/><circle cx="24" cy="22" r="17" fill="#BFE6FA"/><path d="M9 29c8-4 22-4 30 0-4 7-9 10-15 10S13 36 9 29z" fill="#fff"/><path d="M18 30V20l6-6 6 6v10z" fill="#F6B73C"/><path d="M15 21l9-9 9 9" fill="none" stroke="#C2493E" stroke-width="4"/><path d="M14 14v.1M34 14v.1M30 9v.1" stroke="#fff" stroke-width="4"/>'), // 스노볼
  S('<path d="M5 25L30 12c8 1 13 6 13 13z" fill="#fff"/><path d="M5 25h38v17H5z" fill="#F7D79A"/><path d="M5 31h38v5H5z" fill="#E5604F"/><path d="M5 25h38v17H5z" fill="none"/><path d="M25 15c-6-5-4-11 1-10 6-1 9 5 2 11z" fill="#E5604F"/><path d="M23 5l3 2 3-3" fill="none" stroke="#4E9A57" stroke-width="3"/>'), // 케이크
];

export default function create(stage, ctx) {
  const KEY = ctx.storeKey ? ctx.storeKey + '_sac5' : null, N = MAPS.length;
  let sv = null; try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  if (!sv) sv = { round: 0, g: null, mixes: 0, me: Math.floor(Math.random() * 1e9) };
  const save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  const mr = rng(sv.me), art = shuffle(mr, [...PICS.keys()]), fx = mr() < 0.5, UP = 0.17, A = 1.12; // UP: 한 층 높이 · A: 칸의 세로 길이 (가로 = 1)

  stage.classList.add('g-sac');
  stage.innerHTML = '<div class="sc-head"><span class="sc-round"></span><span class="sc-left"></span><div class="sc-key"></div></div><div class="sc-area"><div class="sc-board"></div><div class="sc-msg" hidden></div></div>';
  const $ = (x) => stage.querySelector(x), area = $('.sc-area'), bd = $('.sc-board'), msg = $('.sc-msg');
  let active = false, dead = false, busy = false, sel = -1, C = 0, R = 0, s = 40, tiles = [], timers = [];
  const later = (f, ms) => timers.push(setTimeout(() => { if (!dead) f(); }, ms));
  const left = () => sv.g.reduce((n, q) => n + q.length, 0);
  const result = () => ({ score: sv.round, cleared: sv.round >= N });
  function head() { const r = Math.min(N, sv.round + 1); $('.sc-round').textContent = `${r} / ${N} 라운드`; $('.sc-left').textContent = sv.g ? `남은 짝 ${left() / 2}` : ''; ctx.setProgress(`🀄 ${sv.round} / ${N}`); }

  /** 칸 좌표 → 화면 좌표(칸 단위, 가운데). 판 바깥 길은 가장자리에 바짝 붙임 */
  function at(x, y) {
    const e = (v, n) => v < 0 ? -0.22 : v >= n ? n + 0.22 : v + 0.5; return [e(fx ? C - 1 - x : x, C), e(y, R)];
  }
  const put = (el, i, l) => { const [X, Y] = at(i % C, Math.floor(i / C)); el.style.left = (X - 0.5) * s + 'px'; el.style.top = ((Y - 0.5) * A - l * UP) * s + 'px'; };
  function layout() {
    if (!C) return; const W = area.clientWidth, H = area.clientHeight; if (!W || !H) return; const M = 0.8;
    s = Math.floor(Math.min(96, W / (C + M), H / ((R + M) * A + UP * 2)));
    bd.style.width = s * C + 'px'; bd.style.height = s * R * A + 'px'; bd.style.setProperty('--s', s + 'px');
    for (const d of bd.querySelectorAll('.sc-spot')) put(d, +d.dataset.i, 0);
    tiles.forEach((q, i) => q.forEach((t, l) => put(t, i, l)));
  }
  function show(pop) {
    const m = MAPS[sv.round]; C = m.C; R = m.R; if (!sv.g) { sv.g = board(ctx.seed, sv.round); save(); }
    sel = -1; bd.innerHTML = m.h.map((h, i) => (h ? `<i class="sc-spot" data-i="${i}"></i>` : '')).join('');
    tiles = sv.g.map((q, i) => q.map((k, l) => {
      const b = document.createElement('button'), y = Math.floor(i / C); b.type = 'button'; b.className = `sc-tile f${l}` + (pop ? ' in' : ''); b.dataset.i = i; b.style.zIndex = y * 4 + l + 1; if (pop) b.style.animationDelay = (l * 0.12 + (y + i % C) * 0.018).toFixed(3) + 's';
      b.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${PICS[art[k]]}</svg>`; bd.appendChild(b); return b;
    }));
    tiles.forEach(cover); layout(); head();
    const top = Math.max(...m.h); $('.sc-key').innerHTML = top > 1 ? Array.from({ length: top }, (_, l) => `<b class="f${l}">${l + 1}층</b>`).join('') : ''; // 층 색깔 안내
  }
  /** 맨 위 타일만 누를 수 있고, 아래 타일은 그림을 가림 */
  function cover(q) { q.forEach((t, l) => { const under = l < q.length - 1; t.classList.toggle('under', under); t.tabIndex = under ? -1 : 0; }); }
  function say(t, ms) { msg.textContent = t; msg.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { msg.hidden = true; }, ms); }
  /** 이어진 길: 첫 타일에서 둘째 타일까지 부드럽게 그려지고 옅어짐 (모서리는 둥글게) */
  function line(p, l) {
    const q = p.map(([x, y]) => { const [X, Y] = at(x, y); return [X * s, (Y * A - UP / 2 - l * UP) * s]; }); let d = 'M' + q[0].map((n) => n.toFixed(1)), len = 0;
    for (let i = 1; i < q.length; i++) {
      const [a, b, c] = [q[i - 1], q[i], q[i + 1]], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; len += n; if (!c) { d += 'L' + b.map((v) => v.toFixed(1)); break; }
      const m = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, k = Math.min(s * 0.26, n / 2, m / 2), e = (t, z) => [b[0] + (t[0] - b[0]) / z * k, b[1] + (t[1] - b[1]) / z * k].map((v) => v.toFixed(1)); d += `L${e(a, n)}Q${b.map((v) => v.toFixed(1))} ${e(c, m)}`;
    }
    const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.setAttribute('class', 'sc-line'); v.style.setProperty('--n', Math.ceil(len) + 2);
    v.innerHTML = `<path d="${d}" class="o"/><path d="${d}"/>`; bd.appendChild(v); later(() => v.remove(), 620);
  }
  /** 이어진 타일: 살짝 떠올랐다가 반짝이며 옅어짐 */
  function vanish(t) {
    t.classList.remove('sel', 'in', 'open', 'no'); t.style.animationDelay = ''; t.classList.add('out'); t.style.zIndex = 45;
    const p = document.createElement('span'); p.className = 'sc-dust'; p.innerHTML = [0, 1, 2, 3, 4, 5].map((k) => { const a = k * Math.PI / 3 + 0.4; return `<i style="--x:${(Math.cos(a) * 0.62).toFixed(2)};--y:${(Math.sin(a) * 0.62).toFixed(2)}"></i>`; }).join(''); t.appendChild(p); later(() => t.remove(), 640);
  }
  const top = (i) => tiles[i][tiles[i].length - 1], kind = (i) => sv.g[i][sv.g[i].length - 1];
  function mark(i, on) { top(i) && top(i).classList.toggle('sel', on); }
  function pick(i) {
    if (!active || busy || !sv.g[i].length) return;
    if (sel === i) { mark(i, false); sel = -1; ctx.sfx.tap(); return; }
    if (sel < 0 || kind(sel) !== kind(i)) { if (sel >= 0) mark(sel, false); sel = i; mark(i, true); ctx.sfx.tap(); return; }
    if (sv.g[sel].length !== sv.g[i].length) { mark(sel, false); sel = i; mark(i, true); ctx.sfx.bad(); say('같은 층끼리만 이을 수 있어요!', 900); return; }
    const p = link(highs(sv.g), C, R, sel, i);
    if (!p) { // 같은 그림이지만 길이 막힘
      const a = top(sel), b = top(i), far = reach(highs(sv.g), C, R, sel, i); mark(sel, false); sel = -1; for (const t of [a, b]) { t.classList.remove('no'); void t.offsetWidth; t.classList.add('no'); } ctx.sfx.bad(); say(far ? '길은 2번까지만 꺾을 수 있어요!' : '길이 막혔어요!', 900); return;
    }
    line(p, sv.g[i].length - 1); for (const k of [sel, i]) { const t = tiles[k].pop(); sv.g[k].pop(); if (top(k)) { cover(tiles[k]); top(k).classList.remove('in'); top(k).classList.add('open'); } vanish(t); }
    sel = -1; ctx.sfx.pop(); check();
  }
  function check() {
    if (!left()) {
      sv.round++; sv.g = null; save(); busy = true; ctx.sfx.good();
      if (sv.round >= N) { ctx.setProgress(`🀄 ${N} / ${N}`); $('.sc-left').textContent = ''; active = false; ctx.finish(result()); return; }
      head(); say(`${sv.round}라운드 성공! 🎉`, NEXT); later(() => { busy = false; show(true); }, NEXT); return;
    }
    if (!anyMove(sv.g, C, R)) {
      sv.mixes++; sv.g = remix(rng((ctx.seed ^ Math.imul(sv.mixes * 31 + sv.round, 0x85EBCA6B)) >>> 0), sv.round, sv.g);
      busy = true; say('이을 짝이 없어서 섞었어요! 🔀', MIX + 300); later(() => { busy = false; show(true); }, MIX);
    }
    save(); head();
  }
  bd.addEventListener('pointerdown', (e) => { const t = e.target.closest('.sc-tile'); if (t && !(e.button > 0)) { e.preventDefault(); pick(Number(t.dataset.i)); } });
  bd.addEventListener('click', (e) => { const t = e.target.closest('.sc-tile'); if (t && e.detail === 0) pick(Number(t.dataset.i)); }); // 키보드(Tab·Enter)
  const ro = new ResizeObserver(layout); ro.observe(area); head();
  window.__sac = { sv, pick, get h() { return highs(sv.g); }, move: () => anyMove(sv.g, C, R), get ready() { return active && !busy; }, get size() { return [s]; } };
  return {
    start() { active = true; if (sv.round >= N) { ctx.finish(result()); return; } show(true); if (left()) check(); },
    snapshot: result,
    stop() { active = false; },
    destroy() { dead = true; timers.forEach(clearTimeout); clearTimeout(say.t); ro.disconnect(); },
  };
}
