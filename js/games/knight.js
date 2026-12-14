// 기사의 여정: 행동 카드 2장 중 1장을 골라 기사를 움직여, 몬스터 5마리를 모두를 잡고 오른쪽 아래 성(4칸)에 도착하기
import { rng, randInt, shuffle } from '../rng.js';
import { burst } from '../fx.js';

export const N = 12;
const HAND = 2; // 한 번에 보여 주는 행동 카드 수
const POTION = 20, NEED = 5, MAX_HP = 100, HEAL = 3, HIT = 40, PAIN = 10, START = 0;
export const GOAL = [(N - 2) * N + N - 2, (N - 2) * N + N - 1, (N - 1) * N + N - 2, N * N - 1]; // 오른쪽 아래 구석 2x2
const isGoal = (c) => GOAL.includes(c);
const X = (c) => c % N, Y = (c) => Math.floor(c / N);
const cheb = (a, b) => Math.max(Math.abs(X(a) - X(b)), Math.abs(Y(a) - Y(b)));

// ---------- 이동 카드 ----------
const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const walk = (dirs, ks) => dirs.flatMap(([dx, dy]) => ks.map((k) => ({ dx: dx * k, dy: dy * k })));
export const CARDS = [
  { id: 'step', name: '한 걸음', sub: '상하좌우 1칸', w: 4, moves: walk(ORTHO, [1]) },
  { id: 'diag', name: '대각선', sub: '대각선 1칸', w: 3, moves: walk(DIAG, [1]) },
  { id: 'any', name: '아무 방향', sub: '주변 8칸 중 1칸', w: 2, moves: walk([...ORTHO, ...DIAG], [1]) },
  { id: 'dash', name: '두 걸음', sub: '상하좌우 2칸', w: 3, moves: walk(ORTHO, [2]) },
  { id: 'diag2', name: '대각선 두 걸음', sub: '대각선 2칸', w: 2, moves: walk(DIAG, [2]) },
  { id: 'row', name: '가로 달리기', sub: '좌우 1~3칸', w: 2, moves: walk([[1, 0], [-1, 0]], [1, 2, 3]) },
  { id: 'col', name: '세로 달리기', sub: '위아래 1~3칸', w: 2, moves: walk([[0, 1], [0, -1]], [1, 2, 3]) },
];
const WSUM = CARDS.reduce((s, c) => s + c.w, 0);

// ---------- 지도 만들기 (같은 시드 → 모든 학생 같은 지도) ----------
export function makeMap(seed) {
  for (let t = 0; ; t++) { const m = tryMap(rng((seed ^ 0x6b6e1) + t * 7919)); if (m) return m; }
}
function tryMap(r) {
  const T = new Array(N * N).fill('');
  const inB = (x, y) => x >= 0 && y >= 0 && x < N && y < N, idx = (x, y) => y * N + x;
  const W = (x, y) => inB(x, y) && T[idx(x, y)] === 'river';
  // 강: 오른쪽 위에서 왼쪽 아래로 굽이쳐 흐르며 출발(왼쪽 위)과 성(오른쪽 아래)을 갈라놓음
  let x, y;
  if (r() < 0.5) { x = 5 + randInt(r, N - 7); y = 0; } else { x = N - 1; y = 2 + randInt(r, N - 7); }
  T[idx(x, y)] = 'river';
  let dir = r() < 0.5 ? 0 : 1; // 0 = 아래로, 1 = 왼쪽으로
  for (let guard = 0; x > 0 && y < N - 1 && guard < 60; guard++) {
    const run = 2 + randInt(r, 3);
    for (let k = 0; k < run && x > 0 && y < N - 1; k++) {
      let nx = dir ? x - 1 : x, ny = dir ? y : y + 1;
      // 출발·성 근처로는 흐르지 않게 방향을 바꿈
      if (cheb(idx(nx, ny), START) < 3 || GOAL.some((g) => cheb(idx(nx, ny), g) < 3)) { dir ^= 1; nx = dir ? x - 1 : x; ny = dir ? y : y + 1; if (cheb(idx(nx, ny), START) < 3 || GOAL.some((g) => cheb(idx(nx, ny), g) < 3)) return null; }
      x = nx; y = ny; T[idx(x, y)] = 'river';
    }
    dir ^= 1;
  }
  // 다리: 강이 곧게 흐르는 칸 중에서 서로 떨어진 2~3곳
  const straight = [];
  for (let c = 0; c < N * N; c++) {
    if (T[c] !== 'river') continue; const cx = X(c), cy = Y(c);
    if (W(cx, cy - 1) && W(cx, cy + 1) && !W(cx - 1, cy) && !W(cx + 1, cy) && inB(cx - 1, cy) && inB(cx + 1, cy)) straight.push([c, 'hb']);
    else if (W(cx - 1, cy) && W(cx + 1, cy) && !W(cx, cy - 1) && !W(cx, cy + 1) && inB(cx, cy - 1) && inB(cx, cy + 1)) straight.push([c, 'vb']);
  }
  const bridges = [], bdir = {};
  for (const [c, d] of shuffle(r, straight)) {
    if (bridges.length >= 3) break;
    if (bridges.some((b) => cheb(b, c) < 4)) continue;
    bridges.push(c); bdir[c] = d;
  }
  if (bridges.length < 2) return null;
  bridges.forEach((c) => (T[c] = 'bridge'));
  // 연못: 강에서 떨어진 곳에 작은 물웅덩이 하나
  for (let t = 0; t < 30; t++) {
    const px = 1 + randInt(r, N - 3), py = 1 + randInt(r, N - 3);
    const cells = [idx(px, py), idx(px + 1, py), idx(px, py + 1), idx(px + 1, py + 1)];
    if (r() < 0.5) cells.pop();
    let ok = true;
    for (const c of cells) for (let d = 0; d < N * N; d++) if ((T[d] === 'river' || T[d] === 'bridge') && cheb(c, d) < 3) ok = false;
    if (!ok || cells.some((c) => cheb(c, START) < 3 || GOAL.some((g) => cheb(c, g) < 3))) continue;
    cells.forEach((c) => (T[c] = 'river')); break;
  }
  // 비워 둘 칸: 출발 주변, 성, 다리 양옆
  const keep = new Set([START, 1, N, N + 1, ...GOAL]);
  for (let c = 0; c < N * N; c++) if (GOAL.some((g) => cheb(c, g) === 1)) keep.add(c);
  for (const b of bridges) for (const [dx, dy] of ORTHO) { const xx = X(b) + dx, yy = Y(b) + dy; if (xx >= 0 && yy >= 0 && xx < N && yy < N) keep.add(yy * N + xx); }
  const free = () => [...Array(N * N).keys()].filter((c) => T[c] === '' && !keep.has(c));
  // 장애물·함정은 서로 붙지 않게 흩어 놓기
  const OBJ = ['rock', 'spike', 'trap', 'tree'];
  const gap = (c, d, skip = []) => { for (let o = 0; o < N * N; o++) if (OBJ.includes(T[o]) && !skip.includes(o) && cheb(c, o) < d) return false; return true; };
  const put = (kind, n) => { let k = 0; for (const c of shuffle(r, free())) { if (k >= n) break; if (gap(c, 2)) { T[c] = kind; k++; } } };
  // 숲: 나무 2~3그루씩 2~3무리 (다른 것과 떨어진 곳)
  const groves = 2 + randInt(r, 2);
  for (let g = 0; g < groves; g++) {
    const seed = shuffle(r, free()).find((c) => gap(c, 4)); if (seed === undefined) break;
    const grove = [seed]; T[seed] = 'tree';
    const want = 2 + randInt(r, 2);
    while (grove.length < want) {
      const nb = grove.flatMap((c) => ORTHO.map(([dx, dy]) => [X(c) + dx, Y(c) + dy])).filter(([xx, yy]) => inB(xx, yy) && T[idx(xx, yy)] === '' && !keep.has(idx(xx, yy)) && gap(idx(xx, yy), 2, grove));
      if (!nb.length) break; const [xx, yy] = nb[randInt(r, nb.length)]; T[idx(xx, yy)] = 'tree'; grove.push(idx(xx, yy));
    }
  }
  put('rock', 4 + randInt(r, 2));
  put('spike', 6 + randInt(r, 2));
  put('trap', 6 + randInt(r, 2));
  // 회복 물약 2개: 왼쪽 아래(7시)와 오른쪽 위(1시)에 하나씩, 맨 가장자리 줄은 피함
  const H = N / 2, pots = [];
  for (const zone of [(x, y) => x < H && y >= H, (x, y) => x >= H && y < H]) {
    const c = shuffle(r, free()).find((c) => zone(X(c), Y(c)) && X(c) > 0 && Y(c) > 0 && X(c) < N - 1 && Y(c) < N - 1 && gap(c, 2));
    if (c === undefined) return null;
    pots.push(c); T[c] = 'potion';
  }

  // 몬스터 5마리: 가장자리 줄은 피하고, 출발·성·물약·서로에게서 떨어진 곳
  const mons = [];
  for (const c of shuffle(r, free())) {
    if (mons.length >= 5) break;
    if (X(c) === 0 || Y(c) === 0 || X(c) === N - 1 || Y(c) === N - 1 || pots.some((q) => cheb(c, q) < 3)) continue;
    if (cheb(c, START) < 4 || GOAL.some((g) => cheb(c, g) < 4) || mons.some((m) => cheb(c, m) < 4)) continue;
    mons.push(c);
  }
  if (mons.length < 5) return null;

  // 강 양쪽에 몬스터가 있어야 하고, 갈 수 있는 칸은 모두 이어져 있어야 함
  const blocked = (c) => T[c] === 'river' || T[c] === 'rock' || T[c] === 'tree' || mons.includes(c);
  const fill = (from, noBridge) => {
    const seen = new Set([from]), q = [from];
    while (q.length) {
      const c = q.pop();
      for (const [dx, dy] of ORTHO) {
        const xx = X(c) + dx, yy = Y(c) + dy, n = yy * N + xx;
        if (xx < 0 || yy < 0 || xx >= N || yy >= N || seen.has(n) || blocked(n) || (noBridge && T[n] === 'bridge')) continue;
        seen.add(n); q.push(n);
      }
    }
    return seen;
  };
  const all = fill(START, false);
  for (let c = 0; c < N * N; c++) if (!blocked(c) && !all.has(c)) return null;
  const side = fill(START, true);
  const near = mons.filter((m) => [...side].some((c) => cheb(c, m) === 1)).length;
  if (near < 2 || near > 3) return null;
  const kinds = shuffle(r, [0, 0, 1, 1, randInt(r, 2)]);
  return { T, bridges, bdir, mons: mons.map((c, i) => ({ c, kind: kinds[i] })) };
}

