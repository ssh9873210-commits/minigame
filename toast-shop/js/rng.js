// 시드 기반 난수: 같은 시드면 모든 학생이 같은 문제를 받음
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const randInt = (r, n) => Math.floor(r() * n);
export function shuffle(r, arr) {
  for (let i = arr.length - 1; i > 0; i--) { const j = randInt(r, i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}
