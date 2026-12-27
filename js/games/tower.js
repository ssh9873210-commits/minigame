// 🏗️ 탑 쌓기: 좌우로 오가는 층을 눌러서 멈춤. 어긋난 만큼 잘려 나가 다음 층이 좁아짐
// - 딱 맞으면(TOL 이내) 잘리지 않고, 연속 3번마다 조금 넓어짐
// - 완전히 빗나가면 LOSE 층이 무너지고 잠깐 쉼. 점수 = 시간이 끝난 순간의 층수
const BASE = 10, TOL = 0.3, LOSE = 5, MIN = 3.5, REACH = 11, REST = 1, NEXT = 0.12;
export const speed = (h) => Math.min(19, 10 + h * 0.2); // 1초에 가는 거리 (맨 아래층 폭 = 10)

export const newTower = () => ({ L: [{ c: 0, w: BASE }], combo: 0 });
/** 왼쪽·오른쪽 끝에서 번갈아 나와 오가는 층의 가운데 자리 */
export function slideX(h, t) { const p = (speed(h) * t / REACH) % 4, v = p < 2 ? p - 1 : 3 - p; return (h % 2 ? 1 : -1) * -v * REACH; }
/** x 자리에서 멈춤 → { type: 'perfect' | 'cut' | 'miss', … } */
export function drop(s, x) {
  const top = s.L[s.L.length - 1], d = x - top.c;
  if (Math.abs(d) <= TOL) { s.combo++; const grow = s.combo % 3 === 0 && top.w < BASE; s.L.push({ c: top.c, w: Math.min(BASE, top.w + (grow ? 1 : 0)) }); return { type: 'perfect', grow }; }
  s.combo = 0; const w = top.w - Math.abs(d);
  if (w > 0.15) { s.L.push({ c: top.c + d / 2, w }); return { type: 'cut', c: d > 0 ? top.c + top.w / 2 + d / 2 : top.c - top.w / 2 + d / 2, w: Math.abs(d), side: Math.sign(d) }; }
  const lost = s.L.splice(Math.max(1, s.L.length - LOSE)), t = s.L[s.L.length - 1]; t.w = Math.max(MIN, t.w); return { type: 'miss', x, w: top.w, lost };
}

const LINE = '#4A3222', COL = ['#E98B7B', '#F6C85F', '#8FBF7F', '#8DB8D8', '#F3B6A6', '#C9A6D6'], UH = 2.3; // 층 높이
const img = (n) => { const im = new Image(); im.src = new URL(`../../img/${n}.png`, import.meta.url).href; return im; };
const BEAR = { l: img('stair_l'), r: img('stair_r'), fall: img('stair_fall') };

