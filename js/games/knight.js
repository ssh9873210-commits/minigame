// 기사의 여정: 이동 카드 3장 중 1장을 골라 기사를 움직여, 몬스터 3마리를 잡고 오른쪽 아래 성(4칸)에 도착하기
import { rng, randInt, shuffle } from '../rng.js';
import { burst } from '../fx.js';

export const N = 10;
const NEED = 3, MAX_HP = 100, HEAL = 5, HIT = 40, PAIN = 10, START = 0;
export const GOAL = [88, 89, 98, 99]; // (9,9) (10,9) (9,10) (10,10)
const isGoal = (c) => GOAL.includes(c);
const X = (c) => c % N, Y = (c) => Math.floor(c / N);
const cheb = (a, b) => Math.max(Math.abs(X(a) - X(b)), Math.abs(Y(a) - Y(b)));

// ---------- 이동 카드 ----------
const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const walk = (dirs, ks) => dirs.flatMap(([dx, dy]) => ks.map((k) => ({ dx: dx * k, dy: dy * k })));
export const CARDS = [
  { id: 'step', name: '한 걸음', sub: '상하좌우 1칸', w: 4, moves: walk(ORTHO, [1]) },
  { id: 'diag', name: '비스듬히', sub: '대각선 1칸', w: 3, moves: walk(DIAG, [1]) },
  { id: 'any', name: '아무 방향', sub: '주변 8칸 중 1칸', w: 2, moves: walk([...ORTHO, ...DIAG], [1]) },
  { id: 'dash', name: '두 걸음', sub: '상하좌우 2칸', w: 3, moves: walk(ORTHO, [2]) },
  { id: 'diag2', name: '비스듬히 두 걸음', sub: '대각선 2칸', w: 2, moves: walk(DIAG, [2]) },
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
  // 강: 위에서 아래로 굽이쳐 흐름 (상하좌우로 이어진 칸들)
  let x = 3 + randInt(r, 4); const rows = [];
  for (let y = 0; y < N; y++) {
    const row = [x]; T[y * N + x] = 'river';
    if (y > 0 && y < N - 2 && r() < 0.4) {
      const nx = Math.max(2, Math.min(7, x + (r() < 0.5 ? -1 : 1) * (1 + randInt(r, 2))));
      while (x !== nx) { x += Math.sign(nx - x); T[y * N + x] = 'river'; row.push(x); }
    }
    rows.push(row);
  }
  // 다리 2개: 강이 곧게 흐르는 곳
  const cand = [];
  for (let y = 1; y < N - 1; y++) if (rows[y].length === 1 && rows[y - 1].includes(rows[y][0]) && rows[y + 1][0] === rows[y][0]) cand.push(y);
  const up = cand.filter((y) => y <= 4), dn = cand.filter((y) => y >= 5);
  if (!up.length || !dn.length) return null;
  const bridges = [up[randInt(r, up.length)], dn[randInt(r, dn.length)]].map((y) => y * N + rows[y][0]);
  bridges.forEach((c) => (T[c] = 'bridge'));
  // 절반은 강이 왼쪽→오른쪽으로 흐르도록 뒤집기
  let flip = r() < 0.5;
  if (flip) { const U = T.slice(); for (let c = 0; c < N * N; c++) T[X(c) * N + Y(c)] = U[c]; for (let i = 0; i < 2; i++) bridges[i] = X(bridges[i]) * N + Y(bridges[i]); }

  // 비워 둘 칸: 출발 주변, 성, 다리 양옆
  const keep = new Set([START, 1, N, N + 1, ...GOAL, 87, 78, 79, 97]);
  for (const b of bridges) for (const [dx, dy] of ORTHO) { const xx = X(b) + dx, yy = Y(b) + dy; if (xx >= 0 && yy >= 0 && xx < N && yy < N) keep.add(yy * N + xx); }
  const free = () => [...Array(N * N).keys()].filter((c) => T[c] === '' && !keep.has(c));
  const put = (kind, n) => { const f = shuffle(r, free()); for (let i = 0; i < n && i < f.length; i++) T[f[i]] = kind; };
  put('rock', 6 + randInt(r, 2));
  put('spike', 4 + randInt(r, 2));
  put('trap', 4 + randInt(r, 2));

  // 몬스터 5마리: 출발·성·서로에게서 떨어진 곳
  const mons = [];
  for (const c of shuffle(r, free())) {
    if (mons.length >= 5) break;
    if (cheb(c, START) < 3 || GOAL.some((g) => cheb(c, g) < 3) || mons.some((m) => cheb(c, m) < 3)) continue;
    mons.push(c);
  }
  if (mons.length < 5) return null;

  // 강 양쪽에 몬스터가 있어야 하고, 갈 수 있는 칸은 모두 이어져 있어야 함
  const blocked = (c) => T[c] === 'river' || T[c] === 'rock' || mons.includes(c);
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
  return { T, bridges, flip, mons: mons.map((c, i) => ({ c, kind: kinds[i] })) };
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
  <path d="M64 58 Q73 60 75 68" stroke="#3c4856" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M64 58 Q73 60 75 68" stroke="#cfd8e2" stroke-width="5.5" stroke-linecap="round" fill="none"/>
  <path d="M76.5 62 V15 L79 8 L81.5 15 V62Z" fill="url(#kqBd)" stroke="#3c4856" stroke-width="2" stroke-linejoin="round"/><path d="M79 15 V59" stroke="#97a5b3" stroke-width="1.4"/>
  <rect x="70" y="61" width="18" height="4.5" rx="2" fill="#f2b632" stroke="#7a5212" stroke-width="1.8"/><rect x="77" y="65.5" width="4" height="9" rx="1.5" fill="#6d4321"/><circle cx="79" cy="76.5" r="3" fill="#f2b632" stroke="#7a5212" stroke-width="1.5"/>
  <circle cx="75.5" cy="68" r="4.8" fill="url(#kqSt)" stroke="#3c4856" stroke-width="2"/>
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
    <path d="M70 66 L84 20" stroke="#3b2412" stroke-width="7" stroke-linecap="round"/><path d="M70 66 L84 20" stroke="#7a4b23" stroke-width="4" stroke-linecap="round"/>
    <path d="M79 31 Q75 14 86 8 Q97 12 93 30 Q88 37 79 31Z" fill="#9a6331" stroke="#3b2412" stroke-width="2.5"/>
    <path d="M83 14 l-4 -4 M93 15 l4 -3 M91 28 l4 3 M80 24 l-5 1 M88 9 l0 -5" stroke="#d7dde2" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M37 76 L36 88 Q29 89 29 93 H43 L44 76Z M56 76 L57 88 Q64 89 64 93 H50 L49 76Z" fill="#6fa832" stroke="#2f4d10" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M34 67 H66 L64 81 H54 L50 75 L46 81 H36Z" fill="#6b4a2b" stroke="#3b2412" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M33 70 Q30 50 50 48 Q70 50 67 70Z" fill="#7fbf3a" stroke="#2f4d10" stroke-width="2.5"/>
    <path d="M36 52 Q42 49 46 50 L46 69 H35 Q33 60 36 52Z M64 52 Q58 49 54 50 L54 69 H65 Q67 60 64 52Z" fill="#9c6b3a" stroke="#4a2e14" stroke-width="2"/>
    <path d="M39 56 h4 M39 61 h4 M39 66 h4 M57 56 h4 M57 61 h4 M57 66 h4" stroke="#e8c79a" stroke-width="1.5"/>
    <rect x="34" y="66" width="32" height="5" rx="2" fill="#3b2412"/><circle cx="50" cy="68.5" r="3.6" fill="#eceff1" stroke="#555" stroke-width="1.3"/><circle cx="49" cy="68" r="1" fill="#555"/><circle cx="51.3" cy="68" r="1" fill="#555"/>
    <path d="M35 54 Q24 60 26 72" stroke="#2f4d10" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M35 54 Q24 60 26 72" stroke="#7fbf3a" stroke-width="5.5" fill="none" stroke-linecap="round"/>
    <path d="M65 54 Q74 56 71 65" stroke="#2f4d10" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M65 54 Q74 56 71 65" stroke="#7fbf3a" stroke-width="5.5" fill="none" stroke-linecap="round"/>
    <circle cx="26" cy="73" r="4.5" fill="#7fbf3a" stroke="#2f4d10" stroke-width="2"/><circle cx="71" cy="65" r="4.5" fill="#7fbf3a" stroke="#2f4d10" stroke-width="2"/>
    <path d="M31 30 L4 19 L26 43Z M69 30 L96 19 L74 43Z" fill="#7fbf3a" stroke="#2f4d10" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M27 33 L12 25 L27 39Z M73 33 L88 25 L73 39Z" fill="#e58a8a"/>
    <path d="M28 34 Q28 13 50 13 Q72 13 72 34 Q72 50 50 52 Q28 50 28 34Z" fill="#8bc94a" stroke="#2f4d10" stroke-width="2.5"/>
    <path d="M35 19 Q42 15 48 16" stroke="#b5e27f" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M33 26 L46 31 M67 26 L54 31" stroke="#2f4d10" stroke-width="3.6" stroke-linecap="round"/>
    <ellipse cx="41" cy="34" rx="5.2" ry="4" fill="#ffeb3b" stroke="#2f4d10" stroke-width="1.5"/><ellipse cx="59" cy="34" rx="5.2" ry="4" fill="#ffeb3b" stroke="#2f4d10" stroke-width="1.5"/>
    <path d="M41 31 V37 M59 31 V37" stroke="#111" stroke-width="2.2"/>
    <path d="M50 34 Q56 42 48 43.5 Q44.5 41 50 34Z" fill="#6fa832" stroke="#2f4d10" stroke-width="1.5"/>
    <path d="M38 45 Q50 52 62 45 Q50 48 38 45Z" fill="#3b1a10" stroke="#2f4d10" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M41 46 L42 39.5 L45 47Z M59 46 L58 39.5 L55 47Z" fill="#fffde7" stroke="#2f4d10" stroke-width="1.2"/>
    <circle cx="34" cy="23" r="1.5" fill="#5f9428"/><circle cx="65" cy="41" r="1.4" fill="#5f9428"/><circle cx="62" cy="19" r="1.1" fill="#5f9428"/>`) },
  { name: '해골 전사', svg: SV(`${SH}
    <path d="M75 64 L89 15 L92.5 17 L79 66Z" fill="#c2bcae" stroke="#4b463a" stroke-width="2" stroke-linejoin="round"/><circle cx="86" cy="30" r="1.6" fill="#a0522d"/><circle cx="83" cy="42" r="1.2" fill="#a0522d"/>
    <path d="M71 62 L84 67" stroke="#3b2412" stroke-width="5" stroke-linecap="round"/><path d="M71 62 L84 67" stroke="#8d5a2b" stroke-width="3" stroke-linecap="round"/>
    <g stroke-linecap="round" fill="none"><path d="M44 74 V89 M56 74 V89 M37 91 H46 M54 91 H63" stroke="#4b463a" stroke-width="7"/><path d="M44 74 V89 M56 74 V89 M37 91 H46 M54 91 H63" stroke="#f1ebda" stroke-width="4"/>
    <path d="M50 49 V72" stroke="#4b463a" stroke-width="6.5"/><path d="M50 49 V72" stroke="#f1ebda" stroke-width="3.5"/>
    <path d="M38 54 Q50 49 62 54 M37 59.5 Q50 54.5 63 59.5 M39 65 Q50 60 61 65" stroke="#4b463a" stroke-width="5.5"/><path d="M38 54 Q50 49 62 54 M37 59.5 Q50 54.5 63 59.5 M39 65 Q50 60 61 65" stroke="#f1ebda" stroke-width="3"/>
    <path d="M38 52 Q30 58 28 66 M62 52 Q71 55 75 63" stroke="#4b463a" stroke-width="6.5"/><path d="M38 52 Q30 58 28 66 M62 52 Q71 55 75 63" stroke="#f1ebda" stroke-width="3.5"/></g>
    <path d="M40 69 Q50 76 60 69 L58 76 Q50 80 42 76Z" fill="#f1ebda" stroke="#4b463a" stroke-width="2"/>
    <path d="M38 45 L36 56 Q50 60 64 56 L62 45Z" fill="#5d4037" stroke="#2e1d16" stroke-width="2" opacity=".85"/>
    <path d="M33 30 Q33 11 50 11 Q67 11 67 30 Q67 40 61.5 43 V50 H38.5 V43 Q33 40 33 30Z" fill="#f6f1e2" stroke="#4b463a" stroke-width="2.5"/>
    <path d="M33 21 Q22 14 22 2 Q30 10 39 14Z M67 21 Q78 14 78 2 Q70 10 61 14Z" fill="#efe3c2" stroke="#4b463a" stroke-width="2" stroke-linejoin="round"/>
    <path d="M31.5 25 Q32 7 50 7 Q68 7 68.5 25 Q50 19 31.5 25Z" fill="#8f8f8f" stroke="#363636" stroke-width="2.5"/><path d="M50 7.5 V21" stroke="#5c5c5c" stroke-width="2"/><circle cx="38" cy="19" r="1.3" fill="#363636"/><circle cx="62" cy="19" r="1.3" fill="#363636"/>
    <ellipse cx="42" cy="31" rx="5.8" ry="6.3" fill="#1b1714"/><ellipse cx="58" cy="31" rx="5.8" ry="6.3" fill="#1b1714"/>
    <circle cx="42" cy="32" r="4.2" fill="#ff1744" opacity=".35"/><circle cx="58" cy="32" r="4.2" fill="#ff1744" opacity=".35"/><circle cx="42" cy="32" r="2.1" fill="#ff5252"/><circle cx="58" cy="32" r="2.1" fill="#ff5252"/>
    <path d="M50 37 L46.8 42.5 H53.2Z" fill="#1b1714"/>
    <rect x="40" y="44" width="20" height="6" fill="#f6f1e2" stroke="#4b463a" stroke-width="1.5"/><path d="M44 44 V50 M48 44 V50 M52 44 V50 M56 44 V50" stroke="#4b463a" stroke-width="1.2"/>
    <path d="M63 25 L60 30 L63 34" stroke="#4b463a" stroke-width="1.3" fill="none"/>
    <circle cx="24" cy="68" r="14" fill="#8d5a2b" stroke="#3b2412" stroke-width="2.5"/><circle cx="24" cy="68" r="10" fill="none" stroke="#5d3a1a" stroke-width="1.5"/>
    <path d="M24 54 V82 M10 68 H38" stroke="#5d3a1a" stroke-width="1.2"/><circle cx="24" cy="68" r="4.2" fill="#a7a7a7" stroke="#424242" stroke-width="1.5"/>
    <path d="M15 58 L21 64 L18 70" stroke="#2b1a0c" stroke-width="1.6" fill="none"/>`) },
];
const ROCK = SV('<path d="M10 82 L18 48 L38 28 L64 30 L85 50 L91 82Z" fill="#8d96a0" stroke="#3e464f" stroke-width="5" stroke-linejoin="round"/><path d="M28 50 L40 37 L56 39" stroke="#c8cfd6" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M52 58 L64 72 M40 66 L46 76" stroke="#5f6770" stroke-width="4" stroke-linecap="round"/>');
const SPIKE = SV('<rect x="5" y="5" width="90" height="90" rx="8" fill="#59636e" stroke="#262c32" stroke-width="4"/><rect x="12" y="12" width="76" height="76" rx="4" fill="#3d464f"/>' +
  '<path d="M24 17 L31 24 L24 24 Z" fill="#9aa5b0"/><path d="M31 24 L24 31 L24 24 Z" fill="#5f6a75"/><path d="M24 31 L17 24 L24 24 Z" fill="#7b8692"/><path d="M17 24 L24 17 L24 24 Z" fill="#e8edf1"/><path d="M42 17 L49 24 L42 24 Z" fill="#9aa5b0"/><path d="M49 24 L42 31 L42 24 Z" fill="#5f6a75"/><path d="M42 31 L35 24 L42 24 Z" fill="#7b8692"/><path d="M35 24 L42 17 L42 24 Z" fill="#e8edf1"/><path d="M60 17 L67 24 L60 24 Z" fill="#9aa5b0"/><path d="M67 24 L60 31 L60 24 Z" fill="#5f6a75"/><path d="M60 31 L53 24 L60 24 Z" fill="#7b8692"/><path d="M53 24 L60 17 L60 24 Z" fill="#e8edf1"/><path d="M78 17 L85 24 L78 24 Z" fill="#9aa5b0"/><path d="M85 24 L78 31 L78 24 Z" fill="#5f6a75"/><path d="M78 31 L71 24 L78 24 Z" fill="#7b8692"/><path d="M71 24 L78 17 L78 24 Z" fill="#e8edf1"/><path d="M24 35 L31 42 L24 42 Z" fill="#9aa5b0"/><path d="M31 42 L24 49 L24 42 Z" fill="#5f6a75"/><path d="M24 49 L17 42 L24 42 Z" fill="#7b8692"/><path d="M17 42 L24 35 L24 42 Z" fill="#e8edf1"/><path d="M42 35 L49 42 L42 42 Z" fill="#9aa5b0"/><path d="M49 42 L42 49 L42 42 Z" fill="#5f6a75"/><path d="M42 49 L35 42 L42 42 Z" fill="#7b8692"/><path d="M35 42 L42 35 L42 42 Z" fill="#e8edf1"/><path d="M60 35 L67 42 L60 42 Z" fill="#9aa5b0"/><path d="M67 42 L60 49 L60 42 Z" fill="#5f6a75"/><path d="M60 49 L53 42 L60 42 Z" fill="#7b8692"/><path d="M53 42 L60 35 L60 42 Z" fill="#e8edf1"/><path d="M78 35 L85 42 L78 42 Z" fill="#9aa5b0"/><path d="M85 42 L78 49 L78 42 Z" fill="#5f6a75"/><path d="M78 49 L71 42 L78 42 Z" fill="#7b8692"/><path d="M71 42 L78 35 L78 42 Z" fill="#e8edf1"/><path d="M24 53 L31 60 L24 60 Z" fill="#9aa5b0"/><path d="M31 60 L24 67 L24 60 Z" fill="#5f6a75"/><path d="M24 67 L17 60 L24 60 Z" fill="#7b8692"/><path d="M17 60 L24 53 L24 60 Z" fill="#e8edf1"/><path d="M42 53 L49 60 L42 60 Z" fill="#9aa5b0"/><path d="M49 60 L42 67 L42 60 Z" fill="#5f6a75"/><path d="M42 67 L35 60 L42 60 Z" fill="#7b8692"/><path d="M35 60 L42 53 L42 60 Z" fill="#e8edf1"/><path d="M60 53 L67 60 L60 60 Z" fill="#9aa5b0"/><path d="M67 60 L60 67 L60 60 Z" fill="#5f6a75"/><path d="M60 67 L53 60 L60 60 Z" fill="#7b8692"/><path d="M53 60 L60 53 L60 60 Z" fill="#e8edf1"/><path d="M78 53 L85 60 L78 60 Z" fill="#9aa5b0"/><path d="M85 60 L78 67 L78 60 Z" fill="#5f6a75"/><path d="M78 67 L71 60 L78 60 Z" fill="#7b8692"/><path d="M71 60 L78 53 L78 60 Z" fill="#e8edf1"/><path d="M24 71 L31 78 L24 78 Z" fill="#9aa5b0"/><path d="M31 78 L24 85 L24 78 Z" fill="#5f6a75"/><path d="M24 85 L17 78 L24 78 Z" fill="#7b8692"/><path d="M17 78 L24 71 L24 78 Z" fill="#e8edf1"/><path d="M42 71 L49 78 L42 78 Z" fill="#9aa5b0"/><path d="M49 78 L42 85 L42 78 Z" fill="#5f6a75"/><path d="M42 85 L35 78 L42 78 Z" fill="#7b8692"/><path d="M35 78 L42 71 L42 78 Z" fill="#e8edf1"/><path d="M60 71 L67 78 L60 78 Z" fill="#9aa5b0"/><path d="M67 78 L60 85 L60 78 Z" fill="#5f6a75"/><path d="M60 85 L53 78 L60 78 Z" fill="#7b8692"/><path d="M53 78 L60 71 L60 78 Z" fill="#e8edf1"/><path d="M78 71 L85 78 L78 78 Z" fill="#9aa5b0"/><path d="M85 78 L78 85 L78 78 Z" fill="#5f6a75"/><path d="M78 85 L71 78 L78 78 Z" fill="#7b8692"/><path d="M71 78 L78 71 L78 78 Z" fill="#e8edf1"/>' +
  '<g fill="#c9d1d8" stroke="#262c32" stroke-width="1"><circle cx="9.5" cy="9.5" r="2"/><circle cx="90.5" cy="9.5" r="2"/><circle cx="9.5" cy="90.5" r="2"/><circle cx="90.5" cy="90.5" r="2"/></g>');
const TRAP = SV('<ellipse cx="50" cy="62" rx="38" ry="22" fill="#5a4632" opacity=".45"/><ellipse cx="50" cy="62" rx="35" ry="19" fill="none" stroke="#4d5359" stroke-width="7"/><path d="M17 58 L23 44 L29 56 L36 41 L43 55 L50 39 L57 55 L64 41 L71 56 L77 44 L83 58" fill="none" stroke="#b9c1c8" stroke-width="4.5" stroke-linejoin="round"/><path d="M19 66 L25 78 L31 68 L38 81 L44 69 L50 82 L56 69 L62 81 L69 68 L75 78 L81 66" fill="none" stroke="#b9c1c8" stroke-width="4.5" stroke-linejoin="round"/><ellipse cx="50" cy="62" rx="9" ry="6" fill="#e0a43a" stroke="#7a5212" stroke-width="2.5"/>');
const BRIDGE = SV('<rect x="-2" y="20" width="104" height="60" fill="#b07436"/>' + [0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${i * 15 + 4} 20 V80" stroke="#7a4b1e" stroke-width="3"/>`).join('') +
  '<rect x="-2" y="14" width="104" height="8" rx="3" fill="#6b3f17"/><rect x="-2" y="78" width="104" height="8" rx="3" fill="#6b3f17"/>');