// ---------- 그림 ----------
// 받침에 따라 조사 고르기 (예: 고블린과 / 해골 전사와)
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c % 28 ? a : b); };
const SV = (inner, vb = 100) => `<svg viewBox="0 0 ${vb} ${vb}" aria-hidden="true">${inner}</svg>`;
const KNIGHT = SV(`<defs><linearGradient id="kqSt" x1="0" x2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#ccd5df"/><stop offset="1" stop-color="#7f8d9c"/></linearGradient>
  <linearGradient id="kqBl" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4385ee"/><stop offset="1" stop-color="#1d4596"/></linearGradient>
  <linearGradient id="kqBd" x1="0" x2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#e3e9ef"/><stop offset="1" stop-color="#97a5b3"/></linearGradient></defs>
  <ellipse cx="50" cy="94" rx="28" ry="5" fill="rgba(0,0,0,.3)"/>
  <path d="M48 20 Q44 6 56 3 Q70 2 78 14 Q70 10 64 12 Q72 16 74 25 Q64 16 56 19Z" fill="#e53935" stroke="#7a1414" stroke-width="2" stroke-linejoin="round"/>
  <path d="M54 8 Q64 7 70 13 M55 13 Q63 13 68 19" stroke="#ff8a80" stroke-width="1.6" fill="none"/>
  <path d="M33 54 Q24 76 27 93 Q50 97 73 93 Q76 76 67 54Z" fill="#c62828" stroke="#5f0a0a" stroke-width="2.5"/>
  <path d="M35 72 Q33 82 35 92 M65 72 Q67 82 65 92" stroke="#8e1414" stroke-width="2" fill="none"/>
  <path d="M39 79 H48 V89 Q48 93 44 93 H35 Q34 89 39 87Z M52 79 H61 V87 Q66 89 65 93 H56 Q52 93 52 89Z" fill="url(#kqSt)" stroke="#3c4856" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M34 57 Q34 52 50 51 Q66 52 66 57 L64 80 Q50 84 36 80Z" fill="url(#kqSt)" stroke="#3c4856" stroke-width="2.5"/>
  <path d="M41 56 H59 L58 82 Q50 85 42 82Z" fill="url(#kqBl)" stroke="#132e66" stroke-width="2"/>
  <path d="M50 59 V70 M45.5 63.5 H54.5" stroke="#ffd54f" stroke-width="3" stroke-linecap="round"/>
  <rect x="35" y="72" width="30" height="5" rx="2" fill="#6d4321" stroke="#3b2412" stroke-width="1.5"/><rect x="47" y="71" width="6" height="7" rx="1.5" fill="#ffd54f" stroke="#8a5a00" stroke-width="1.5"/>
  <g class="wpn" style="transform-origin:64px 58px">  <path d="M64 58 Q73 60 75 68" stroke="#3c4856" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M64 58 Q73 60 75 68" stroke="#cfd8e2" stroke-width="5.5" stroke-linecap="round" fill="none"/>
  <path d="M76.5 62 V15 L79 8 L81.5 15 V62Z" fill="url(#kqBd)" stroke="#3c4856" stroke-width="2" stroke-linejoin="round"/><path d="M79 15 V59" stroke="#97a5b3" stroke-width="1.4"/>
  <rect x="70" y="61" width="18" height="4.5" rx="2" fill="#f2b632" stroke="#7a5212" stroke-width="1.8"/><rect x="77" y="65.5" width="4" height="9" rx="1.5" fill="#6d4321"/><circle cx="79" cy="76.5" r="3" fill="#f2b632" stroke="#7a5212" stroke-width="1.5"/>
  <circle cx="75.5" cy="68" r="4.8" fill="url(#kqSt)" stroke="#3c4856" stroke-width="2"/></g>
  <path d="M26 61 Q25 50 37 49 Q43 51 43 58 Q34 56 26 61Z M74 61 Q75 50 63 49 Q57 51 57 58 Q66 56 74 61Z" fill="url(#kqSt)" stroke="#3c4856" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M30 56 Q35 53 40 54 M70 56 Q65 53 60 54" stroke="#f2b632" stroke-width="1.8" fill="none"/>
  <path d="M33 47 Q32 19 50 18 Q68 19 67 47 L66 54 Q50 59 34 54Z" fill="url(#kqSt)" stroke="#3c4856" stroke-width="2.5"/>
  <path d="M50 18.5 V33 M50 41 V56" stroke="#8d9aa8" stroke-width="2"/>
  <rect x="35" y="33" width="30" height="7" rx="2" fill="#1d252e" stroke="#3c4856" stroke-width="1.5"/>
  <circle cx="43" cy="36.5" r="1.7" fill="#8fe3ff"/><circle cx="57" cy="36.5" r="1.7" fill="#8fe3ff"/>
  <g fill="#3c4856"><circle cx="40" cy="45" r="1.2"/><circle cx="44" cy="45" r="1.2"/><circle cx="40" cy="49" r="1.2"/><circle cx="44" cy="49" r="1.2"/><circle cx="56" cy="45" r="1.2"/><circle cx="60" cy="45" r="1.2"/><circle cx="56" cy="49" r="1.2"/><circle cx="60" cy="49" r="1.2"/><circle cx="37" cy="27" r="1.3"/><circle cx="63" cy="27" r="1.3"/></g>
  <path d="M34.5 54 Q50 59.5 65.5 54" stroke="#f2b632" stroke-width="2.6" fill="none"/>
  <path d="M9 57 H39 V70 Q39 86 24 94.5 Q9 86 9 70Z" fill="#f2b632" stroke="#5f3e05" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M12.5 60 H35.5 V70 Q35.5 84 24 90.5 Q12.5 84 12.5 70Z" fill="#c62828"/>
  <path d="M12.5 60 H24 V72 H12.5Z M24 72 H35.5 Q35.5 84 24 90.5Z" fill="#1d4596"/>
  <path d="M24 60 V90 M12.5 72 H35.5" stroke="#f2b632" stroke-width="2.6"/>
  <circle cx="24" cy="72" r="3.6" fill="#ffe082" stroke="#5f3e05" stroke-width="1.3"/>
  <path d="M14 62 Q16 60 22 60" stroke="#fff" stroke-width="1.6" opacity=".6" fill="none"/>`);
