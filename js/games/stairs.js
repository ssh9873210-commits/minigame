import { rng, randInt } from '../rng.js';
import { drawBear } from '../bear.js';

const TOTAL = 100;

export default function create(stage, ctx) {
  // 계단 생성 (같은 시드 → 같은 계단)
  const r = rng(ctx.seed);
  const steps = [{ x: 0 }];
  let dir = r() < 0.5 ? -1 : 1, x = 0;
  while (steps.length <= TOTAL) {
    const run = 1 + randInt(r, 4);
    for (let k = 0; k < run && steps.length <= TOTAL; k++) { x += dir; steps.push({ x }); }
    dir = -dir;
  }
  window.__mgDebug = { steps };
  const dirAt = (i) => steps[i].x - steps[i - 1].x;

  const cv = document.createElement('canvas'); cv.className = 'g-canvas';
  const ctrl = document.createElement('div'); ctrl.className = 'st-ctrl';
  ctrl.innerHTML = `<button class="l">◀<small>왼쪽 (←)</small></button><button class="r">▶<small>오른쪽 (→)</small></button>`;
  stage.append(cv, ctrl);
  const g = cv.getContext('2d');
  const [bl, br] = ctrl.querySelectorAll('button');

  let W = 0, H = 0, dpr = 1, sh = 50, sw = 80;
  function layout() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = stage.clientWidth; H = stage.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
    sh = Math.max(34, Math.min(H / 10.5, 78)); sw = Math.min(sh * 1.55, W / 4.6);
  }
  const ro = new ResizeObserver(layout); ro.observe(stage); layout();

  // 상태
  let pos = 0, best = 0, facing = dirAt(1), active = false, dead = false, raf = 0, won = false;
  const hopQ = []; // 목표 인덱스 큐
  let hop = null; // {from,to,t0,dur}
  let vis = { x: 0, y: 0 }; // 계단 좌표계 (x=열, y=층)
  let fall = null; // {t0, dir, x0, y0}
  let cam = { x: 0, y: 0 };
  let lastLand = 0, blinkAt = performance.now() + 2000, msg = null;
  const parts = [];
  const flakes = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), s: 0.3 + Math.random(), r: 1 + Math.random() * 2.5 }));
  const starsBg = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + 0.4, p: Math.random() * 6 }));

  function press(d) {
    if (!active || fall || won) return;
    facing = d;
    const next = pos + 1;
    if (dirAt(next) === d) {
      pos = next; best = Math.max(best, pos);
      hopQ.push(pos); ctx.sfx.step(pos);
      ctx.setProgress(`${pos} / ${TOTAL}`);
      if (pos === TOTAL) { won = true; ctx.finish({ score: TOTAL, cleared: true }); }
    } else {
      // 실패! (버퍼에 남은 점프는 바로 반영)
      hopQ.length = 0; hop = null;
      vis = { x: steps[pos].x, y: pos };
      fall = { t0: performance.now(), dir: d, x0: vis.x, y0: vis.y };
      ctx.sfx.fall();
    }
  }
  const onKey = (e) => {
    if (e.repeat) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); press(-1); flash(bl); }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); press(1); flash(br); }
  };
  window.addEventListener('keydown', onKey);
  function flash(b) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 90); }
  bl.addEventListener('pointerdown', (e) => { e.preventDefault(); press(-1); flash(bl); });
  br.addEventListener('pointerdown', (e) => { e.preventDefault(); press(1); flash(br); });
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); const rc = cv.getBoundingClientRect(); const d = e.clientX - rc.left < rc.width / 2 ? -1 : 1; press(d); flash(d < 0 ? bl : br); });

  // 좌표 변환
  const SX = (cx) => W / 2 + (cx - cam.x) * sw;
  const SY = (cy) => H * 0.68 - (cy - cam.y) * sh;

  function frame(now) {
    if (dead) return;
    // --- 점프 진행 ---
    if (!hop && hopQ.length) {
      const to = hopQ.shift();
      const dur = Math.max(38, 130 - hopQ.length * 35);
      hop = { from: to - 1, to, t0: now, dur };
    }
    let squash = 1 + Math.sin(now / 260) * 0.025, leg = 0, arm = 0, rot = 0, mood = won && !hop && !hopQ.length ? 'yay' : 'happy';
    if (hop) {
      const t = Math.min(1, (now - hop.t0) / hop.dur);
      const a = steps[hop.from], b = steps[hop.to];
      vis.x = a.x + (b.x - a.x) * t;
      vis.y = hop.from + t + Math.sin(t * Math.PI) * 0.55;
      squash = t < 0.2 ? 1.18 : t < 0.8 ? 1.06 : 0.86;
      leg = Math.sin(t * Math.PI) * (hop.to % 2 ? 1 : -1);
      arm = -Math.sin(t * Math.PI) * 0.9;
      if (t >= 1) {
        vis = { x: b.x, y: hop.to }; hop = null; lastLand = now;
        for (let k = 0; k < 4; k++) parts.push({ x: b.x + (Math.random() - 0.5) * 0.4, y: hop ? 0 : vis.y, vx: (Math.random() - 0.5) * 0.02, vy: Math.random() * 0.02, t0: now });
      }
    } else if (!fall) {
      const s = steps[pos]; vis = { x: s.x, y: pos };
      const since = now - lastLand; if (since < 140) squash = 0.82 + (since / 140) * 0.18;
    }
    if (won && !hop && !hopQ.length) { arm = -1; squash = 1 + Math.abs(Math.sin(now / 150)) * 0.12; vis.y = pos + Math.abs(Math.sin(now / 150)) * 0.35; }
    // --- 떨어지기 ---
    let fx = 0, fy = 0;
    if (fall) {
      const t = (now - fall.t0) / 1000;
      fx = fall.dir * Math.min(t, 0.25) * 3.2;
      fy = t < 0.15 ? Math.sin((t / 0.15) * Math.PI / 2) * 0.5 : 0.5 - (t - 0.15) ** 2 * 30;
      rot = fall.dir * t * 9; mood = 'oops'; squash = 1;
      if (t > 0.35 && !msg) msg = { text: '앗! 처음부터 다시! ❄️', t0: now };
      if (t > 1.05) { fall = null; pos = 0; vis = { x: 0, y: 0 }; ctx.setProgress(`0 / ${TOTAL} (최고 ${best})`); }
    }
    // --- 카메라 ---
    const tx = fall ? fall.x0 : vis.x, ty = fall ? fall.y0 : vis.y;
    const k = fall ? 0.03 : pos === 0 && cam.y > 3 ? 0.12 : 0.2;
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;

    draw(now, { squash, leg, arm, rot, mood, fx, fy });
    raf = requestAnimationFrame(frame);
  }

  function draw(now, P) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 하늘 (높이 올라갈수록 보랏빛)
    const h = Math.min(1, cam.y / TOTAL);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `hsl(${230 + h * 40}, 55%, ${14 + h * 6}%)`); sky.addColorStop(1, `hsl(${220 + h * 30}, 45%, ${30 + h * 8}%)`);
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (const s of starsBg) { g.globalAlpha = 0.5 + 0.5 * Math.sin(now / 500 + s.p); g.fillStyle = '#fff'; g.beginPath(); g.arc(s.x * W, ((s.y * H + cam.y * 3) % H), s.r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // 달
    g.fillStyle = '#fff6c9'; g.shadowColor = '#fff6c9'; g.shadowBlur = 30; g.beginPath(); g.arc(W * 0.85, H * 0.15, Math.min(W, H) * 0.06, 0, 7); g.fill(); g.shadowBlur = 0;
    // 먼 마을 (시차)
    const hy = H * 0.68 + cam.y * sh * 0.25 + 40;
    if (hy < H + 200) {
      g.fillStyle = '#1d3b5a';
      for (let i = -1; i < 8; i++) { const bx = ((i * 190 - cam.x * sw * 0.2) % (W + 380) + W + 380) % (W + 380) - 190; g.beginPath(); g.moveTo(bx, hy); g.lineTo(bx + 60, hy - 90); g.lineTo(bx + 120, hy); g.fill(); g.fillRect(bx + 20, hy - 10, 80, 300); g.fillStyle = '#ffd36b'; g.fillRect(bx + 50, hy + 10, 18, 18); g.fillStyle = '#1d3b5a'; }
      g.fillStyle = '#eef6ff'; g.fillRect(0, hy + 60, W, H);
    }
    // 계단
    const lo = Math.max(0, Math.floor(cam.y) - 12), hi = Math.min(TOTAL, Math.ceil(cam.y) + 14);
    for (let i = hi; i >= lo; i--) drawStep(i, now);
    // 착지 눈가루
    for (let q = parts.length - 1; q >= 0; q--) {
      const p = parts[q], t = (now - p.t0) / 400; if (t > 1) { parts.splice(q, 1); continue; }
      g.fillStyle = `rgba(255,255,255,${1 - t})`; g.beginPath(); g.arc(SX(p.x + p.vx * t * 30), SY(p.y + p.vy * t * 20) - 4, 3 + t * 4, 0, 7); g.fill();
    }
    // 그림자 + 곰
    const bx = SX(vis.x + P.fx), by = SY(vis.y + P.fy);
    if (!fall) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(SX(vis.x), SY(Math.floor(vis.y + 0.001)) + 2, sh * 0.42, sh * 0.1, 0, 0, 7); g.fill(); }
    const blink = now > blinkAt && now < blinkAt + 120; if (now > blinkAt + 120) blinkAt = now + 1800 + Math.random() * 2500;
    drawBear(g, bx, by + 2, sh * 1.25, { face: facing, squash: P.squash, leg: P.leg, arm: P.arm, rot: P.rot, mood: P.mood, blink });
    // 눈
    g.fillStyle = 'rgba(255,255,255,.8)';
    for (const f of flakes) { f.y += 0.0012 * f.s; if (f.y > 1) f.y = 0; g.beginPath(); g.arc(((f.x * W + Math.sin(now / 900 + f.y * 9) * 12) + W) % W, f.y * H, f.r, 0, 7); g.fill(); }
    // 높이 게이지
    const gx = W - 26, gy0 = 20, gy1 = H - 170;
    g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.roundRect(gx - 7, gy0, 14, gy1 - gy0, 7); g.fill();
    const fr = pos / TOTAL; g.fillStyle = '#f6c544'; g.beginPath(); g.roundRect(gx - 7, gy1 - (gy1 - gy0) * fr, 14, (gy1 - gy0) * fr, 7); g.fill();
    g.font = '22px Jua, sans-serif'; g.textAlign = 'center'; g.fillText('⭐', gx, gy0 - 2);
    // 층수
    g.fillStyle = '#fff'; g.font = `${Math.round(sh * 0.9)}px Jua, sans-serif`; g.textAlign = 'left';
    g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeText(`${pos}`, 18, sh * 1.1); g.fillText(`${pos}`, 18, sh * 1.1);
    g.font = `${Math.round(sh * 0.36)}px Jua, sans-serif`; g.fillText(`/ ${TOTAL} 계단 · 최고 ${best}`, 20, sh * 1.6);
    if (msg) {
      const t = (now - msg.t0) / 1200; if (t > 1) msg = null; else {
        g.globalAlpha = Math.min(1, (1 - t) * 3); g.font = `${Math.round(sh * 0.7)}px Jua, sans-serif`; g.textAlign = 'center';
        g.lineWidth = 8; g.strokeStyle = '#a52525'; g.strokeText(msg.text, W / 2, H * 0.35); g.fillStyle = '#fff'; g.fillText(msg.text, W / 2, H * 0.35); g.globalAlpha = 1;
      }
    }
  }

  function drawStep(i, now) {
    const s = steps[i], x = SX(s.x), y = SY(i), w = sw * 0.98, th = sh * 0.78;
    if (y < -th * 2 || y > H + th * 2) return;
    const goal = i === TOTAL;
    // 몸체 (진저브레드 / 선물상자 느낌)
    g.fillStyle = goal ? '#f6c544' : i === 0 ? '#8d5a3b' : i % 2 ? '#b8743f' : '#a8652f';
    g.strokeStyle = '#4a2b17'; g.lineWidth = 2.5;
    g.beginPath(); g.roundRect(x - w / 2, y, w, th, 8); g.fill(); g.stroke();
    // 사탕 장식
    if (!goal && i > 0) {
      const cols = ['#e53935', '#43a047', '#1e88e5', '#fdd835'];
      for (let k = 0; k < 3; k++) { g.fillStyle = cols[(i + k) % 4]; g.beginPath(); g.arc(x - w * 0.28 + k * w * 0.28, y + th * 0.62, sh * 0.07, 0, 7); g.fill(); }
    }
    // 눈 아이싱
    g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(x - w / 2 - 2, y + 4);
    for (let k = 0; k <= 6; k++) { const px = x - w / 2 + (w * k) / 6; g.quadraticCurveTo(px - w / 12, y + th * (k % 2 ? 0.42 : 0.3), px, y + th * 0.22); }
    g.lineTo(x + w / 2 + 2, y - 3); g.quadraticCurveTo(x, y - 8, x - w / 2 - 2, y - 3); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(74,43,23,.5)'; g.lineWidth = 1.5; g.stroke();
    if (i % 10 === 0 && i > 0 && !goal) {
      g.fillStyle = '#fff'; g.font = `${Math.round(sh * 0.32)}px Jua, sans-serif`; g.textAlign = 'center';
      g.fillStyle = '#e53935'; g.beginPath(); g.roundRect(x - sh * 0.36, y + th * 0.34, sh * 0.72, sh * 0.38, 6); g.fill();
      g.fillStyle = '#fff'; g.fillText(i, x, y + th * 0.34 + sh * 0.3);
    }
    if (goal) {
      const bob = Math.sin(now / 300) * 4;
      g.font = `${Math.round(sh * 1.1)}px serif`; g.textAlign = 'center'; g.fillText('⭐', x, y - sh * 1.3 + bob);
      g.fillStyle = '#e53935'; g.beginPath(); g.roundRect(x - sh * 0.9, y + th * 0.25, sh * 1.8, sh * 0.45, 8); g.fill();
      g.fillStyle = '#fff'; g.font = `${Math.round(sh * 0.36)}px Jua, sans-serif`; g.fillText('GOAL!', x, y + th * 0.25 + sh * 0.35);
    }
    if (i === 0) { g.fillStyle = '#fff'; g.font = `${Math.round(sh * 0.32)}px Jua, sans-serif`; g.textAlign = 'center'; g.fillText('START', x, y + th * 0.7); }
  }

  ctx.setProgress(`0 / ${TOTAL}`);
  raf = requestAnimationFrame(frame);
  return {
    start() { active = true; },
    snapshot: () => ({ score: best, cleared: false }),
    stop() { active = false; },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey); },
  };
}