export default function create(stage, ctx) {
  const KEY = ctx.storeKey ? ctx.storeKey + '_twr' : null; let sv = null;
  try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  if (!sv) sv = { s: newTower(), at: 0 };
  const s = sv.s, save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} }, H = () => s.L.length - 1;
  let active = false, dead = false, raf = 0, last = 0, born = 0, W = 1, V = 1, U = 10, cam = H(), bits = [], pops = [], shake = 0, flash = 0;

  stage.classList.add('g-twr');
  stage.innerHTML = '<canvas class="game"></canvas><div class="tw-h"><b></b>층</div><div class="tw-tip">화면을 눌러 층을 멈춰요!</div>';
  const cv = stage.querySelector('canvas'), g = cv.getContext('2d'), num = stage.querySelector('.tw-h b'), tip = stage.querySelector('.tw-tip');
  const info = () => { num.textContent = H(); ctx.setProgress(`🏗️ ${H()}층`); };
  const now = () => performance.now(), age = (t) => (t - born) / 1000;

  function press(e) {
    e.preventDefault(); if (!active || e.repeat) return; const n = now(), at = e.timeStamp > n - 200 && e.timeStamp <= n ? e.timeStamp : n, t = age(at); if (t < 0) return; // 누른 순간의 자리로 판정
    tip.classList.add('off'); const h = H(), x = slideX(h, t), r = drop(s, x), y = h + 1; sv.at = Math.round(ctx.elapsed()); born = n + NEXT * 1000;
    if (r.type === 'perfect') { ctx.sfx.good(); flash = 0.35; pops.push({ x: s.L[y].c, y, t: 0, txt: r.grow ? '넓어졌어요!' : s.combo > 1 ? `딱! ×${s.combo}` : '딱!', c: '#3F7A45' }); }
    else if (r.type === 'cut') { ctx.sfx.tap(); bits.push({ x: r.c, y, w: r.w, c: y, vx: r.side * 3, vy: 1, r: 0, vr: r.side * 1.6, t: 0 }); }
    else {
      ctx.sfx.fall(); shake = 0.45; born = n + REST * 1000; bits.push({ x, y, w: r.w, c: y, vx: Math.sign(x) * 2, vy: 1, r: 0, vr: Math.sign(x) * 1.5, t: 0, bear: true });
      r.lost.forEach((l, i) => bits.push({ x: l.c, y: H() + 1 + i, w: l.w, c: H() + 1 + i, vx: (i % 2 ? 1 : -1) * (3 + i), vy: 5 + i, r: 0, vr: (i % 2 ? 1 : -1) * 2, t: 0 }));
      pops.push({ x: s.L[H()].c, y: H() + 2, t: -0.1, txt: r.lost.length ? `와르르! -${r.lost.length}층` : '앗, 빗나갔어요!', c: '#C2493E', big: true });
    }
    info(); save();
  }
  const onKey = (e) => { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowDown') press(e); };
  stage.addEventListener('pointerdown', press); window.addEventListener('keydown', onKey);

  function layout() {
    W = stage.clientWidth; V = stage.clientHeight; const d = Math.min(1.5, window.devicePixelRatio || 1); cv.width = W * d; cv.height = V * d; cv.style.width = W + 'px'; cv.style.height = V + 'px'; g.setTransform(d, 0, 0, d, 0, 0);
    U = Math.min(W / 24, V / 19);
  }
  // y 층의 아랫변. 탑 꼭대기가 화면 58% 높이쯤에 오도록 카메라가 따라감
  const X = (x) => W / 2 + x * U, Y = (y) => V * 0.6 + (Math.max(cam, 0) - y) * UH * U + Math.max(0, 2 - cam) * U * 1.6;
  function slab(x, y, w, k) { // 화면 좌표의 왼쪽 위에서부터 선물 상자 한 층
    const h = UH * U, c = COL[k % COL.length], r = Math.min(U * 0.4, w / 3); g.fillStyle = c; g.strokeStyle = LINE; g.lineWidth = Math.max(2, U * 0.17); g.lineJoin = 'round';
    g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.save(); g.clip();
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x, y, w, h * 0.22); g.fillStyle = 'rgba(74,50,34,.12)'; g.fillRect(x, y + h * 0.78, w, h * 0.22);
    g.fillStyle = 'rgba(255,253,246,.8)'; if (k % 3 === 0) for (let i = U; i < w; i += U * 2) { g.beginPath(); g.arc(x + i, y + h / 2, U * 0.28, 0, 7); g.fill(); } else if (k % 3 === 1) g.fillRect(x, y + h * 0.4, w, h * 0.18); else for (let i = 0; i < w + h; i += U * 1.6) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i + U * 0.5, y); g.lineTo(x + i + U * 0.5 - h * 0.5, y + h); g.lineTo(x + i - h * 0.5, y + h); g.fill(); }
    g.restore(); g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
  }
  function bear(im, x, y) { if (!im.naturalWidth) return; const h = U * 3.6, w = h * im.naturalWidth / im.naturalHeight; g.drawImage(im, x - w / 2, y - h, w, h); }
  const lerp = (a, b, k) => a + (b - a) * k, sky = (k) => { const S = [[[190, 222, 232], [247, 240, 220]], [[244, 190, 160], [250, 226, 180]], [[74, 84, 130], [160, 140, 170]], [[40, 46, 84], [78, 84, 130]]], i = Math.min(2, Math.floor(k)), f = Math.min(1, k - i); return [0, 1].map((j) => `rgb(${[0, 1, 2].map((n) => Math.round(lerp(S[i][j][n], S[i + 1][j][n], f)))})`); };
  function draw(ts) {
    const k = Math.max(0, cam) / 15, [a, b] = sky(k), gr = g.createLinearGradient(0, 0, 0, V); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, W, V);
    g.fillStyle = `rgba(255,250,225,${Math.min(0.9, Math.max(0, k - 1.2))})`; for (let i = 0; i < 40; i++) { const x = (i * 97.3 % 100) / 100 * W, y = ((i * 53.7 + cam * 2) % 100) / 100 * V; g.beginPath(); g.arc(x, y, 1 + i % 3 * 0.7, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 6; i++) { const x = ((i * 37 + ts / 900) % 120 - 10) / 100 * W, y = ((i * 41 + cam * 5) % 130 - 15) / 100 * V; for (const [p, q, r] of [[0, 0, 1.3], [1.5, 0.3, 1], [-1.5, 0.4, 0.9]]) { g.beginPath(); g.arc(x + p * U, y + q * U, r * U, 0, 7); g.fill(); } }
    g.save(); if (shake > 0) g.translate(Math.sin(ts / 17) * shake * 16, 0);
    // 땅과 받침
    const gy = Y(0) + UH * U; if (gy < V + 50) { g.fillStyle = '#A8C898'; g.beginPath(); g.ellipse(W * 0.2, gy + U * 2, W * 0.5, U * 4.5, 0, 0, 7); g.ellipse(W * 0.85, gy + U * 2, W * 0.45, U * 3.6, 0, 0, 7); g.fill(); g.fillStyle = '#FFFDF6'; g.fillRect(-30, gy - U * 0.2, W + 60, V); g.strokeStyle = LINE; g.lineWidth = Math.max(2, U * 0.17); g.beginPath(); g.moveTo(-30, gy - U * 0.2); g.lineTo(W + 30, gy - U * 0.2); g.stroke(); }
    s.L.forEach((l, i) => { const y = Y(i); if (y > V + 40 || y < -99) return; if (i) slab(X(l.c - l.w / 2), y, l.w * U, i); else { g.fillStyle = '#B98A62'; g.strokeStyle = LINE; g.lineWidth = Math.max(2, U * 0.17); g.beginPath(); g.roundRect(X(-l.w / 2), y, l.w * U, UH * U, U * 0.3); g.fill(); g.stroke(); g.fillStyle = '#FFF6DF'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${U * 1.3}px Jua, sans-serif`; g.fillText('출발', X(0), y + UH * U * 0.54); } });
    const T = s.L[H()], ty = Y(H()); if (flash > 0) { g.strokeStyle = `rgba(255,253,246,${flash / 0.35})`; g.lineWidth = U * 0.5; const e = (0.35 - flash) * U * 5; g.strokeRect(X(T.c - T.w / 2) - e, ty - e, T.w * U + e * 2, UH * U + e * 2); }
    // 오가는 층 (곰이 타고 있음)
    const t = age(ts); if (active && t >= 0) { const x = slideX(H(), t), v = slideX(H(), t + 0.02) - x, y = Y(H() + 1); slab(X(x - T.w / 2), y, T.w * U, H() + 1); bear(v > 0 ? BEAR.r : BEAR.l, X(x), y + U * 0.15); } else if (!bits.some((q) => q.bear)) bear(BEAR.r, X(T.c), ty + U * 0.15);
    for (const q of bits) { g.save(); g.translate(X(q.x), Y(q.y) + UH * U / 2); g.rotate(q.r); slab(-q.w * U / 2, -UH * U / 2, q.w * U, q.c); g.restore(); if (q.bear) bear(BEAR.fall, X(q.x), Y(q.y)); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const p of pops) if (p.t >= 0) { g.globalAlpha = Math.max(0, 1 - p.t / 1); g.font = `${Math.max(p.big ? 24 : 20, U * (p.big ? 1.9 : 1.5))}px Jua, sans-serif`; g.lineWidth = 6; g.strokeStyle = '#fff'; g.fillStyle = p.c; const x = X(p.x), y = Y(p.y) + UH * U * (p.big ? 0 : 0.5) - p.t * U * 2; g.strokeText(p.txt, x, y); g.fillText(p.txt, x, y); }
    g.globalAlpha = 1; g.restore();
  }
  function loop(ts) {
    if (dead) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; cam += (H() - cam) * Math.min(1, dt * 7); shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt);
    for (const q of bits) { q.t += dt; q.vy -= 26 * dt; q.x += q.vx * dt; q.y += q.vy * dt / UH; q.r += q.vr * dt; } bits = bits.filter((q) => q.t < 1.5); for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 1); draw(ts);
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); info(); layout(); raf = requestAnimationFrame(loop);
  window.__twr = { s, sv, H, x: () => slideX(H(), age(now())), wait: () => age(now()) < 0 };
  return {
    start() { active = true; born = now() + 250; save(); },
    snapshot: () => ({ score: H(), cleared: false, at: sv.at }),
    stop() { active = false; save(); },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); },
  };
}
