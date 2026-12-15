// 컬러 링크 퍼즐 생성기: node tools/make_colorlink.mjs > js/games/colorlink-puzzles.js
// 기본 8x8 판, 6쌍 (환경변수 N, K로 바꿀 수 있음). 판 전체를 지나는 한붓 경로를 무작위로 만들고 5조각으로 잘라 양 끝을 점으로 사용 → 항상 풀 수 있음.
// 칸을 다 채울 필요가 없어서 쉬워지기 쉬우므로, '가장 짧은 길로만은 못 풀고 돌아가야 하는 양(minDetour)'이 큰 퍼즐만 고름.
function rng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const randInt = (r, n) => Math.floor(r() * n);
const N = Number(process.env.N || 8), K = Number(process.env.K || 6), MIN_DETOUR = Number(process.argv[2] || 4), COUNT = Number(process.argv[3] || 40), TRIES = Number(process.env.TRIES || 2);
const HIST = process.env.HIST;
function hamPath(r, n) {
  // serpentine start
  let p = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) p.push(y * n + (y % 2 ? n - 1 - x : x));
  const adj = (a, b) => Math.abs((a % n) - (b % n)) + Math.abs(((a / n) | 0) - ((b / n) | 0)) === 1;
  const nb = (c) => { const x = c % n, y = (c / n) | 0, o = []; if (x) o.push(c - 1); if (x < n - 1) o.push(c + 1); if (y) o.push(c - n); if (y < n - 1) o.push(c + n); return o; };
  for (let it = 0; it < n * n * 60; it++) {
    if (r() < 0.5) p.reverse();
    const end = p[p.length - 1], cand = nb(end).filter((c) => c !== p[p.length - 2]);
    const c = cand[randInt(r, cand.length)]; const i = p.indexOf(c);
    // backbite: reverse segment after i
    const tail = p.slice(i + 1).reverse(); p = p.slice(0, i + 1).concat(tail);
  }
  return p;
}
function makePuzzle(seed, n = 6, k = 5) {
  const r = rng(seed ^ 0x2c1b3c6d);
  for (let t = 0; t < 2000; t++) {
    const p = hamPath(r, n);
    // cut into k segments, each >= 4
    const cuts = []; let rest = n * n;
    const lens = Array(k).fill(4); let extra = n * n - 4 * k;
    while (extra-- > 0) lens[randInt(r, k)]++;
    const segs = []; let o = 0; for (const L of lens) { segs.push(p.slice(o, o + L)); o += L; }
    const pairs = segs.map((s) => [s[0], s[s.length - 1]]);
    const md = (a, b) => Math.abs((a % n) - (b % n)) + Math.abs(((a / n) | 0) - ((b / n) | 0));
    if (pairs.some(([a, b]) => md(a, b) < 3)) continue;
    return { n, pairs, sol: segs, t };
  }
}
function greedyEasy(pz, tries = 1, r = Math.random) {
  const { n, pairs } = pz, k = pairs.length;
  const nb = (c) => { const x = c % n, y = (c / n) | 0, o = []; if (x) o.push(c - 1); if (x < n - 1) o.push(c + 1); if (y) o.push(c - n); if (y < n - 1) o.push(c + n); return o; };
  const perms = (a) => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
  for (let tr = 0; tr < tries; tr++) for (const ord of perms([...Array(k).keys()])) {
    const occ = new Set(pairs.flat()); let ok = true;
    for (const ci of ord) {
      const [s, e] = pairs[ci]; const prev = new Map([[s, -1]]), q = [s];
      while (q.length) { const c = q.shift(); if (c === e) break; for (const d of (tr ? nb(c).sort(() => r() - 0.5) : nb(c))) if (!prev.has(d) && (!occ.has(d) || d === e)) { prev.set(d, c); q.push(d); } }
      if (!prev.has(e)) { ok = false; break; }
      for (let c = e; c !== -1; c = prev.get(c)) occ.add(c);
    }
    if (ok) return true;
  }
  return false;
}
// 최소 우회량: 탐욕 풀이(모든 순서, 무작위 동점 처리) 중 (경로 길이 합 - 맨해튼 거리 합)의 최솟값
function minDetour(pz, tries = 3, r = Math.random) {
  const { n, pairs } = pz, k = pairs.length;
  const nb = (c) => { const x = c % n, y = (c / n) | 0, o = []; if (x) o.push(c - 1); if (x < n - 1) o.push(c + 1); if (y) o.push(c - n); if (y < n - 1) o.push(c + n); return o; };
  const md = (a, b) => Math.abs((a % n) - (b % n)) + Math.abs(((a / n) | 0) - ((b / n) | 0));
  const base = pairs.reduce((s, [a, b]) => s + md(a, b), 0);
  const perms = (a) => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
  let best = Infinity;
  for (let tr = 0; tr < tries; tr++) for (const ord of perms([...Array(k).keys()])) {
    const occ = new Set(pairs.flat()); let ok = true, len = 0;
    for (const ci of ord) {
      const [s, e] = pairs[ci]; const prev = new Map([[s, -1]]), q = [s];
      while (q.length) { const c = q.shift(); if (c === e) break; for (const d of (tr ? nb(c).sort(() => r() - 0.5) : nb(c))) if (!prev.has(d) && (!occ.has(d) || d === e)) { prev.set(d, c); q.push(d); } }
      if (!prev.has(e)) { ok = false; break; }
      for (let c = e; c !== -1; c = prev.get(c)) { occ.add(c); len++; }
      len--;
    }
    if (ok) best = Math.min(best, len - base);
  }
  return best;
}

const out = []; let s = Number(process.env.START || 20261225);
if (process.env.SEEDS) { for (const sd of process.env.SEEDS.split(',').map(Number)) { const pz = makePuzzle(sd, N, K); console.log('PZ' + JSON.stringify(pz.pairs) + ' D' + minDetour(pz, 6, rng(sd))); } process.exit(0); }
const hist = {}, t0 = Date.now();
while (out.length < COUNT) {
  const pz = makePuzzle(s++, N, K);
  const d = minDetour(pz, TRIES, rng(s));
  hist[d] = (hist[d] || 0) + 1;
  if (HIST && s - Number(process.env.START || 20261225) >= Number(HIST)) { console.error(JSON.stringify(hist), (Date.now() - t0) / Number(HIST), 'ms each'); process.exit(0); }
  if (d >= MIN_DETOUR && d < Infinity) {
    const d2 = minDetour(pz, TRIES * 4, rng(s * 7 + 1)); // 더 꼼꼼히 다시 확인
    if (d2 >= MIN_DETOUR && d2 < Infinity) { out.push({ pairs: pz.pairs, detour: d2 }); console.error(out.length, d2, s - Number(process.env.START || 20261225), 'PZ' + JSON.stringify(pz.pairs)); }
  }
}
console.log(`// tools/make_colorlink.mjs 로 생성됨 (${N}x${N}, ${K}쌍, 칸 번호 = 행*${N}+열, 최소 우회 ${MIN_DETOUR}칸 이상)`);
console.log(`export const LINK_N = ${N};`);
console.log('export const COLORLINK = ' + JSON.stringify(out.map((p) => p.pairs)) + ';');
console.error(out.map((p) => p.detour).join(','));