const SH = '<ellipse cx="50" cy="93" rx="30" ry="5.5" fill="rgba(0,0,0,.3)"/>';
export const MONSTERS = [
  { name: '고블린', svg: SV(`${SH}
    <ellipse cx="41" cy="90" rx="8" ry="4.5" fill="#6d4321" stroke="#2b1a0c" stroke-width="2"/><ellipse cx="59" cy="90" rx="8" ry="4.5" fill="#6d4321" stroke="#2b1a0c" stroke-width="2"/>
    <path d="M36 66 Q28 70 28 78" stroke="#2d5a1e" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M36 66 Q28 70 28 78" stroke="#86d45e" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="28" cy="79" r="4.5" fill="#86d45e" stroke="#2d5a1e" stroke-width="2"/>
    <path d="M34 88 Q32 63 50 61 Q68 63 66 88Z" fill="#86d45e" stroke="#2d5a1e" stroke-width="2.5"/>
    <path d="M35 73 Q50 69 65 73 L66 85 L61 89 L56 85 L50 89 L44 85 L39 89 L34 85Z" fill="#a0673a" stroke="#4a2e14" stroke-width="2" stroke-linejoin="round"/>
    <rect x="34" y="71" width="32" height="4.5" rx="2" fill="#5d3a1a"/><rect x="47" y="70" width="6" height="6.5" rx="1.5" fill="#ffd54f" stroke="#8a5a00" stroke-width="1.2"/>
    <g class="wpn" style="transform-origin:64px 63px"><path d="M64 63 Q72 65 75 70" stroke="#2d5a1e" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M64 63 Q72 65 75 70" stroke="#86d45e" stroke-width="5" stroke-linecap="round" fill="none"/>
      <path d="M74 67 L79 37 Q81 32 84 36 L80 69Z" fill="#eef3f7" stroke="#3a4450" stroke-width="2" stroke-linejoin="round"/><path d="M80 40 L78.5 62" stroke="#b9c4cf" stroke-width="1.5"/>
      <rect x="70" y="65" width="14" height="4" rx="2" fill="#8d5a2b" stroke="#3b2412" stroke-width="1.5" transform="rotate(10 77 67)"/>
      <circle cx="76" cy="70.5" r="4.5" fill="#86d45e" stroke="#2d5a1e" stroke-width="2"/></g>
    <path d="M27 38 Q9 28 2 35 Q12 47 27 49Z M73 38 Q91 28 98 35 Q88 47 73 49Z" fill="#86d45e" stroke="#2d5a1e" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M25 40.5 Q13 35 8 37.5 Q14 44 25 45.5Z M75 40.5 Q87 35 92 37.5 Q86 44 75 45.5Z" fill="#f4a3a3"/>
    <ellipse cx="50" cy="42" rx="27" ry="24" fill="#86d45e" stroke="#2d5a1e" stroke-width="2.5"/>
    <path d="M24.5 36 Q27 16 50 16 Q73 16 75.5 36 Q50 26 24.5 36Z" fill="#e53935" stroke="#7a1414" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M73 28 Q85 22 90 27 Q85 33 75 33Z M74 31 Q84 34 85 41 Q78 40 73 34Z" fill="#e53935" stroke="#7a1414" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="38" cy="25" r="1.8" fill="#fff"/><circle cx="50" cy="21" r="1.8" fill="#fff"/><circle cx="62" cy="25" r="1.8" fill="#fff"/>
    <ellipse cx="40" cy="45" rx="7" ry="8" fill="#fff" stroke="#2d5a1e" stroke-width="2"/><ellipse cx="60" cy="45" rx="7" ry="8" fill="#fff" stroke="#2d5a1e" stroke-width="2"/>
    <ellipse cx="41.5" cy="46" rx="4.5" ry="5.5" fill="#2b2b2b"/><ellipse cx="61.5" cy="46" rx="4.5" ry="5.5" fill="#2b2b2b"/><circle cx="43.3" cy="43.5" r="1.8" fill="#fff"/><circle cx="63.3" cy="43.5" r="1.8" fill="#fff"/>
    <path d="M32 36 Q39 34 46 38 M68 36 Q61 34 54 38" stroke="#2d5a1e" stroke-width="2.8" stroke-linecap="round" fill="none"/>
    <ellipse cx="31.5" cy="54" rx="4" ry="2.5" fill="#ff8a80" opacity=".75"/><ellipse cx="68.5" cy="54" rx="4" ry="2.5" fill="#ff8a80" opacity=".75"/>
    <path d="M42 56 Q50 63 58 56 Q50 58.5 42 56Z" fill="#6b2222" stroke="#2d5a1e" stroke-width="2.2" stroke-linejoin="round"/><path d="M45.5 57.2 L47 60.5 L48.8 57.8Z" fill="#fff"/>`) },
  { name: '해골 전사', svg: SV(`${SH}
    <path d="M44 78 V88 M56 78 V88" stroke="#5b5246" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M44 78 V88 M56 78 V88" stroke="#fbf8ef" stroke-width="4" stroke-linecap="round" fill="none"/><ellipse cx="42" cy="90" rx="6.5" ry="3.8" fill="#fbf8ef" stroke="#5b5246" stroke-width="2"/><ellipse cx="58" cy="90" rx="6.5" ry="3.8" fill="#fbf8ef" stroke="#5b5246" stroke-width="2"/>
    <path d="M36 65 Q28 69 28 77" stroke="#5b5246" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M36 65 Q28 69 28 77" stroke="#fbf8ef" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="28" cy="78" r="4.2" fill="#fbf8ef" stroke="#5b5246" stroke-width="2"/>
    <path d="M42 75 Q50 81 58 75 L57 80 Q50 84 43 80Z" fill="#fbf8ef" stroke="#5b5246" stroke-width="2"/>
    <path d="M37 63 Q50 57 63 63 Q64 74 50 78 Q36 74 37 63Z" fill="#fbf8ef" stroke="#5b5246" stroke-width="2.2"/>
    <path d="M42 67 Q50 64 58 67 M43 72 Q50 69 57 72 M50 62 V77" stroke="#5b5246" stroke-width="1.8" fill="none"/>
    <path d="M33 58 Q50 65 67 58 L67 63.5 Q50 70.5 33 63.5Z" fill="#7e57c2" stroke="#3a2470" stroke-width="2" stroke-linejoin="round"/><path d="M38 63 L31 76 L41 72Z" fill="#7e57c2" stroke="#3a2470" stroke-width="2" stroke-linejoin="round"/>
    <g class="wpn" style="transform-origin:64px 63px"><path d="M64 63 Q72 65 75 70" stroke="#5b5246" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M64 63 Q72 65 75 70" stroke="#fbf8ef" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path d="M76 68 L84 36" stroke="#5b5246" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M76 68 L84 36" stroke="#fbf8ef" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="81" cy="33" r="4.5" fill="#fbf8ef" stroke="#5b5246" stroke-width="2"/><circle cx="87.5" cy="35" r="4.5" fill="#fbf8ef" stroke="#5b5246" stroke-width="2"/><path d="M80 37 Q84 33 88 38" stroke="#fbf8ef" stroke-width="4" fill="none"/>
      <circle cx="76" cy="70.5" r="4.2" fill="#fbf8ef" stroke="#5b5246" stroke-width="2"/></g>
    <path d="M26 38 Q26 13 50 13 Q74 13 74 38 Q74 50 64 54 V60 H36 V54 Q26 50 26 38Z" fill="#fbf8ef" stroke="#5b5246" stroke-width="2.5" stroke-linejoin="round"/>
    <ellipse cx="40" cy="23" rx="8" ry="4.5" fill="#fff"/>
    <ellipse cx="40" cy="38" rx="8" ry="8.5" fill="#2a2440"/><ellipse cx="60" cy="38" rx="8" ry="8.5" fill="#2a2440"/>
    <circle cx="41" cy="39" r="3.4" fill="#7df9ff"/><circle cx="61" cy="39" r="3.4" fill="#7df9ff"/><circle cx="42.3" cy="37.5" r="1.3" fill="#fff"/><circle cx="62.3" cy="37.5" r="1.3" fill="#fff"/>
    <path d="M50 46 Q46.5 50.5 50 51.5 Q53.5 50.5 50 46Z" fill="#2a2440"/>
    <path d="M38 55 H62" stroke="#5b5246" stroke-width="2"/><path d="M44 52 V58.5 M50 52 V58.5 M56 52 V58.5" stroke="#5b5246" stroke-width="1.6"/>
    <path d="M64 18 L61 24 L65 27" stroke="#5b5246" stroke-width="1.6" fill="none"/>`) },
];
const ROCK = SV('<ellipse cx="50" cy="86" rx="40" ry="7" fill="rgba(0,0,0,.22)"/>' +
  '<path d="M14 82 Q8 60 24 48 Q36 30 58 34 Q80 38 84 60 Q88 80 74 85 H24 Q15 86 14 82Z" fill="#a9a39a" stroke="#4a4540" stroke-width="3.5" stroke-linejoin="round"/>' +
  '<path d="M58 34 Q80 38 84 60 Q88 80 74 85 H52 Q70 70 58 34Z" fill="#8c867d"/>' +
  '<path d="M24 50 Q34 36 52 38 Q40 42 32 54Z" fill="#d3cec6"/>' +
  '<path d="M60 70 Q58 58 70 56 Q82 58 82 72 Q80 84 70 85 Q60 82 60 70Z" fill="#9c968d" stroke="#4a4540" stroke-width="3"/><path d="M64 64 Q68 59 74 60" stroke="#cfcac2" stroke-width="3" fill="none" stroke-linecap="round"/>' +
  '<path d="M26 44 Q30 34 40 36 Q48 30 56 35 Q50 40 42 40 Q34 42 26 44Z" fill="#6aa84f" stroke="#38702a" stroke-width="2" stroke-linejoin="round"/>' +
  '<path d="M38 60 L44 66 L42 74" stroke="#5f5a53" stroke-width="2.5" fill="none" stroke-linecap="round"/>');
