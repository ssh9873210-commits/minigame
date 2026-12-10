import { rng, randInt, shuffle } from '../rng.js';
// 빈 병이 1개뿐이면 무작위 섞기는 거의 풀 수 없음 →
// 색 덩어리(2,2 / 3,1 / 2,1,1)로 섞은 뒤 내장 솔버로 '풀 수 있는 퍼즐'만 채택.
// 같은 시드 → 모든 학생에게 동일한 퍼즐.
export const CAP = 4;

export function canMove(s, i, j) {
  if (i === j) return 0;
  const a = s[i], b = s[j];
  if (!a.length || b.length >= CAP) return 0;
  const c = a[a.length - 1];
  if (b.length && b[b.length - 1] !== c) return 0;
  let run = 0; for (let t = a.length - 1; t >= 0 && a[t] === c; t--) run++;
  return Math.min(run, CAP - b.length);
}
export const isDone = (s) => s.every((b) => b.length === 0 || (b.length === CAP && b.every((x) => x === b[0])));

export function solve(start, limit = 200000) {
  const seen = new Set(); let nodes = 0;
  const key = (s) => s.map((b) => b.join('')).sort().join('|');
  function dfs(s, depth) {
    if (isDone(s)) return depth;
    if (++nodes > limit) return -1;
    const k = key(s); if (seen.has(k)) return -2; seen.add(k);
    for (let i = 0; i < s.length; i++) {
      const a = s[i]; if (!a.length) continue;
      const whole = a.every((x) => x === a[0]);
      if (whole && a.length === CAP) continue;
      for (let j = 0; j < s.length; j++) {
        if (!s[j].length && whole) continue;
        const m = canMove(s, i, j); if (!m) continue;
        const ns = s.map((x) => x.slice());
        const c = ns[i][ns[i].length - 1];
        ns[i].length -= m; for (let q = 0; q < m; q++) ns[j].push(c);
        const r = dfs(ns, depth + 1);
        if (r >= 0 || r === -1) return r;
      }
    }
    return -2;
  }
  return dfs(start, 0);
}

function chunked(r, colors) {
  const parts = [[2, 2], [2, 1, 1], [3, 1], [2, 2], [1, 1, 2]];
  for (let tries = 0; tries < 2000; tries++) {
    const chunks = [];
    for (let c = 0; c < colors; c++) for (const n of parts[randInt(r, parts.length)]) chunks.push(Array(n).fill(c));
    shuffle(r, chunks);
    chunks.sort((a, b) => b.length - a.length + (r() - 0.5) * 1.5);
    const st = Array.from({ length: colors }, () => []);
    let ok = true;
    for (const ch of chunks) {
      const cand = [];
      for (let i = 0; i < st.length; i++) if (st[i].length + ch.length <= CAP && (!st[i].length || st[i][st[i].length - 1] !== ch[0])) cand.push(i);
      if (!cand.length) { ok = false; break; }
      st[cand[randInt(r, cand.length)]].push(...ch);
    }
    if (ok && st.every((b) => b.length === CAP && !b.every((x) => x === b[0]))) return st;
  }
  return null;
}

export function generate(seed, colors = 9, bottles = 10) {
  for (let attempt = 0; attempt < 500; attempt++) {
    const st = chunked(rng((seed >>> 0) * 31 + attempt * 977 + 1), colors);
    if (!st) continue;
    while (st.length < bottles) st.push([]);
    if (solve(st) >= 0) return st;
  }
  throw new Error('puzzle generation failed');
}
