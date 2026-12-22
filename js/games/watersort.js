import { generate, canMove, CAP } from './watersort-gen.js';

// 곰 캐릭터 화풍: 채도를 낮춘 웜 파스텔 11색 (서로 헷갈리지 않게 밝기·색상 간격 유지)
const COLORS = ['#E0503D', '#F2A45C', '#F7D064', '#B9D893', '#5E8A3A', '#7CC6C0', '#7FA6DA', '#4F6A9E', '#B08ED6', '#F4B4C4', '#8B5A3C'];
const NCOL = COLORS.length - 1, NBOT = NCOL + 1; // 10색 + 빈 병 1개, 병마다 5층 (11색에서 조금 쉽게)
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

// ---- 기하: 볼록다각형을 y>=L 로 자르기 + 넓이 ----
function clipBelow(poly, L) {
  const out = [];
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k], b = poly[(k + 1) % poly.length];
    const ina = a[1] >= L, inb = b[1] >= L;
    if (ina) out.push(a);
    if (ina !== inb) { const t = (L - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, L]); }
  }
  return out;
}
function area(p) { let s = 0; for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }

export default function create(stage, ctx) {
  const init = generate(ctx.seed, NCOL, NBOT);
  let st = init.map((b) => b.slice());
  const N = st.length;
  const history = [];
  window.__mgDebug = { get st() { return st; }, get homes() { return homes; }, get bh() { return bh; } };
  let sel = -1, active = false, dead = false, raf = 0, moves = 0, won = false;
  const anims = []; // {i,j,m,c,t0,pre_i,pre_j}
  const pops = []; // 완성 효과
  const shakes = new Map();
  const complete = new Set();
  const lift = new Array(N).fill(0);

  const cv = document.createElement('canvas'); cv.className = 'g-canvas';
  const tools = document.createElement('div'); tools.className = 'ws-tools';
  tools.innerHTML = `<button class="btn small gold">↩ 되돌리기</button><button class="btn small ghost">🔄 처음부터</button>`;
  stage.append(cv, tools);
  const [undoBtn, resetBtn] = tools.querySelectorAll('button');
  const g = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, bw = 40, bh = 140, homes = [];
  const lvMemo = new Map(); // 똑바로 선 병의 수면 높이 (병 입구 기준) 계산 결과 저장
  let lastSig = '';

  function layout() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = stage.clientWidth; H = stage.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const rows = W / H > 2.3 ? 1 : 2, per = Math.ceil(N / rows);
    const slotW = W / per, rowH = (H - 70) / rows;
    bw = Math.min(slotW * 0.52, rowH * 0.23, 84);
    bh = bw * 3.6;
    homes = [];
    for (let k = 0; k < N; k++) {
      const row = Math.floor(k / per), col = k % per;
      const count = Math.min(per, N - row * per);
      const x0 = (W - count * slotW) / 2;
      homes.push({ x: x0 + slotW * (col + 0.5), y: 20 + rowH * (row + 0.5) + bh / 2 + 10 });
    }
    lvMemo.clear(); lastSig = '';
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  // 병 내부 다각형 (로컬: 바닥중앙 원점, 위쪽 -y)
  function localPoly() {
    const w = bw / 2 - 3, r = w, top = -bh + 10, pts = [[-w, top], [w, top]];
    for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI; pts.push([Math.cos(a) * w, -r + Math.sin(a) * r - 3]); }
    return pts;
  }
  function xf(p, mx, my, th) { // 로컬 → 월드 (입구 기준 배치)
    const x = p[0], y = p[1] + bh, c = Math.cos(th), s = Math.sin(th);
    return [mx + x * c - y * s, my + x * s + y * c];
  }
  function unitArea() { const lp = localPoly(); const fill = -bh * 0.86; return area(clipBelow(lp, fill)) / CAP; }

  function levelFor(poly, A) {
    let lo = Math.min(...poly.map((p) => p[1])), hi = Math.max(...poly.map((p) => p[1]));
    if (A <= 0) return hi;
    for (let it = 0; it < 22; it++) { const mid = (lo + hi) / 2; if (area(clipBelow(poly, mid)) > A) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  function drawBottle(layers, mx, my, th, k, capped) {
    const lp = localPoly(), wp = lp.map((p) => xf(p, mx, my, th));
    const ua = unitArea();
    // 유리
    g.save();
    g.beginPath(); wp.forEach((p, n) => (n ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
    g.fillStyle = 'rgba(255,246,223,0.55)'; g.fill();
    g.save(); g.clip();
    let cum = 0, prevL = th === 0 ? Math.max(...wp.map((p) => p[1])) : levelFor(wp, 0);
    const minX = Math.min(...wp.map((p) => p[0])) - 2, maxX = Math.max(...wp.map((p) => p[0])) + 2;
    for (const L of layers) {
      if (L.a <= 0.001) continue;
      cum += L.a;
      let lev;
      if (th === 0) { // 똑바로 선 병: 위치만 다르고 모양은 같으니 한 번 계산해 둔 값 재사용
        let v = lvMemo.get(cum); if (v === undefined) { v = levelFor(lp.map((p) => xf(p, 0, 0, 0)), cum * ua); lvMemo.set(cum, v); }
        lev = my + v;
      } else lev = levelFor(wp, cum * ua);
      g.fillStyle = COLORS[L.c]; g.fillRect(minX, lev, maxX - minX, prevL - lev + 0.6);
      // 수면 하이라이트
      g.fillStyle = 'rgba(255,246,223,.4)'; g.fillRect(minX, lev, maxX - minX, 3);
      prevL = lev;
    }
    // 유리 반사광
    g.restore();
    g.lineWidth = 3.5; g.strokeStyle = '#4A3222'; g.lineJoin = 'round';
    g.beginPath(); wp.forEach((p, n) => (n ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.stroke();
    const h1 = xf([-bw / 2 + 9, -bh + 22], mx, my, th), h2 = xf([-bw / 2 + 9, -bw * 0.6], mx, my, th);
    g.strokeStyle = 'rgba(255,246,223,.75)'; g.lineWidth = 4; g.beginPath(); g.moveTo(h1[0], h1[1]); g.lineTo(h2[0], h2[1]); g.stroke();
    // 입구 테두리
    const l1 = xf([-bw / 2 - 4, -bh + 8], mx, my, th), l2 = xf([bw / 2 + 4, -bh + 8], mx, my, th);
    g.lineCap = 'round'; g.beginPath(); g.moveTo(l1[0], l1[1]); g.lineTo(l2[0], l2[1]); g.strokeStyle = '#4A3222'; g.lineWidth = 10; g.stroke(); g.strokeStyle = '#FFF6DF'; g.lineWidth = 5; g.stroke();
    // 완성 코르크 + 리본
    if (capped) {
      const sc = capped;
      g.save(); g.translate(mx, my); g.rotate(th); g.scale(sc, sc);
      g.fillStyle = '#CFA57A'; g.strokeStyle = '#4A3222'; g.lineWidth = 2.5;
      g.beginPath(); g.roundRect(-bw * 0.32, -4, bw * 0.64, bw * 0.42, 5); g.fill(); g.stroke();
      g.fillStyle = '#F29B8D'; g.beginPath(); g.ellipse(-bw * 0.2, -6, bw * 0.16, bw * 0.1, -0.5, 0, 7); g.ellipse(bw * 0.2, -6, bw * 0.16, bw * 0.1, 0.5, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#F6C85F'; g.beginPath(); g.arc(0, -6, bw * 0.07, 0, 7); g.fill(); g.stroke();
      g.restore();
    }
    g.restore();
  }

  const toLayers = (arr) => { const out = []; for (const c of arr) { const t = out[out.length - 1]; if (t && t.c === c) t.a++; else out.push({ c, a: 1 }); } return out; };

  function frame(now) {
    if (dead) return;
    // 움직이는 것도 바뀐 것도 없으면 다시 그리지 않음 (태블릿 렉 줄이기)
    const moving = anims.length || pops.length || shakes.size || lift.some((v, k) => Math.abs(v - (sel === k ? -22 : 0)) > 0.3);
    const sig = sel + '|' + st.map((a) => a.join(',')).join('/') + '|' + complete.size;
    if (!moving && sig === lastSig) { raf = requestAnimationFrame(frame); return; }
    lastSig = moving ? '' : sig;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    // 선반
    const ys = [...new Set(homes.map((h) => Math.round(h.y)))];
    for (const y of ys) {
      // 둥근 나무 선반 + 코코아 선 + 크림 눈
      g.fillStyle = 'rgba(74,50,34,.25)'; g.beginPath(); g.roundRect(W * 0.04 + 3, y + 8, W * 0.92, 16, 8); g.fill();
      g.fillStyle = '#C48A5C'; g.beginPath(); g.roundRect(W * 0.04, y + 4, W * 0.92, 16, 8); g.fill();
      g.fillStyle = 'rgba(139,90,60,.45)'; g.fillRect(W * 0.04 + 8, y + 14, W * 0.92 - 16, 4);
      g.strokeStyle = '#4A3222'; g.lineWidth = 3; g.beginPath(); g.roundRect(W * 0.04, y + 4, W * 0.92, 16, 8); g.stroke();
      g.fillStyle = '#FFF6DF'; g.beginPath(); g.moveTo(W * 0.05, y + 6); for (let x = W * 0.05; x < W * 0.95; x += 26) g.arc(x + 13, y + 6, 13, Math.PI, 0); g.lineTo(W * 0.95, y + 8); g.quadraticCurveTo(W * 0.5, y + 11, W * 0.05, y + 8); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(74,50,34,.55)'; g.lineWidth = 1.5; g.stroke();
    }
    const busy = new Map();
    for (let a = anims.length - 1; a >= 0; a--) {
      const A = anims[a], t = (now - A.t0) / A.dur;
      if (t >= 1) { anims.splice(a, 1); onAnimDone(A); continue; }
      busy.set(A.i, A); busy.set(A.j, A);
    }
    // 정지한 병 먼저, 움직이는 병은 나중(위에)
    for (let k = 0; k < N; k++) {
      lift[k] += ((sel === k ? -22 : 0) - lift[k]) * 0.35;
      const A = busy.get(k);
      const h = homes[k];
      let sx = 0;
      const sh = shakes.get(k); if (sh) { const t = (now - sh) / 350; if (t > 1) shakes.delete(k); else sx = Math.sin(t * 30) * 7 * (1 - t); }
      if (A && A.j === k) {
        const p = pourP(A, now);
        const L = toLayers(A.pre_j); const t = L[L.length - 1];
        if (t && t.c === A.c) t.a += A.m * p; else L.push({ c: A.c, a: A.m * p });
        drawBottle(L, h.x, h.y - bh, 0, k, 0);
      } else if (!A) {
        const pp = pops.find((q) => q.k === k);
        let cap = complete.has(k) ? 1 : 0;
        if (pp) { const t = (now - pp.t0) / 500; cap = t < 1 ? 1 + Math.sin(t * Math.PI) * 0.5 : 1; }
        drawBottle(toLayers(st[k]), h.x + sx, h.y - bh + lift[k], 0, k, cap);
      }
    }
    for (const A of anims) drawMoving(A, now);
    // 완성 반짝이
    for (let q = pops.length - 1; q >= 0; q--) {
      const P = pops[q], t = (now - P.t0) / 900;
      if (t > 1) { pops.splice(q, 1); continue; }
      const h = homes[P.k];
      for (let s = 0; s < 10; s++) {
        const ang = (s / 10) * Math.PI * 2, d = 20 + t * bw * 1.4;
        g.fillStyle = s % 2 ? '#FFF6DF' : COLORS[P.c]; g.globalAlpha = 1 - t;
        star(h.x + Math.cos(ang) * d, h.y - bh - 10 + Math.sin(ang) * d * 0.8, 6 * (1 - t) + 2);
      }
      g.globalAlpha = 1;
    }
    raf = requestAnimationFrame(frame);
  }
  function star(x, y, r) { g.beginPath(); for (let n = 0; n < 10; n++) { const a = (n * Math.PI) / 5 - Math.PI / 2, rr = n % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
  const T_MOVE = 0.27, T_POUR = 0.73;
  function pourP(A, now) { const t = (now - A.t0) / A.dur; return t < T_MOVE ? 0 : t > T_POUR ? 1 : ease((t - T_MOVE) / (T_POUR - T_MOVE)); }
  function drawMoving(A, now) {
    const t = Math.min(1, (now - A.t0) / A.dur), hi = homes[A.i], hj = homes[A.j];
    const side = hi.x <= hj.x ? 1 : -1;
    const home = { x: hi.x, y: hi.y - bh, th: 0 };
    const fill = A.pre_i.length / CAP;
    const pour = { x: hj.x - side * bw * 0.28, y: hj.y - bh - bw * 0.55, th: side * (1.25 + (1 - fill) * 0.35) };
    let x, y, th;
    const p = pourP(A, now);
    if (t < T_MOVE) { const u = ease(t / T_MOVE); x = home.x + (pour.x - home.x) * u; y = home.y + (pour.y - home.y) * u - Math.sin(u * Math.PI) * 30; th = pour.th * u * 0.85; }
    else if (t < T_POUR) { x = pour.x; y = pour.y; th = pour.th * (0.85 + 0.25 * p); }
    else { const u = ease((t - T_POUR) / (1 - T_POUR)); x = pour.x + (home.x - pour.x) * u; y = pour.y + (home.y - pour.y) * u - Math.sin(u * Math.PI) * 20; th = pour.th * 1.1 * (1 - u); }
    const L = toLayers(A.pre_i); L[L.length - 1].a -= A.m * p;
    // 물줄기
    if (t >= T_MOVE && t < T_POUR) {
      const mouth = xf([side * (bw / 2), -bh + 8], x, y, th);
      const L2 = A.pre_j.length + A.m * p;
      const surf = hj.y - 6 - (bh * 0.86 - 6) * (L2 / CAP);
      g.strokeStyle = COLORS[A.c]; g.lineCap = 'round';
      g.lineWidth = bw * 0.16 * (0.6 + 0.4 * Math.sin(p * Math.PI));
      g.beginPath(); g.moveTo(mouth[0], mouth[1]); g.quadraticCurveTo(hj.x, mouth[1] + 10, hj.x, surf); g.stroke();
      g.fillStyle = COLORS[A.c];
      for (let s = 0; s < 3; s++) { g.beginPath(); g.arc(hj.x + Math.sin(performance.now() / 60 + s * 2) * bw * 0.2, surf - 3 - s * 3, 2.5, 0, 7); g.fill(); }
    }
    drawBottle(L, x, y, th, A.i, 0);
  }

  function onAnimDone(A) {
    const b = st[A.j];
    if (b.length === CAP && b.every((x) => x === b[0]) && !complete.has(A.j)) {
      complete.add(A.j); pops.push({ k: A.j, c: b[0], t0: performance.now() }); ctx.sfx.good();
      ctx.setProgress(`완성 ${complete.size} / ${NCOL}`);
    }
    if (!won && complete.size === NCOL && !anims.length) { won = true; active = false; setTimeout(() => ctx.finish({ score: NCOL, cleared: true }), 350); }
  }

  function hit(px, py) {
    for (let k = 0; k < N; k++) { const h = homes[k]; if (Math.abs(px - h.x) < bw * 0.9 && py > h.y - bh - 30 && py < h.y + 20) return k; }
    return -1;
  }
  const locked = (k) => anims.some((A) => A.i === k || A.j === k);
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!active) return;
    const r = cv.getBoundingClientRect();
    const k = hit(e.clientX - r.left, e.clientY - r.top);
    if (k < 0) { sel = -1; return; }
    if (locked(k)) return;
    if (sel < 0) { if (st[k].length && !complete.has(k)) { sel = k; ctx.sfx.tap(); } return; }
    if (sel === k) { sel = -1; return; }
    const m = canMove(st, sel, k);
    if (m) {
      history.push(st.map((b) => b.slice()));
      const pre_i = st[sel].slice(), pre_j = st[k].slice(), c = pre_i[pre_i.length - 1];
      st[sel].length -= m; for (let q = 0; q < m; q++) st[k].push(c);
      anims.push({ i: sel, j: k, m, c, pre_i, pre_j, t0: performance.now(), dur: 620 + m * 90 });
      moves++; ctx.sfx.pour(); sel = -1;
    } else {
      shakes.set(k, performance.now()); ctx.sfx.bad();
      sel = st[k].length && !complete.has(k) ? k : -1;
    }
  });
  function recomputeComplete() { complete.clear(); st.forEach((b, k) => { if (b.length === CAP && b.every((x) => x === b[0])) complete.add(k); }); ctx.setProgress(`완성 ${complete.size} / ${NCOL}`); }
  undoBtn.onclick = () => { if (!active || anims.length || !history.length) return; st = history.pop(); sel = -1; recomputeComplete(); ctx.sfx.tap(); };
  resetBtn.onclick = () => { if (!active || anims.length) return; history.length = 0; st = init.map((b) => b.slice()); sel = -1; recomputeComplete(); ctx.sfx.tap(); };
  ctx.setProgress(`완성 0 / ${NCOL}`);
  raf = requestAnimationFrame(frame);
  return {
    start() { active = true; },
    snapshot: () => ({ score: complete.size, cleared: false }),
    stop() { active = false; },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