const CASTLE = SV(`<rect x="34" y="78" width="132" height="104" fill="#d8c8aa" stroke="#6b5a44" stroke-width="5"/>
  ${[0, 1, 2, 3, 4].map((i) => `<rect x="${40 + i * 26}" y="66" width="16" height="16" fill="#d8c8aa" stroke="#6b5a44" stroke-width="4"/>`).join('')}
  <rect x="10" y="56" width="42" height="126" fill="#cdbb99" stroke="#6b5a44" stroke-width="5"/><rect x="148" y="56" width="42" height="126" fill="#cdbb99" stroke="#6b5a44" stroke-width="5"/>
  <path d="M4 58 L31 16 L58 58Z M142 58 L169 16 L196 58Z" fill="#e53935" stroke="#7a1414" stroke-width="5" stroke-linejoin="round"/>
  <rect x="24" y="84" width="14" height="22" rx="7" fill="#4a3a2a"/><rect x="162" y="84" width="14" height="22" rx="7" fill="#4a3a2a"/>
  <path d="M100 66 V18" stroke="#5a4632" stroke-width="5"/><path d="M102 20 L136 30 L102 42Z" fill="#ffd54f" stroke="#8a5a00" stroke-width="3"/>
  <path class="kq-gate" d="M74 182 V134 Q74 108 100 108 Q126 108 126 134 V182Z" fill="#6b4220" stroke="#3b2412" stroke-width="5"/>
  <g class="kq-lock"><rect x="86" y="140" width="28" height="24" rx="5" fill="#ffd54f" stroke="#8a5a00" stroke-width="4"/><path d="M92 140 V132 Q92 122 100 122 Q108 122 108 132 V140" fill="none" stroke="#8a5a00" stroke-width="5"/></g>`, 200);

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
  for (let i = 0; i < 3; i++) st.hand.push(draw());

  // 한 번의 이동이 가능한지: 도착 칸 반환 (불가능하면 -1)
  const inB = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const river = (x, y) => inB(x, y) && T[y * N + x] === 'river';
  const open = (c) => T[c] !== 'river' && T[c] !== 'rock' && !live(c);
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
      if (t === 'bridge') cls.push(map.flip ? 'vb' : 'hb');
      const art = t === 'rock' ? ROCK : t === 'spike' ? SPIKE : t === 'trap' ? TRAP : t === 'bridge' ? BRIDGE : '';
      return `<div class="${cls.join(' ')}">${art}</div>`;
    }).join('');
  }
  const unit = (cls, svg, c) => { const d = document.createElement('div'); d.className = 'kq-u ' + cls; d.innerHTML = `<div class="in">${svg}</div>`; at(d, c); layer.appendChild(d); return d; };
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
    say(st.sel >= 0 ? '반짝이는 칸을 눌러 이동하세요!' : '카드를 골라 주세요.');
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
    at(kEl, t); ctx.sfx.step(st.moves);
    await wait(300); if (gone) return;
    st.pos = t;
    if (st.hp < MAX_HP) { st.hp = Math.min(MAX_HP, st.hp + HEAL); float(t, '+' + HEAL, 'heal'); }
    render();
    // 가시·함정
    if (T[t] === 'spike' || T[t] === 'trap') {
      st.hp -= PAIN; ctx.sfx.bad(); float(t, "-" + PAIN, "hurt"); say(T[t] === 'spike' ? '아야! 가시를 밟았어요. ❤️ -10' : '앗! 함정에 걸렸어요. ❤️ -10');
      render(); await anim(kEl, 'hit', 450); if (gone) return;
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
    const win = st.hp > HIT, bar = mEl.querySelector('.kq-mhp i');
    let mhp = 100; bar.style.width = '100%';
    board.classList.add('fighting'); mEl.classList.add('fight'); kEl.classList.add('fight');
    say(`⚔️ ${josa(name, '과', '와')} 전투!`); banner('⚔️ 전투!', 'start'); ctx.sfx.go(); shake(1);
    await wait(650); if (gone) return false;
    const kHit = async (dmg, k) => {
      anim(kEl, 'atk', 380); await wait(150); if (gone) return;
      slash(m.c, k); impact(m.c); anim(mEl, 'hit', 380); shake(1); ctx.sfx.bang();
      const [bx, by] = cellXY(m.c); burst(stage, bx, by, '#fff3a0', 10);
      mhp = Math.max(0, mhp - dmg); bar.style.width = mhp + '%';
      await wait(330);
    };
    const mHit = async () => {
      anim(mEl, 'atk', 380); await wait(150); if (gone) return;
      claw(st.pos); anim(kEl, 'hit', 380); shake(2); flash('red'); ctx.sfx.bad(); ctx.sfx.bang();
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
    anim(kEl, 'fin', 520); await wait(260); if (gone) return false;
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
      st.hand = []; for (let i = 0; i < 3; i++) st.hand.push(draw());
      say('쓸 수 있는 카드가 없어서 새 카드 3장을 받았어요.');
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
    root.style.setProperty('--cs', Math.max(18, Math.floor(cs)) + 'px');
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();
  paintGrid(); say('카드를 골라 주세요.'); render();

  window.__kq = { map, st, CARDS, targetsOf, play, dest };
  return {
    start() { st.active = true; stage.classList.remove('kq-hidden'); },
    snapshot: () => ({ score: Math.min(st.kills, NEED), cleared: false }),
    stop() { st.active = false; st.sel = -1; render(); },
    destroy() { gone = true; ro.disconnect(); },
  };
}
