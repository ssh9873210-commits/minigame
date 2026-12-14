import { rng, randInt } from '../rng.js';
import { drawBear } from '../bear.js';

const TOTAL = 2000; // 골인 지점 없음: 시간 안에 다 오를 수 없을 만큼 충분히 길게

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
  ctrl.innerHTML = `<button class="l" aria-label="왼쪽">◀</button><button class="r" aria-label="오른쪽">▶</button>`;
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
      pos = next;
      hopQ.push(pos); ctx.sfx.step(pos);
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
    // e.code는 한글 입력 상태에서도 자판 위치 그대로 들어옴 (A/D, 숫자패드 4/6, 방향키)
    const k = e.key, c = e.code;
    const L = k === 'ArrowLeft' || k === 'Left' || c === 'ArrowLeft' || c === 'KeyA' || c === 'Numpad4' || e.keyCode === 37;
    const R = k === 'ArrowRight' || k === 'Right' || c === 'ArrowRight' || c === 'KeyD' || c === 'Numpad6' || e.keyCode === 39;
    if (L) { e.preventDefault(); press(-1); flash(bl); }
    else if (R) { e.preventDefault(); press(1); flash(br); }
  };
  window.addEventListener('keydown', onKey, true); // 다른 요소가 키를 가로채지 않게 먼저 받음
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
      const dur = Math.max(70, 170 - hopQ.length * 45); // 연타하면 더 빨리
      hop = { from: to - 1, to, t0: now, dur };
    }
    let squash = 1, rot = 0, state = 'stand'; // 가만히 있으면 서 있는 그림 그대로 (흔들림 없음)
    if (hop) {
      const t = Math.min(1, (now - hop.t0) / hop.dur);
      const a = steps[hop.from], b = steps[hop.to];
      vis.x = a.x + (b.x - a.x) * t;
      vis.y = hop.from + t + Math.sin(t * Math.PI) * 0.55;
      state = t < 0.15 ? 'j1' : t < 0.4 ? 'j2' : t < 0.7 ? 'j3' : 'j4'; // 준비 → 도약 → 최고점 → 내려옴
      if (t >= 1) {
        vis = { x: b.x, y: hop.to }; hop = null; lastLand = now;
        for (let k = 0; k < 4; k++) parts.push({ x: b.x + (Math.random() - 0.5) * 0.4, y: hop ? 0 : vis.y, vx: (Math.random() - 0.5) * 0.02, vy: Math.random() * 0.02, t0: now });
      }
    } else if (!fall) {
      const s = steps[pos]; vis = { x: s.x, y: pos };
      const since = now - lastLand;
      if (since < 130) state = 'j5'; // 착지 그림 잠깐 보여 주고 서 있기로
    }
    if (won && !hop && !hopQ.length) { const j = Math.abs(Math.sin(now / 220)); state = j > 0.6 ? 'j3' : j > 0.15 ? 'j2' : 'j5'; vis.y = pos + j * 0.3; } // 성공: 제자리 깡총깡총
    // --- 떨어지기 ---
    let fx = 0, fy = 0;
    if (fall) {
      const t = (now - fall.t0) / 1000;
      fx = fall.dir * Math.min(t, 0.25) * 3.2;
      fy = t < 0.15 ? Math.sin((t / 0.15) * Math.PI / 2) * 0.5 : 0.5 - (t - 0.15) ** 2 * 30;
      rot = fall.dir * Math.min(t, 0.5) * 1.1; state = 'fall'; squash = 1;
      if (t > 0.35 && !msg) msg = { text: '앗! 처음부터 다시! ❄️', t0: now };
      if (t > 1.05) { fall = null; pos = 0; vis = { x: 0, y: 0 }; }
    }
    // --- 카메라 ---
    const tx = fall ? fall.x0 : vis.x, ty = fall ? fall.y0 : vis.y;
    const k = fall ? 0.03 : pos === 0 && cam.y > 3 ? 0.12 : 0.2;
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;

    draw(now, { squash, rot, state, fx, fy });
    raf = requestAnimationFrame(frame);
  }

  function draw(now, P) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 하늘 (높이 올라갈수록 보랏빛)
    const h = Math.min(1, cam.y / 300);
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
    drawBear(g, bx, by + 2, sh * 1.25, { face: facing, squash: P.squash, rot: P.rot, state: P.state, look: 'stairs' });
    // 눈
    g.fillStyle = 'rgba(255,255,255,.8)';
    for (const f of flakes) { f.y += 0.0012 * f.s; if (f.y > 1) f.y = 0; g.beginPath(); g.arc(((f.x * W + Math.sin(now / 900 + f.y * 9) * 12) + W) % W, f.y * H, f.r, 0, 7); g.fill(); }
    // 현재 높이
    const cur = fall ? 0 : pos;
    g.font = `${Math.round(Math.min(64, sh * 0.9))}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top';
    g.lineWidth = 7; g.strokeStyle = 'rgba(20,30,60,.85)'; g.strokeText(`${cur}계단`, W / 2, 14);
    g.fillStyle = '#ffe27a'; g.fillText(`${cur}계단`, W / 2, 14); g.textBaseline = 'alphabetic';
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
    const goal = false;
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
    if (goal) {
      const bob = Math.sin(now / 300) * 4;
      g.font = `${Math.round(sh * 1.1)}px serif`; g.textAlign = 'center'; g.fillText('⭐', x, y - sh * 1.3 + bob);
      g.fillStyle = '#e53935'; g.beginPath(); g.roundRect(x - sh * 0.9, y + th * 0.25, sh * 1.8, sh * 0.45, 8); g.fill();
      g.fillStyle = '#fff'; g.font = `${Math.round(sh * 0.36)}px Jua, sans-serif`; g.fillText('GOAL!', x, y + th * 0.25 + sh * 0.35);
    }
    if (i === 0) { g.fillStyle = '#fff'; g.font = `${Math.round(sh * 0.32)}px Jua, sans-serif`; g.textAlign = 'center'; g.fillText('START', x, y + th * 0.7); }
  }

  raf = requestAnimationFrame(frame);
  return {
    start() { active = true; try { window.focus(); } catch {} },
    // 기록은 남지 않음: 끝나는 순간의 현재 높이 (떨어지는 중이면 0)
    snapshot: () => ({ score: fall ? 0 : pos, cleared: false }),
    stop() { active = false; },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey, true); },
  };
}
