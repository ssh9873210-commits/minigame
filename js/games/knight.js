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
const walk = (dirs, ks) => dirs.flatMap(([dx, dy]) => ks.map((k) => ({ dx: dx * k, dy: dy * k, jump: false })));
const hop = (list) => list.map(([dx, dy]) => ({ dx, dy, jump: true }));
export const CARDS = [
  { id: 'step', name: '한 걸음', sub: '상하좌우 1칸', w: 4, moves: walk(ORTHO, [1]) },
  { id: 'diag', name: '비스듬히', sub: '대각선 1칸', w: 3, moves: walk(DIAG, [1]) },
  { id: 'any', name: '아무 방향', sub: '주변 8칸 중 1칸', w: 2, moves: walk([...ORTHO, ...DIAG], [1]) },
  { id: 'dash', name: '두 걸음', sub: '상하좌우 2칸', w: 3, moves: walk(ORTHO, [2]) },
  { id: 'leap', name: '뛰어넘기', sub: '상하좌우 2칸 점프', w: 2, moves: hop(ORTHO.map(([x, y]) => [x * 2, y * 2])) },
  { id: 'horse', name: '말 점프', sub: 'L자로 점프', w: 2, moves: hop([[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) },
  { id: 'diag2', name: '비스듬히 두 걸음', sub: '대각선 2칸', w: 1, moves: walk(DIAG, [2]) },
  { id: 'row', name: '가로 달리기', sub: '좌우 1~3칸', w: 1, moves: walk([[1, 0], [-1, 0]], [1, 2, 3]) },
  { id: 'col', name: '세로 달리기', sub: '위아래 1~3칸', w: 1, moves: walk([[0, 1], [0, -1]], [1, 2, 3]) },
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
  put('rock', 10 + randInt(r, 3));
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
  const kinds = shuffle(r, [0, 1, 2, 3, 4]);
  return { T, bridges, flip, mons: mons.map((c, i) => ({ c, kind: kinds[i] })) };
}

// ---------- 그림 ----------
const SV = (inner, vb = 100) => `<svg viewBox="0 0 ${vb} ${vb}" aria-hidden="true">${inner}</svg>`;
const KNIGHT = SV(`<ellipse cx="50" cy="93" rx="27" ry="6" fill="rgba(0,0,0,.28)"/>
  <path d="M51 17 Q58 2 74 5 Q64 9 60 20Z" fill="#e53935" stroke="#7a1414" stroke-width="2"/>
  <rect x="75" y="20" width="7" height="48" rx="2" fill="#eef3f8" stroke="#4a5868" stroke-width="2.5"/>
  <rect x="69" y="64" width="19" height="7" rx="3" fill="#e0a43a" stroke="#7a5212" stroke-width="2"/>
  <rect x="75.5" y="71" width="6" height="13" rx="2" fill="#7a4b1e"/>
  <path d="M27 90 Q27 58 50 56 Q73 58 73 90Z" fill="#2f6fd6" stroke="#173a73" stroke-width="3"/>
  <path d="M50 61 V87 M41 71 H59" stroke="#ffd54f" stroke-width="5" stroke-linecap="round"/>
  <path d="M29 46 Q29 15 50 15 Q71 15 71 46 Q71 59 50 59 Q29 59 29 46Z" fill="#d5dee8" stroke="#4a5868" stroke-width="3"/>
  <path d="M50 16 V58" stroke="#aab6c3" stroke-width="3"/>
  <rect x="34" y="35" width="32" height="8" rx="4" fill="#26303b"/>
  <path d="M14 62 H38 V76 Q38 89 26 94 Q14 89 14 76Z" fill="#e53935" stroke="#7a1414" stroke-width="3"/>
  <path d="M26 66 V88 M19 75 H33" stroke="#ffd54f" stroke-width="3.5" stroke-linecap="round"/>`);
const eye = (x, y, r = 7, c = '#fff') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#222" stroke-width="2"/><circle cx="${x + 1}" cy="${y + 1}" r="${r * 0.45}" fill="#111"/>`;
const SH = '<ellipse cx="50" cy="92" rx="30" ry="6" fill="rgba(0,0,0,.28)"/>';
export const MONSTERS = [
  { name: '슬라임', svg: SV(`${SH}<path d="M12 88 Q10 44 50 30 Q90 44 88 88Z" fill="#5fd15f" stroke="#1f7a2a" stroke-width="4"/><path d="M28 52 Q34 40 46 38" stroke="#b8f5b0" stroke-width="6" fill="none" stroke-linecap="round"/>${eye(38, 62)}${eye(62, 62)}<path d="M40 78 Q50 84 60 78" stroke="#1f5a22" stroke-width="4" fill="none" stroke-linecap="round"/>`) },
  { name: '고블린', svg: SV(`${SH}<path d="M14 40 L30 50 L28 60Z M86 40 L70 50 L72 60Z" fill="#7fb236" stroke="#3d5c12" stroke-width="3"/><ellipse cx="50" cy="60" rx="26" ry="28" fill="#8fc23f" stroke="#3d5c12" stroke-width="4"/><path d="M33 47 L45 53 M67 47 L55 53" stroke="#2c3d0e" stroke-width="5" stroke-linecap="round"/>${eye(40, 60, 6, '#ffeb3b')}${eye(60, 60, 6, '#ffeb3b')}<path d="M38 76 H62" stroke="#3d2010" stroke-width="5" stroke-linecap="round"/><path d="M42 76 L45 70 L48 76 M52 76 L55 70 L58 76" fill="#fff" stroke="#3d2010" stroke-width="1.5"/>`) },
  { name: '박쥐', svg: SV(`${SH}<path d="M50 52 Q30 26 6 34 Q16 42 14 54 Q24 50 30 58 Q36 54 50 62Z M50 52 Q70 26 94 34 Q84 42 86 54 Q76 50 70 58 Q64 54 50 62Z" fill="#6a3fa0" stroke="#2e1550" stroke-width="3" stroke-linejoin="round"/><path d="M36 38 L38 26 L45 36Z M64 38 L62 26 L55 36Z" fill="#7d4fb8" stroke="#2e1550" stroke-width="2.5"/><circle cx="50" cy="54" r="20" fill="#7d4fb8" stroke="#2e1550" stroke-width="4"/>${eye(42, 51, 5.5, '#ff5252')}${eye(58, 51, 5.5, '#ff5252')}<path d="M44 64 L46 71 L48 64 M52 64 L54 71 L56 64" fill="#fff" stroke="#2e1550" stroke-width="1.5"/>`) },
  { name: '해골', svg: SV(`${SH}<path d="M24 52 Q24 22 50 22 Q76 22 76 52 Q76 64 66 68 V80 H34 V68 Q24 64 24 52Z" fill="#f4f1e6" stroke="#4b463a" stroke-width="4"/><ellipse cx="39" cy="50" rx="8" ry="9" fill="#2a2622"/><ellipse cx="61" cy="50" rx="8" ry="9" fill="#2a2622"/><circle cx="40" cy="51" r="2.5" fill="#ff5252"/><circle cx="62" cy="51" r="2.5" fill="#ff5252"/><path d="M50 58 L46 66 H54Z" fill="#2a2622"/><path d="M42 72 V80 M50 72 V80 M58 72 V80" stroke="#4b463a" stroke-width="3"/>`) },
  { name: '아기 용', svg: SV(`${SH}<path d="M30 34 L22 14 L40 28Z M70 34 L78 14 L60 28Z" fill="#ffd54f" stroke="#8a5a00" stroke-width="3"/><path d="M22 60 Q20 30 50 28 Q80 30 78 60 Q78 88 50 88 Q22 88 22 60Z" fill="#e8483b" stroke="#7a1a12" stroke-width="4"/><ellipse cx="50" cy="72" rx="17" ry="12" fill="#ff8a65" stroke="#7a1a12" stroke-width="3"/><circle cx="44" cy="70" r="2.5" fill="#7a1a12"/><circle cx="56" cy="70" r="2.5" fill="#7a1a12"/>${eye(38, 52, 6.5, '#ffeb3b')}${eye(62, 52, 6.5, '#ffeb3b')}`) },
];
const ROCK = SV('<path d="M10 82 L18 48 L38 28 L64 30 L85 50 L91 82Z" fill="#8d96a0" stroke="#3e464f" stroke-width="5" stroke-linejoin="round"/><path d="M28 50 L40 37 L56 39" stroke="#c8cfd6" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M52 58 L64 72 M40 66 L46 76" stroke="#5f6770" stroke-width="4" stroke-linecap="round"/>');
const SPIKE = SV('<rect x="8" y="70" width="84" height="16" rx="5" fill="#6d4c2e" stroke="#3b2713" stroke-width="3"/>' +
  [[14, 30], [38, 18], [62, 30]].map(([x, t]) => `<path d="M${x} 72 L${x + 12} ${t} L${x + 24} 72Z" fill="#c3cad1" stroke="#39414a" stroke-width="3.5" stroke-linejoin="round"/><path d="M${x + 12} ${t + 6} L${x + 18} 70 H${x + 12}Z" fill="#8b949d"/>`).join(''));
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
    if (mv.jump) {
      const mids = Math.abs(mv.dx) !== Math.abs(mv.dy) && mv.dx && mv.dy
        ? [[x + (Math.abs(mv.dx) === 2 ? sx : 0), y + (Math.abs(mv.dy) === 2 ? sy : 0)], [x + sx, y + sy]] : [[x + sx, y + sy]];
      if (mids.some(([a, b]) => river(a, b))) return -1; // 점프로도 강은 못 건넘
    } else {
      let cx = x, cy = y; const n = Math.max(Math.abs(mv.dx), Math.abs(mv.dy));
      for (let i = 1; i <= n; i++) {
        if (sx && sy && river(cx + sx, cy) && river(cx, cy + sy)) return -1; // 강 모서리 사이로 빠져나가기 금지
        cx += sx; cy += sy;
        if (i < n && !open(cy * N + cx)) return -1; // 걷는 길에 바위·강·몬스터가 있으면 못 감
      }
    }
    return t;
  }
  const targetsOf = (slot) => { const out = []; for (const mv of CARDS[st.hand[slot]].moves) { const t = dest(st.pos, mv); if (t >= 0 && !out.some((o) => o.t === t)) out.push({ t, jump: mv.jump }); } return out; };

  // ---------- 화면 ----------
  stage.classList.add('g-kq', 'kq-hidden');
  stage.innerHTML = `<div class="kq"><div class="kq-board"><div class="kq-grid"></div><div class="kq-castle">${CASTLE}</div><div class="kq-layer"></div></div>
    <div class="kq-side"><div class="kq-stat"><div class="kq-row"><span>❤️ 체력</span><b class="kq-hpn"></b></div><div class="kq-hp"><i></i></div>
      <div class="kq-row"><span>👹 잡은 몬스터</span><b class="kq-kn"></b></div><div class="kq-leg"><i class="w"></i>걷기 <i class="j"></i>점프</div></div>
      <div class="kq-msg"></div><div class="kq-hand"></div></div></div>`;
  const root = stage.querySelector('.kq'), grid = stage.querySelector('.kq-grid'), layer = stage.querySelector('.kq-layer');
  const handEl = stage.querySelector('.kq-hand'), msgEl = stage.querySelector('.kq-msg'), castle = stage.querySelector('.kq-castle');
  const danger = new Set();
  function paintGrid() {
    danger.clear();
    map.mons.forEach((m, i) => { if (st.alive[i]) for (let c = 0; c < N * N; c++) if (cheb(c, m.c) === 1) danger.add(c); });
    grid.innerHTML = T.map((t, c) => {
      const cls = ['kq-c', (X(c) + Y(c)) % 2 ? 'alt' : '', t, isGoal(c) ? 'goal' : '', c === START ? 'start' : '', danger.has(c) && t !== 'river' ? 'dz' : ''];
      if (t === 'bridge') cls.push(map.flip ? 'vb' : 'hb');
      const art = t === 'rock' ? ROCK : t === 'spike' ? SPIKE : t === 'trap' ? TRAP : t === 'bridge' ? BRIDGE : '';
      return `<div class="${cls.join(' ')}">${art}</div>`;
    }).join('');
  }
  const unit = (cls, svg, c) => { const d = document.createElement('div'); d.className = 'kq-u ' + cls; d.innerHTML = `<div class="in">${svg}</div>`; at(d, c); layer.appendChild(d); return d; };
  const at = (el, c) => { el.style.setProperty('--x', X(c)); el.style.setProperty('--y', Y(c)); };
  const monEls = map.mons.map((m) => unit('kq-mon', MONSTERS[m.kind].svg, m.c));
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
        cells.push(`<span class="${!dx && !dy ? 'me' : mv ? (mv.jump ? 'j' : 'on') : ''}"></span>`);
      }
      return `<button class="kq-card${st.sel === slot ? ' sel' : ''}${can ? '' : ' no'}" data-s="${slot}" tabindex="-1"><div class="mini">${cells.join('')}</div><div class="kq-ct"><b>${card.name}</b><small>${card.sub}</small></div></button>`;
    }).join('');
    // 갈 수 있는 칸 표시
    layer.querySelectorAll('.kq-t').forEach((e) => e.remove());
    if (st.sel >= 0 && !st.busy) for (const { t, jump } of targetsOf(st.sel)) {
      const b = document.createElement('button'); b.className = 'kq-t' + (jump ? ' j' : ''); b.tabIndex = -1; b.dataset.c = t; at(b, t); layer.appendChild(b);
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
    kEl.classList.toggle('jump', mv.jump); at(kEl, t); ctx.sfx.step(st.moves);
    await wait(mv.jump ? 440 : 300); if (gone) return;
    kEl.classList.remove('jump'); st.pos = t;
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
      const m = map.mons[i]; if (!st.alive[i] || cheb(m.c, st.pos) !== 1) continue;
      const mEl = monEls[i], ax = X(m.c) - X(st.pos), ay = Y(m.c) - Y(st.pos);
      kEl.style.setProperty('--ax', ax); kEl.style.setProperty('--ay', ay); mEl.style.setProperty('--ax', -ax); mEl.style.setProperty('--ay', -ay);
      const win = st.hp > HIT;
      say(`⚔️ ${MONSTERS[m.kind].name}와(과) 싸움!`);
      ctx.sfx.bang(); anim(kEl, 'atk', 500); await wait(220); if (gone) return;
      anim(mEl, 'hit', 420); slash(m.c); await wait(380); if (gone) return;
      ctx.sfx.bang(); anim(mEl, 'atk', 500); await wait(220); if (gone) return;
      st.hp = Math.max(0, st.hp - HIT); float(st.pos, '-' + HIT, 'hurt'); render(); anim(kEl, 'hit', 420); await wait(420); if (gone) return;
      if (!win) { say(`체력이 모자라서 ${MONSTERS[m.kind].name}에게 졌어요…`); await faint(); return end(); }
      ctx.sfx.boom(); st.alive[i] = false; st.kills++; mEl.classList.add('dead');
      const [bx, by] = cellXY(m.c); burst(stage, bx, by, '#ffd54f', 16);
      say(`🎉 ${MONSTERS[m.kind].name}을(를) 물리쳤어요!` + (st.kills === NEED ? ' 🏰 성문이 열렸어요!' : ''));
      if (st.kills === NEED) ctx.sfx.good();
      paintGrid(); render(); await wait(450); if (gone) return;
    }
    // 성 도착
    if (isGoal(st.pos)) {
      if (st.kills >= NEED) { st.won = true; st.active = false; say('🏰 성에 도착했어요!'); render(); ctx.finish({ score: st.kills, cleared: true }); return; }
      say(`🔒 몬스터를 ${NEED}마리 잡아야 성에 들어갈 수 있어요! (지금 ${st.kills}마리)`);
    }
    end();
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
  function slash(c) {
    const d = document.createElement('div'); d.className = 'kq-slash'; at(d, c); d.innerHTML = SV('<path d="M18 82 L82 18" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="M18 82 L82 18" stroke="#ffd54f" stroke-width="4" stroke-linecap="round"/>');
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