const TREE = SV('<ellipse cx="50" cy="90" rx="30" ry="6" fill="rgba(0,0,0,.25)"/><rect x="44" y="74" width="12" height="16" rx="2" fill="#7a4b23" stroke="#3b2412" stroke-width="2.5"/>' +
  '<path d="M50 6 L80 44 H66 L88 70 H64 L84 82 H16 L36 70 H12 L34 44 H20Z" fill="#2e8b57" stroke="#14452a" stroke-width="3" stroke-linejoin="round"/>' +
  '<path d="M50 6 L80 44 H66 L88 70 H64 L84 82 H50Z" fill="#23704a"/>' +
  '<path d="M50 6 L62 22 Q56 26 50 22 Q44 27 38 22Z M34 44 Q42 49 50 45 Q58 50 66 44 L60 37 Q50 41 40 37Z M36 70 Q46 75 54 71 Q60 75 64 70 L58 62 Q48 66 42 62Z" fill="#f4fbff" stroke="#bcd7e6" stroke-width="1.2" stroke-linejoin="round"/>');
const POTION_SVG = SV('<ellipse cx="50" cy="90" rx="24" ry="5" fill="rgba(0,0,0,.25)"/><circle cx="50" cy="58" r="34" fill="#ff8a80" opacity=".28"/>' +
  '<path d="M40 14 H60 V32 Q78 40 78 62 Q78 88 50 88 Q22 88 22 62 Q22 40 40 32Z" fill="#e3f2fd" fill-opacity=".85" stroke="#37474f" stroke-width="3.5" stroke-linejoin="round"/>' +
  '<path d="M25 60 Q50 52 75 60 Q76 86 50 86 Q24 86 25 60Z" fill="#e53935"/><path d="M30 64 Q50 58 70 64" stroke="#ff8a80" stroke-width="3" fill="none" stroke-linecap="round"/>' +
  '<path d="M50 80 Q36 70 38 63 Q41 57 50 63 Q59 57 62 63 Q64 70 50 80Z" fill="#fff"/>' +
  '<rect x="37" y="8" width="26" height="10" rx="3" fill="#8d5a2b" stroke="#3b2412" stroke-width="3"/>' +
  '<path d="M32 44 Q30 52 31 58" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".9"/>' +
  '<path d="M80 22 l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3Z M14 30 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2Z" fill="#ffd54f"/>');
