import { rng, randInt, shuffle } from '../rng.js';
// 빈 병이 1개뿐이면 무작위 섞기는 거의 풀 수 없음 →
// 작은 색 덩어리(1~2칸)로 잘게 섞은 뒤 내장 솔버로 '풀 수 있는 퍼즐'만 채택.
// 같은 시드 → 모든 학생에게 동일한 퍼즐.
export const CAP = 5;

export function canMove(s, i, j, cap = CAP) {
  if (i === j) return 0;
  const a = s[i], b = s[j];
  if (!a.length || b.length >= cap) return 0;
  const c = a[a.length - 1];
  if (b.length && b[b.length - 1] !== c) return 0;
  let run = 0; for (let t = a.length - 1; t >= 0 && a[t] === c; t--) run++;
  return Math.min(run, cap - b.length);
}
export const isDone = (s, cap = CAP) => s.every((b) => b.length === 0 || (b.length === cap && b.every((x) => x === b[0])));

/** 깊이우선 탐색. 반환: 풀이 길이(>=0), -1 탐색 한도 초과, -2 풀 수 없음. nodes = 탐색한 상태 수(난이도 지표) */
export function solve(start, cap = CAP, limit = 300000) {
  const seen = new Set(); let nodes = 0;
  const key = (s) => s.map((b) => b.join(',')).sort().join('|');
  function dfs(s, depth) {
    if (isDone(s, cap)) return depth;
    if (++nodes > limit) return -1;
    const k = key(s); if (seen.has(k)) return -2; seen.add(k);
    for (let i = 0; i < s.length; i++) {
      const a = s[i]; if (!a.length) continue;
      const whole = a.every((x) => x === a[0]);
      if (whole && a.length === cap) continue;
      for (let j = 0; j < s.length; j++) {
        if (!s[j].length && whole) continue;
        const m = canMove(s, i, j, cap); if (!m) continue;
        const ns = s.map((x) => x.slice());
        const c = ns[i][ns[i].length - 1];
        ns[i].length -= m; for (let q = 0; q < m; q++) ns[j].push(c);
        const r = dfs(ns, depth + 1);
        if (r >= 0 || r === -1) return r;
      }
    }
    return -2;
  }
  const r = dfs(start, 0);
  return { r, nodes };
}

// 5층: 3덩어리 위주 + 가끔 4덩어리 (덩어리가 적을수록 쉬움)
const PARTS = { 4: [[2, 1, 1], [1, 2, 1], [2, 2], [1, 1, 2]], 5: [[2, 2, 1], [2, 1, 2], [1, 2, 2], [2, 2, 1], [2, 1, 2], [1, 2, 2], [2, 1, 1, 1]] };
function chunked(r, colors, cap) {
  const parts = PARTS[cap];
  for (let tries = 0; tries < 3000; tries++) {
    const chunks = [];
    for (let c = 0; c < colors; c++) for (const n of parts[randInt(r, parts.length)]) chunks.push(Array(n).fill(c));
    shuffle(r, chunks);
    chunks.sort((a, b) => b.length - a.length + (r() - 0.5) * 1.5);
    const st = Array.from({ length: colors }, () => []);
    let ok = true;
    for (const ch of chunks) {
      const cand = [];
      for (let i = 0; i < st.length; i++) if (st[i].length + ch.length <= cap && (!st[i].length || st[i][st[i].length - 1] !== ch[0])) cand.push(i);
      if (!cand.length) { ok = false; break; }
      st[cand[randInt(r, cand.length)]].push(...ch);
    }
    // 같은 색이 3칸 이상 붙어있지 않게 (너무 쉬운 배치 제외)
    const run3 = (b) => b.some((x, i) => i >= 2 && b[i - 1] === x && b[i - 2] === x);
    if (ok && st.every((b) => b.length === cap && !run3(b))) return st;
  }
  return null;
}

export function generate(seed, colors = 12, bottles = 13, cap = CAP, tries = 0) {
  let best = null;
  for (let attempt = 0; attempt < 400; attempt++) {
    const st = chunked(rng((seed >>> 0) * 31 + attempt * 977 + 1), colors, cap);
    if (!st) continue;
    while (st.length < bottles) st.push([]);
    const { r, nodes } = solve(st, cap);
    if (r < 0) continue;
    // 솔버가 오래 헤맨 퍼즐 = 어려운 퍼즐. 적당히 어려운 것을 우선 채택
    if (nodes >= 60) return st;
    if (!best || nodes > best.nodes) best = { st, nodes };
    if (attempt > 60 && best) return best.st;
  }
  if (best) return best.st;
  if (tries < 5) return generate((seed ^ 0x5bd1e995) + 7, colors, bottles, cap, tries + 1); // 드물게 실패하면 다른 시드로
  throw new Error('puzzle generation failed');
}
