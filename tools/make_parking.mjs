// 주차장 탈출 퍼즐 생성기: node tools/make_parking.mjs > js/games/parking-puzzles.js
// 6x6, 빨간 차(0번)는 3번째 줄(행 2)에서 오른쪽 출구로. 한 번 밀기(거리 무관) = 1수.
const N = 6, ROW = 2;
function rng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const MIN = Number(process.argv[2] || 18), MAX = Number(process.argv[3] || 30), COUNT = Number(process.argv[4] || 24), SEED = Number(process.argv[5] || 20261225);

function occ(cars, pos) {
  const g = new Int8Array(36).fill(-1);
  cars.forEach((c, i) => { for (let k = 0; k < c.len; k++) { const r = c.h ? c.fix : pos[i] + k, cc = c.h ? pos[i] + k : c.fix; g[r * 6 + cc] = i; } });
  return g;
}
function neighbors(cars, pos) {
  const g = occ(cars, pos), out = [];
  cars.forEach((c, i) => {
    const cell = (p) => (c.h ? c.fix * 6 + p : p * 6 + c.fix);
    for (let p = pos[i] - 1; p >= 0 && g[cell(p)] < 0; p--) { const q = pos.slice(); q[i] = p; out.push(q); }
    for (let p = pos[i] + c.len; p < N && g[cell(p)] < 0; p++) { const q = pos.slice(); q[i] = p - c.len + 1; out.push(q); }
  });
  return out;
}
function tryMake(r) {
  // 빨간 차를 출구에 둔 상태에서 무작위로 차를 채운 뒤, 그 상태의 연결 공간 전체를 탐색
  const cars = [{ h: true, fix: ROW, len: 2 }], pos = [4];
  const g = new Int8Array(36).fill(0); g[ROW * 6 + 4] = g[ROW * 6 + 5] = 1;
  const want = 10 + Math.floor(r() * 4); // 10~13대 (빨간 차 포함 11~14)
  let tries = 0;
  while (cars.length < want + 1 && tries++ < 400) {
    const h = r() < 0.5, len = r() < 0.38 ? 3 : 2, fix = Math.floor(r() * 6), p = Math.floor(r() * (7 - len));
    if (h && fix === ROW) continue; // 빨간 차 줄에는 가로 차 없음
    const cells = []; for (let k = 0; k < len; k++) cells.push(h ? fix * 6 + p + k : (p + k) * 6 + fix);
    if (cells.some((x) => g[x])) continue;
    cells.forEach((x) => (g[x] = 1)); cars.push({ h, fix, len }); pos.push(p);
  }
  const key = (p) => p.join(',');
  const seen = new Map([[key(pos), pos]]), q = [pos];
  for (let i = 0; i < q.length; i++) { if (q.length > 400000) return null; for (const n of neighbors(cars, q[i])) { const k = key(n); if (!seen.has(k)) { seen.set(k, n); q.push(n); } } }
  // 출구 상태(빨간 차 4번 칸)에서 거꾸로 거리 계산
  const dist = new Map(); const bq = [];
  for (const [k, p] of seen) if (p[0] === 4) { dist.set(k, 0); bq.push(p); }
  for (let i = 0; i < bq.length; i++) { const d = dist.get(key(bq[i])); for (const n of neighbors(cars, bq[i])) { const k = key(n); if (!dist.has(k)) { dist.set(k, d + 1); bq.push(n); } } }
  let best = null, bd = -1;
  for (const [k, d] of dist) if (d >= MIN && d <= MAX && d > bd) { bd = d; best = seen.get(k); }
  if (!best) return null;
  // 빨간 차 바로 앞이 막혀 있어야 함
  const og = occ(cars, best); let blockers = 0;
  for (let c = best[0] + 2; c < 6; c++) if (og[ROW * 6 + c] >= 0) blockers++;
  if (blockers < 2) return null;
  if (cars.filter((c) => c.len === 3).length < 2) return null; // 트럭 2대 이상
  return { moves: bd, cars: cars.map((c, i) => ({ h: c.h, len: c.len, r: c.h ? c.fix : best[i], c: c.h ? best[i] : c.fix })) };
}
const r = rng(SEED), out = [];
let n = 0;
while (out.length < COUNT && n++ < 200000) { const p = tryMake(r); if (p) { out.push(p); console.error('found', p.moves, out.length); } }
console.error('made', out.length, 'tries', n, 'moves', out.map((p) => p.moves).join(' '));
console.log('// tools/make_parking.mjs 로 생성됨 (최소 이동 수가 ' + MIN + '~' + MAX + '인 퍼즐)\nexport const PARKING = ' + JSON.stringify(out) + ';');