const SPIKE = SV('<rect x="5" y="5" width="90" height="90" rx="10" fill="#d9b779" stroke="#7a5a2a" stroke-width="4"/><rect x="12" y="12" width="76" height="76" rx="6" fill="#c9a263" stroke="#b23b2e" stroke-width="3" stroke-dasharray="9 6"/>' +
  '<ellipse cx="28" cy="35" rx="8" ry="3" fill="#5a4426"/><path d="M21 35 L28 18 L28 35Z" fill="#f1f4f7" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><path d="M28 18 L35 35 L28 35Z" fill="#8995a1" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="50" cy="35" rx="8" ry="3" fill="#5a4426"/><path d="M43 35 L50 18 L50 35Z" fill="#f1f4f7" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><path d="M50 18 L57 35 L50 35Z" fill="#8995a1" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="72" cy="35" rx="8" ry="3" fill="#5a4426"/><path d="M65 35 L72 18 L72 35Z" fill="#f1f4f7" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><path d="M72 18 L79 35 L72 35Z" fill="#8995a1" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="28" cy="58" rx="8" ry="3" fill="#5a4426"/><path d="M21 58 L28 41 L28 58Z" fill="#f1f4f7" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><path d="M28 41 L35 58 L28 58Z" fill="#8995a1" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="50" cy="58" rx="8" ry="3" fill="#5a4426"/><path d="M43 58 L50 41 L50 58Z" fill="#f1f4f7" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><path d="M50 41 L57 58 L50 58Z" fill="#8995a1" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="72" cy="58" rx="8" ry="3" fill="#5a4426"/><path d="M65 58 L72 41 L72 58Z" fill="#f1f4f7" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><path d="M72 41 L79 58 L72 58Z" fill="#8995a1" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="28" cy="81" rx="8" ry="3" fill="#5a4426"/><path d="M21 81 L28 64 L28 81Z" fill="#f1f4f7" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><path d="M28 64 L35 81 L28 81Z" fill="#8995a1" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="50" cy="81" rx="8" ry="3" fill="#5a4426"/><path d="M43 81 L50 64 L50 81Z" fill="#f1f4f7" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><path d="M50 64 L57 81 L50 81Z" fill="#8995a1" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="72" cy="81" rx="8" ry="3" fill="#5a4426"/><path d="M65 81 L72 64 L72 81Z" fill="#f1f4f7" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/><path d="M72 64 L79 81 L72 81Z" fill="#8995a1" stroke="#38424c" stroke-width="1.6" stroke-linejoin="round"/>');
const TRAP = SV('<ellipse cx="50" cy="56" rx="42" ry="32" fill="#9a7650" stroke="#4e3a24" stroke-width="3"/><ellipse cx="50" cy="58" rx="32" ry="23" fill="#2e1d10"/><ellipse cx="50" cy="65" rx="24" ry="14" fill="#140b05"/>' +
  [[37, 74, 56], [49, 76, 50], [61, 74, 57]].map(([x, b, t]) => `<path d="M${x - 4} ${b} L${x} ${t} L${x + 4} ${b}Z" fill="#d4a062" stroke="#5d3a1a" stroke-width="1.6" stroke-linejoin="round"/>`).join('') +
  '<rect x="10" y="34" width="34" height="8" rx="2" fill="#b07436" stroke="#5d3a1a" stroke-width="2" transform="rotate(-16 27 38)"/><rect x="58" y="70" width="30" height="8" rx="2" fill="#b07436" stroke="#5d3a1a" stroke-width="2" transform="rotate(-24 73 74)"/>' +
  '<ellipse cx="74" cy="34" rx="7" ry="3.5" fill="#6aa84f" transform="rotate(30 74 34)"/><ellipse cx="22" cy="72" rx="7" ry="3.5" fill="#7cb85a" transform="rotate(-25 22 72)"/><ellipse cx="82" cy="52" rx="5" ry="2.8" fill="#5c9a42"/>');
const BRIDGE = SV('<rect x="-2" y="20" width="104" height="60" fill="#b07436"/>' + [0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${i * 15 + 4} 20 V80" stroke="#7a4b1e" stroke-width="3"/>`).join('') +
  '<rect x="-2" y="14" width="104" height="8" rx="3" fill="#6b3f17"/><rect x="-2" y="78" width="104" height="8" rx="3" fill="#6b3f17"/>');
const CASTLE = SV(`<defs><linearGradient id="kqWall" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#eee2c6"/><stop offset="1" stop-color="#c2ab84"/></linearGradient>
  <linearGradient id="kqRoof" x1="0" x2="1"><stop offset="0" stop-color="#f0625f"/><stop offset=".55" stop-color="#d32f2f"/><stop offset="1" stop-color="#8e1414"/></linearGradient>
  <pattern id="kqBrick" width="22" height="14" patternUnits="userSpaceOnUse"><path d="M0 7 H22 M0 14 H22 M11 0 V7 M0 7 V14" stroke="#a08a63" stroke-width="1.3" fill="none" opacity=".75"/></pattern></defs>
  <ellipse cx="100" cy="190" rx="96" ry="9" fill="rgba(0,0,0,.25)"/>
  <rect x="68" y="50" width="64" height="100" fill="url(#kqWall)" stroke="#5e4c36" stroke-width="4"/><rect x="68" y="50" width="64" height="100" fill="url(#kqBrick)"/>
  <path d="M62 52 L100 6 L138 52Z" fill="url(#kqRoof)" stroke="#5f0a0a" stroke-width="4" stroke-linejoin="round"/>
  <path d="M74 44 L100 14 M84 50 L100 24 M126 44 L100 14 M116 50 L100 24 M70 48 H130" stroke="#7f1010" stroke-width="2" fill="none" opacity=".6"/>
  <path d="M100 6 V-2" stroke="#5a4632" stroke-width="3"/>
  <path d="M86 92 V78 Q86 66 100 66 Q114 66 114 78 V92Z" fill="#ffd54f" stroke="#5e4c36" stroke-width="3.5"/><path d="M100 66 V92 M86 80 H114" stroke="#5e4c36" stroke-width="2.5"/>
  <g class="kq-tw"><rect x="6" y="62" width="48" height="126" fill="url(#kqWall)" stroke="#5e4c36" stroke-width="4"/><rect x="6" y="62" width="48" height="126" fill="url(#kqBrick)"/>
  <rect x="146" y="62" width="48" height="126" fill="url(#kqWall)" stroke="#5e4c36" stroke-width="4"/><rect x="146" y="62" width="48" height="126" fill="url(#kqBrick)"/></g>
  <path d="M0 64 L30 18 L60 64Z M140 64 L170 18 L200 64Z" fill="url(#kqRoof)" stroke="#5f0a0a" stroke-width="4" stroke-linejoin="round"/>
  <path d="M10 58 L30 28 M50 58 L30 28 M150 58 L170 28 M190 58 L170 28 M6 60 H54 M146 60 H194" stroke="#7f1010" stroke-width="2" opacity=".6"/>
  <path d="M30 18 V4 M170 18 V4" stroke="#5a4632" stroke-width="3"/>
  <path class="kq-flag" d="M31 4 Q40 1 47 6 Q40 10 31 12Z" fill="#ffd54f" stroke="#8a5a00" stroke-width="2"/><path class="kq-flag" d="M171 4 Q180 1 187 6 Q180 10 171 12Z" fill="#ffd54f" stroke="#8a5a00" stroke-width="2"/>
  <rect x="25" y="82" width="10" height="20" rx="5" fill="#2b2017" stroke="#5e4c36" stroke-width="2"/><rect x="165" y="82" width="10" height="20" rx="5" fill="#2b2017" stroke="#5e4c36" stroke-width="2"/>
  <rect x="25" y="124" width="10" height="20" rx="5" fill="#ffca28" stroke="#5e4c36" stroke-width="2"/><rect x="165" y="124" width="10" height="20" rx="5" fill="#ffca28" stroke="#5e4c36" stroke-width="2"/>
  <rect x="44" y="112" width="112" height="76" fill="url(#kqWall)" stroke="#5e4c36" stroke-width="4"/><rect x="44" y="112" width="112" height="76" fill="url(#kqBrick)"/>
  ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${44 + i * 20}" y="100" width="12" height="14" fill="#e6d7b8" stroke="#5e4c36" stroke-width="3.5"/>`).join('')}
  <path d="M56 116 H72 V146 L64 140 L56 146Z M128 116 H144 V146 L136 140 L128 146Z" fill="#c62828" stroke="#5f0a0a" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M64 122 L67 128 L64 134 L61 128Z M136 122 L139 128 L136 134 L133 128Z" fill="#ffd54f"/>
  <path d="M74 190 V152 Q74 126 100 126 Q126 126 126 152 V190Z" fill="#3a2414" stroke="#5e4c36" stroke-width="4"/>
  <path class="kq-glow" d="M78 190 V152 Q78 130 100 130 Q122 130 122 152 V190Z" fill="#fff3b0"/>
  <g class="kq-door"><path d="M78 190 V152 Q78 130 100 130 V190Z" fill="#8d5a2b"/><path d="M122 190 V152 Q122 130 100 130 V190Z" fill="#7a4b23"/>
    <path d="M86 136 V190 M93 131 V190 M107 131 V190 M114 136 V190" stroke="#5d3a1a" stroke-width="2"/><path d="M100 130 V190" stroke="#3b2412" stroke-width="3"/>
    <path d="M78 150 H122 M78 172 H122" stroke="#4a4a4a" stroke-width="4"/>
    ${[82, 92, 108, 118].map((x) => `<circle cx="${x}" cy="150" r="1.8" fill="#bdbdbd"/><circle cx="${x}" cy="172" r="1.8" fill="#bdbdbd"/>`).join('')}
    <circle cx="96" cy="162" r="2.5" fill="#ffd54f"/><circle cx="104" cy="162" r="2.5" fill="#ffd54f"/></g>
  <g class="kq-port">${[82, 91, 100, 109, 118].map((x) => `<path d="M${x} 128 V186" stroke="#37474f" stroke-width="3"/>`).join('')}<path d="M76 142 H124 M76 158 H124 M76 174 H124" stroke="#37474f" stroke-width="3"/>
    ${[82, 91, 100, 109, 118].map((x) => `<path d="M${x - 2.5} 185 L${x} 191 L${x + 2.5} 185Z" fill="#37474f"/>`).join('')}</g>
  <path d="M64 168 V182 M136 168 V182" stroke="#5d3a1a" stroke-width="4" stroke-linecap="round"/>
  <path class="kq-fire" d="M64 170 Q58 162 64 152 Q70 162 64 170Z M136 170 Q130 162 136 152 Q142 162 136 170Z" fill="#ff9800" stroke="#e65100" stroke-width="1.5"/>
  <path class="kq-fire" d="M64 169 Q61 164 64 158 Q67 164 64 169Z M136 169 Q133 164 136 158 Q139 164 136 169Z" fill="#ffeb3b"/>
  <g class="kq-lock"><rect x="88" y="152" width="24" height="20" rx="4" fill="#ffd54f" stroke="#8a5a00" stroke-width="3"/><path d="M93 152 V145 Q93 137 100 137 Q107 137 107 145 V152" fill="none" stroke="#8a5a00" stroke-width="4"/><circle cx="100" cy="161" r="3" fill="#8a5a00"/></g>`, 200);

export default function create(stage, ctx) {
  const map = makeMap(ctx.seed), T = map.T;
  const deck = rng(ctx.seed ^ 0x2c4f9);
  const st = { pos: START, hp: MAX_HP, kills: 0, alive: map.mons.map(() => true), hand: [], sel: -1, busy: false, active: false, won: false, moves: 0 };
  let gone = false;
  const live = (c) => map.mons.findIndex((m, i) => st.alive[i] && m.c === c) >= 0;

  // 카드 뽑기 (손에 같은 카드는 겹치지 않게)
  function draw() {
    for (let t = 0; ; t++) {
      let k = deck() * WSUM, i = 0; while (k >= CARDS[i].w) k -= CARDS[i++].w;
      if (t > 8 || !st.hand.includes(i)) return i;
    }
  }
  for (let i = 0; i < HAND; i++) st.hand.push(draw());

  // 한 번의 이동이 가능한지: 도착 칸 반환 (불가능하면 -1)
  const inB = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const river = (x, y) => inB(x, y) && T[y * N + x] === 'river';
  const open = (c) => T[c] !== 'river' && T[c] !== 'rock' && T[c] !== 'tree' && !live(c);
  function dest(p, mv) {
    const x = X(p), y = Y(p), tx = x + mv.dx, ty = y + mv.dy;
    if (!inB(tx, ty)) return -1;
    const t = ty * N + tx; if (!open(t)) return -1;
    const sx = Math.sign(mv.dx), sy = Math.sign(mv.dy);
    let cx = x, cy = y; const n = Math.max(Math.abs(mv.dx), Math.abs(mv.dy));
    for (let i = 1; i <= n; i++) {
      if (sx && sy && river(cx + sx, cy) && river(cx, cy + sy)) return -1; // 강 모서리 사이로 빠져나가기 금지
      cx += sx; cy += sy;
      if (i < n && !open(cy * N + cx)) return -1; // 걷는 길에 바위·강·몬스터가 있으면 못 감
    }
    return t;
  }
  const targetsOf = (slot) => { const out = []; for (const mv of CARDS[st.hand[slot]].moves) { const t = dest(st.pos, mv); if (t >= 0 && !out.some((o) => o.t === t)) out.push({ t }); } return out; };

  // ---------- 화면 ----------
  stage.classList.add('g-kq', 'kq-hidden');
  stage.innerHTML = `<div class="kq"><div class="kq-board"><div class="kq-grid"></div><div class="kq-castle">${CASTLE}</div><div class="kq-layer"></div></div>
    <div class="kq-side"><div class="kq-stat"><div class="kq-row"><span>❤️ 체력</span><b class="kq-hpn"></b></div><div class="kq-hp"><i></i></div>
      <div class="kq-row"><span>👹 잡은 몬스터</span><b class="kq-kn"></b></div></div>
      <div class="kq-msg"></div><div class="kq-hand"></div></div></div>`;
  const root = stage.querySelector('.kq'), board = stage.querySelector('.kq-board'), grid = stage.querySelector('.kq-grid'), layer = stage.querySelector('.kq-layer');
  const handEl = stage.querySelector('.kq-hand'), msgEl = stage.querySelector('.kq-msg'), castle = stage.querySelector('.kq-castle');
  function paintGrid() {
    grid.innerHTML = T.map((t, c) => {
      const cls = ['kq-c', (X(c) + Y(c)) % 2 ? 'alt' : '', t, isGoal(c) ? 'goal' : '', c === START ? 'start' : ''];
      if (t === 'bridge') cls.push(map.bdir[c]);
      const art = t === 'potion' ? POTION_SVG : t === 'rock' ? ROCK : t === 'tree' ? TREE : t === 'spike' ? SPIKE : t === 'trap' ? TRAP : t === 'bridge' ? BRIDGE : '';
      return `<div class="${cls.join(' ')}">${art}</div>`;
    }).join('');
  }
  const unit = (cls, svg, c) => { const d = document.createElement('div'); d.className = 'kq-u ' + cls; d.innerHTML = `<div class="in"><div class="fl">${svg}</div></div>`; at(d, c); layer.appendChild(d); return d; };
  const at = (el, c) => { el.style.setProperty('--x', X(c)); el.style.setProperty('--y', Y(c)); };
  const monEls = map.mons.map((m) => { const e = unit('kq-mon', MONSTERS[m.kind].svg, m.c); e.insertAdjacentHTML('beforeend', '<div class="kq-mhp"><i></i></div>'); return e; });
  const kEl = unit('kq-k', KNIGHT, st.pos);

  function float(c, text, cls) {
    const d = document.createElement('div'); d.className = 'kq-float ' + cls; d.textContent = text; at(d, c); layer.appendChild(d);
    setTimeout(() => d.remove(), 1000);
  }
  function cellXY(c) { const b = layer.getBoundingClientRect(), s = stage.getBoundingClientRect(), cs = b.width / N; return [b.left - s.left + (X(c) + 0.5) * cs, b.top - s.top + (Y(c) + 0.5) * cs]; }
  const say = (t) => { msgEl.innerHTML = t; };

  function render() {
    stage.querySelector('.kq-hpn').textContent = `${st.hp} / ${MAX_HP}`;
    const bar = stage.querySelector('.kq-hp i'); bar.style.width = st.hp + '%';
    bar.style.background = st.hp > 60 ? '#43a047' : st.hp > HIT ? '#f9a825' : '#e53935';
    stage.querySelector('.kq-kn').textContent = `${Math.min(st.kills, NEED)} / ${NEED}`;
    castle.classList.toggle('open', st.kills >= NEED);
    ctx.setProgress(`👹 ${Math.min(st.kills, NEED)}/${NEED}`);
    // 카드
    handEl.innerHTML = st.hand.map((ci, slot) => {
      const card = CARDS[ci], can = targetsOf(slot).length > 0, cells = [];
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const mv = card.moves.find((m) => m.dx === dx && m.dy === dy);
        cells.push(`<span class="${!dx && !dy ? 'me' : mv ? 'on' : ''}"></span>`);
      }
      return `<button class="kq-card${st.sel === slot ? ' sel' : ''}${can ? '' : ' no'}" data-s="${slot}" tabindex="-1"><div class="mini">${cells.join('')}</div><div class="kq-ct"><b>${card.name}</b><small>${card.sub}</small></div></button>`;
    }).join('');
    // 갈 수 있는 칸 표시
    layer.querySelectorAll('.kq-t').forEach((e) => e.remove());
    if (st.sel >= 0 && !st.busy) for (const { t } of targetsOf(st.sel)) {
      const b = document.createElement('button'); b.className = 'kq-t'; b.tabIndex = -1; b.dataset.c = t; at(b, t); layer.appendChild(b);
    }
  }

  handEl.addEventListener('click', (e) => {
    const b = e.target.closest('.kq-card'); if (!b || !st.active || st.busy) return;
    const s = +b.dataset.s;
    if (!targetsOf(s).length) { say('이 카드로는 갈 수 있는 칸이 없어요.'); ctx.sfx.bad(); return; }
    st.sel = st.sel === s ? -1 : s; ctx.sfx.tap();
    say(st.sel >= 0 ? '반짝이는 칸을 눌러 이동하세요!' : '행동을 골라 주세요.');
    render();
  });
  layer.addEventListener('click', (e) => { const b = e.target.closest('.kq-t'); if (b) play(st.sel, +b.dataset.c); });

  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const anim = (el, cls, ms) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); return wait(ms).then(() => el.classList.remove(cls)); };

  async function play(slot, t) {
    if (!st.active || st.busy || slot < 0) return;
    const mv = targetsOf(slot).find((o) => o.t === t); if (!mv) return;
    st.busy = true; st.sel = -1; st.moves++;
    st.hand[slot] = -1; st.hand[slot] = draw();
    render(); say('');
    // 이동
    if (X(t) !== X(st.pos)) kEl.classList.toggle('left', X(t) < X(st.pos)); // 가는 쪽을 바라봄
    at(kEl, t); ctx.sfx.step(st.moves);
    await wait(300); if (gone) return;
    st.pos = t;
    const hurtTile = T[t] === 'spike' || T[t] === 'trap';
    if (!hurtTile && st.hp < MAX_HP) { st.hp = Math.min(MAX_HP, st.hp + HEAL); float(t, '+' + HEAL, 'heal'); } // 가시·함정 칸에서는 회복 없음
    if (T[t] === 'potion') { // 회복 물약: 한 번 먹으면 사라짐
      T[t] = ''; st.hp = Math.min(MAX_HP, st.hp + POTION); ctx.sfx.good(); float(t, '+' + POTION, 'heal big');
      const [px, py] = cellXY(t); burst(stage, px, py, '#ff8a80', 14);
      say(`🧪 회복 물약! ❤️ +${POTION}`); paintGrid();
    }
    render();
    // 가시·함정
    if (T[t] === 'spike' || T[t] === 'trap') {
      st.hp -= PAIN; ctx.sfx.bad(); float(t, "-" + PAIN, "hurt"); say(T[t] === 'spike' ? '아야! 가시를 밟았어요. ❤️ -10' : '앗! 구덩이 함정에 빠졌어요. ❤️ -10');
      kEl.style.setProperty('--ax', 0); kEl.style.setProperty('--ay', 0); render(); await anim(kEl, 'hit', 450); if (gone) return;
      if (st.hp <= 0) { await faint(); return end(); }
    }
    // 몬스터와 싸우기 (옆 칸 8방향)
    for (let i = 0; i < map.mons.length; i++) {
      if (!st.alive[i] || cheb(map.mons[i].c, st.pos) !== 1) continue;
      if (!(await fight(i))) return;
    }
    // 성 도착
    if (isGoal(st.pos)) {
      if (st.kills >= NEED) { st.won = true; st.active = false; say('🏰 성에 도착했어요!'); render(); ctx.finish({ score: st.kills, cleared: true }); return; }
      say(`🔒 몬스터를 ${NEED}마리 잡아야 성에 들어갈 수 있어요! (지금 ${st.kills}마리)`);
    }
    end();
  }
  // 전투: 전투 시작 → 기사 공격 / 몬스터 반격을 주고받음 → 마무리 일격 (질 때는 기사가 쓰러짐)
  async function fight(i) {
    const m = map.mons[i], mEl = monEls[i], name = MONSTERS[m.kind].name, ax = X(m.c) - X(st.pos), ay = Y(m.c) - Y(st.pos);
    kEl.style.setProperty('--ax', ax); kEl.style.setProperty('--ay', ay); mEl.style.setProperty('--ax', -ax); mEl.style.setProperty('--ay', -ay);
    if (ax) { kEl.classList.toggle('left', ax < 0); mEl.classList.toggle('left', ax > 0); } // 서로 마주 봄
    const win = st.hp > HIT, bar = mEl.querySelector('.kq-mhp i');
    let mhp = 100; bar.style.width = '100%';
    board.classList.add('fighting'); mEl.classList.add('fight'); kEl.classList.add('fight');
    say(`⚔️ ${josa(name, '과', '와')} 전투!`); banner('⚔️ 전투!', 'start'); ctx.sfx.go(); shake(1);
    await wait(650); if (gone) return false;
    const kHit = async (dmg, k) => {
      anim(kEl, 'swing', 520); await wait(280); if (gone) return;
      slash(m.c, k); impact(m.c); anim(mEl, 'hit', 420); shake(1); ctx.sfx.bang();
      const [bx, by] = cellXY(m.c); burst(stage, bx, by, '#fff3a0', 10);
      mhp = Math.max(0, mhp - dmg); bar.style.width = mhp + '%';
      await wait(330);
    };
    const mHit = async () => {
      anim(mEl, 'swing', 520); await wait(280); if (gone) return;
      claw(st.pos); anim(kEl, 'hit', 420); shake(2); flash('red'); ctx.sfx.bad(); ctx.sfx.bang();
      st.hp = Math.max(0, st.hp - HIT / 2); float(st.pos, '-' + HIT / 2, 'hurt'); render();
      await wait(380);
    };
    await kHit(35, 0); if (gone) return false;
    await mHit(); if (gone) return false;
    await kHit(35, 1); if (gone) return false;
    await mHit(); if (gone) return false;
    if (!win) {
      board.classList.remove('fighting'); mEl.classList.remove('fight'); kEl.classList.remove('fight');
      banner('💫 패배…', 'lose'); say(`체력이 모자라서 ${name}에게 졌어요…`);
      await faint(); end(); return false;
    }
    // 마무리 일격
    say('💥 마무리 일격!');
    anim(kEl, 'fin', 560); await wait(330); if (gone) return false;
    slash(m.c, 2); impact(m.c, true); flash('white'); shake(3); ctx.sfx.boom(); ctx.sfx.bang();
    bar.style.width = '0%'; st.alive[i] = false; st.kills++; mEl.classList.add('dead');
    const [bx, by] = cellXY(m.c); burst(stage, bx, by, '#ffd54f', 22); burst(stage, bx, by, '#ff7043', 12);
    banner(st.kills === NEED ? '🏰 성문 열림!' : '💥 격파!', 'win');
    say(`🎉 ${josa(name, '을', '를')} 물리쳤어요!` + (st.kills === NEED ? ' 🏰 성문이 열렸어요!' : ''));
    if (st.kills === NEED) setTimeout(() => ctx.sfx.good(), 250);
    render(); await wait(750); if (gone) return false;
    board.classList.remove('fighting'); mEl.classList.remove('fight'); kEl.classList.remove('fight');
    return true;
  }
  function banner(text, cls) {
    const d = document.createElement('div'); d.className = 'kq-banner ' + cls; d.textContent = text; board.appendChild(d);
    setTimeout(() => d.remove(), 900);
  }
  const shake = (lv) => { board.classList.remove('shake1', 'shake2', 'shake3'); void board.offsetWidth; board.classList.add('shake' + lv); };
  function flash(color) { const d = document.createElement('div'); d.className = 'kq-flash ' + color; board.appendChild(d); setTimeout(() => d.remove(), 350); }
  function impact(c, big) {
    const d = document.createElement('div'); d.className = 'kq-fx kq-impact' + (big ? ' big' : ''); at(d, c);
    d.innerHTML = SV('<path d="M50 4 L59 36 L92 22 L68 48 L96 62 L62 64 L70 96 L50 70 L30 96 L38 64 L4 62 L32 48 L8 22 L41 36Z" fill="#fff59d" stroke="#ff9800" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="52" r="12" fill="#fff"/>');
    layer.appendChild(d); setTimeout(() => d.remove(), 420);
  }
  function claw(c) {
    const d = document.createElement('div'); d.className = 'kq-fx kq-claw'; at(d, c);
    d.innerHTML = SV([20, 42, 64].map((x) => `<path d="M${x} 14 Q${x + 18} 50 ${x + 6} 88" stroke="#d50000" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M${x} 14 Q${x + 18} 50 ${x + 6} 88" stroke="#ffcdd2" stroke-width="2.5" fill="none" stroke-linecap="round"/>`).join(''));
    layer.appendChild(d); setTimeout(() => d.remove(), 420);
  }
  function end() {
    if (gone) return;
    if (st.hand.every((_, s) => !targetsOf(s).length)) { // 쓸 수 있는 카드가 없으면 새로 받기
      st.hand = []; for (let i = 0; i < HAND; i++) st.hand.push(draw());
      say('쓸 수 있는 카드가 없어서 새 카드 2장을 받았어요.');
    }
    st.busy = false; render();
  }
  async function faint() {
    ctx.sfx.fall(); kEl.classList.add('faint'); await wait(900); if (gone) return;
    say('💫 쓰러졌어요! 출발 칸에서 체력 100으로 다시 시작해요.');
    kEl.classList.add('warp'); st.pos = START; st.hp = MAX_HP; at(kEl, START); kEl.classList.remove('faint');
    await wait(60); kEl.classList.remove('warp'); render(); await wait(500);
  }
  // 칼날 궤적: 0 = ↗, 1 = ↘, 2 = X자 마무리
  function slash(c, k) {
    const arc = (d) => `<path d="${d}" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round" opacity=".95"/><path d="${d}" stroke="#ffe082" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    const A = 'M10 86 Q34 40 90 14', B = 'M10 14 Q66 40 90 86';
    const d = document.createElement('div'); d.className = 'kq-fx kq-slash' + (k === 2 ? ' big' : ''); at(d, c);
    d.innerHTML = SV(k === 0 ? arc(A) : k === 1 ? arc(B) : arc(A) + arc(B));
    layer.appendChild(d); setTimeout(() => d.remove(), 450);
  }

  // 크기 맞추기: 가로 화면은 판 옆에 카드, 세로 화면은 판 아래 카드
  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight, land = W > H * 1.1;
    root.classList.toggle('land', land);
    let cs;
    if (land) { const side = Math.round(Math.min(320, Math.max(220, W * 0.3))); root.style.setProperty('--side', side + 'px'); cs = Math.min((H - 24) / N, (W - side - 48) / N); }
    else cs = Math.min((W - 20) / N, (H - 24 - Math.min(250, Math.max(200, H * 0.34))) / N);
    root.style.setProperty('--cs', Math.max(16, Math.floor(cs)) + 'px'); root.style.setProperty('--n', N);
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();
  paintGrid(); say('행동을 골라 주세요.'); render();

  window.__kq = { map, st, CARDS, targetsOf, play, dest, N, GOAL };
  return {
    start() { st.active = true; stage.classList.remove('kq-hidden'); },
    snapshot: () => ({ score: Math.min(st.kills, NEED), cleared: false }),
    stop() { st.active = false; st.sel = -1; render(); },
    destroy() { gone = true; ro.disconnect(); },
  };
}
