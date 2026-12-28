import { pixelRatio, watchSize } from '../perf.js';
import { rng, randInt } from '../rng.js';
import { drawBear, loadBears } from '../bear.js';
loadBears(/^(st|jp|j\d|fall)/);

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
  let g = cv.getContext('2d');
  const [bl, br] = ctrl.querySelectorAll('button');

  let W = 0, H = 0, dpr = 1, sh = 50, sw = 80;
  let cache = {}; // 안 바뀌는 그림은 오프스크린 캔버스에 한 번만 그려 두고 복사 (태블릿 렉 줄이기)
  // fn 안의 그리기를 새 캔버스에 (g를 잠깐 바꿔 끼움)
  const offCv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr)); const prev = g; g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); try { fn(); } finally { g = prev; } return c; };
  const blit = (c, x, y) => g.drawImage(c, Math.round(x * dpr) / dpr, Math.round(y * dpr) / dpr, c.width / dpr, c.height / dpr);
  function layout() {
    dpr = pixelRatio();
    W = stage.clientWidth; H = stage.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
    sh = Math.max(34, Math.min(H / 10.5, 78)); sw = Math.min(sh * 1.55, W / 4.6);
    cache = {};
  }
  const ro = watchSize(stage, layout); layout();
  document.fonts?.ready.then(() => { cache = {}; }); // 글꼴(Jua) 늦게 오면 그림 다시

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
      if (t > 0.35 && !msg) msg = { text: '앗! 처음부터 다시!', t0: now };
      if (t > 1.05) { fall = null; pos = 0; vis = { x: 0, y: 0 }; }
    }
    // --- 카메라 ---
    const tx = fall ? fall.x0 : vis.x, ty = fall ? fall.y0 : vis.y;
    const k = fall ? 0.03 : pos === 0 && cam.y > 3 ? 0.12 : 0.2;
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;

    draw(now, { squash, rot, state, fx, fy });
    raf = requestAnimationFrame(frame);
  }

  // ---------- 화풍: 다크 코코아 손그림 선 + 웜 파스텔 + 색연필 그레인 (곰 캐릭터 스타일 가이드) ----------
  const INK = '#4A3222', IVORY = '#FFF6DF', CREAM = '#FCE5B4', SAND = '#E8C38E', CORAL = '#F29B8D', RED = '#E07A68', SPROUT = '#7EA653', ACORN = '#8B5A3C', DBLUE = '#7A9CC6', GOLD = '#F6C85F';
  const grain = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 96; const q = c.getContext('2d'), R = rng(11);
    for (let i = 0; i < 900; i++) { const d = R() < 0.6; q.fillStyle = d ? `rgba(74,50,34,${0.04 + R() * 0.07})` : `rgba(255,246,223,${0.08 + R() * 0.14})`; q.fillRect(R() * 96, R() * 96, 1 + R() * 1.6, 1 + R() * 1.2); }
    return g.createPattern(c, 'repeat');
  })();
  const ink = (lw) => { g.strokeStyle = INK; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); };
  const grainFill = () => { g.save(); g.clip(); g.fillStyle = grain; g.fill(); g.restore(); };
  // 먼 언덕 마을 (한 번 정해 두고 반복)
  const town = (() => { const R = rng(5), o = []; for (let i = 0; i < 7; i++) o.push({ w: 0.8 + R() * 0.5, h: 0.7 + R() * 0.6, roof: R() < 0.5 ? RED : '#C98A6B', tree: R() < 0.55 }); return o; })();
  const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };

  function moon() {
    // 달 (크림 + 코코아 선 + 볼터치 같은 무늬)
    const mr = Math.min(W, H) * 0.06, mx = W * 0.85, my = H * 0.15;
    g.fillStyle = 'rgba(255,246,223,.35)'; g.beginPath(); g.arc(mx, my, mr * 1.5, 0, 7); g.fill();
    g.fillStyle = CREAM; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill(); grainFill(); g.beginPath(); g.arc(mx, my, mr, 0, 7); ink(Math.max(2, mr * 0.07));
    g.fillStyle = 'rgba(232,195,142,.8)'; for (const [dx, dy, rr] of [[-0.3, -0.2, 0.18], [0.25, 0.25, 0.13], [0.3, -0.35, 0.09]]) { g.beginPath(); g.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, 7); g.fill(); }
  }
  function draw(now, P) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 하늘: 따뜻한 겨울 저녁 (높이 올라갈수록 라벤더 빛)
    const h = Math.round(Math.min(1, cam.y / 300) * 50) / 50;
    if (!cache.sky || cache.skyH !== h) {
      cache.skyH = h;
      cache.sky = offCv(W, H, () => {
        const sky = g.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, mix('#8FA9D0', '#9C8FC4', h)); sky.addColorStop(0.6, mix('#C9C3D8', '#C7B3D6', h)); sky.addColorStop(1, mix('#F6D3B8', '#EEC6C8', h));
        g.fillStyle = sky; g.fillRect(0, 0, W, H); g.fillStyle = grain; g.fillRect(0, 0, W, H);
        moon();
      });
    }
    g.drawImage(cache.sky, 0, 0, W, H);
    // 반짝이 별 (아이보리 십자)
    for (const s of starsBg) {
      const y = (s.y * H * 0.7 + cam.y * 3) % (H * 0.7); g.globalAlpha = 0.45 + 0.45 * Math.sin(now / 500 + s.p);
      const r = s.r * 2.4, x = s.x * W; g.fillStyle = IVORY; g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill();
    }
    g.globalAlpha = 1;
    // 먼 언덕과 마을 (시차, 캐릭터보다 얇은 색선)
    const hy = H * 0.68 + cam.y * sh * 0.25 + 40;
    if (hy < H + 200) {
      const span = 170, P = span * town.length, off = ((cam.x * sw * 0.2) % P + P) % P;
      if (!cache.back) {
        // 뒤 언덕 (위치 고정) / 집들 띠 (가로로 흐름) / 앞 눈밭 + 그레인 — 로컬 좌표 y=0 이 hy
        cache.back = offCv(W, H + 60, () => { const hy = 60; g.fillStyle = '#B9B4CF'; g.beginPath(); g.moveTo(0, hy + 40); for (let x0 = 0; x0 <= W + 60; x0 += 60) g.quadraticCurveTo(x0 - 30, hy - 30 + Math.sin(x0 * 0.013) * 18, x0, hy + 10); g.lineTo(W, H + 60); g.lineTo(0, H + 60); g.fill(); });
        const SWd = P + span + W + 20;
        cache.town = offCv(SWd, 200, () => {
          const base = 120; g.lineWidth = 2;
          for (let m = 0; m * P < SWd; m++) for (let k = 0; k < town.length; k++) {
            const t = town[k], X = k * span + 40 + m * P, bw = 54 * t.w, bh = 46 * t.h;
            if (X > SWd) continue;
            g.fillStyle = CREAM; g.beginPath(); g.roundRect(X, base - bh, bw, bh + 40, 6); g.fill(); g.strokeStyle = '#C9A57A'; g.stroke();
            g.fillStyle = t.roof; g.beginPath(); g.moveTo(X - 8, base - bh + 4); g.quadraticCurveTo(X + bw / 2, base - bh - 40 * t.h, X + bw + 8, base - bh + 4); g.closePath(); g.fill(); g.strokeStyle = '#B5604F'; g.stroke();
            g.fillStyle = IVORY; g.beginPath(); g.ellipse(X + bw / 2, base - bh - 2, bw * 0.5, 5, 0, 0, 7); g.fill(); // 지붕 눈
            g.fillStyle = '#FFD98A'; g.beginPath(); g.roundRect(X + bw / 2 - 8, base - bh * 0.6, 16, 16, 5); g.fill(); g.strokeStyle = '#C9A57A'; g.stroke();
            if (t.tree) { const tx = X + bw + 24, tb = base + 4; g.fillStyle = '#8FA86A'; g.beginPath(); g.moveTo(tx, tb - 58); g.quadraticCurveTo(tx + 6, tb - 30, tx + 20, tb); g.lineTo(tx - 20, tb); g.quadraticCurveTo(tx - 6, tb - 30, tx, tb - 58); g.fill(); g.strokeStyle = '#6F8A4E'; g.stroke(); }
          }
        });
        cache.front = offCv(W, H, () => { g.fillStyle = IVORY; g.beginPath(); g.moveTo(0, 64); for (let x0 = 0; x0 <= W + 80; x0 += 80) g.quadraticCurveTo(x0 - 40, 46, x0, 60); g.lineTo(W, H); g.lineTo(0, H); g.fill(); g.save(); g.beginPath(); g.rect(0, 46, W, H); g.clip(); g.fillStyle = grain; g.fillRect(0, 46, W, H); g.restore(); });
      }
      g.drawImage(cache.back, 0, Math.round((hy - 60) * dpr) / dpr, W, H + 60);
      const sx = (off + span) * dpr; g.drawImage(cache.town, sx, 0, W * dpr, cache.town.height, 0, Math.round((hy - 90) * dpr) / dpr, W, cache.town.height / dpr);
      blit(cache.front, 0, hy);
    }
    // 계단
    const lo = Math.max(0, Math.floor(cam.y) - 12), hi = Math.min(TOTAL, Math.ceil(cam.y) + 14);
    for (let i = hi; i >= lo; i--) drawStep(i);
    // 착지 먼지 구름 (동글동글)
    for (let q = parts.length - 1; q >= 0; q--) {
      const p = parts[q], t = (now - p.t0) / 400; if (t > 1) { parts.splice(q, 1); continue; }
      const px = SX(p.x + p.vx * t * 30), py = SY(p.y + p.vy * t * 20) - 4, rr = 3 + t * 4;
      g.globalAlpha = 1 - t; g.fillStyle = IVORY; g.beginPath(); g.arc(px, py, rr, 0, 7); g.fill(); g.strokeStyle = 'rgba(74,50,34,.6)'; g.lineWidth = 1.2; g.stroke(); g.globalAlpha = 1;
    }
    // 그림자 + 곰
    const bx = SX(vis.x + P.fx), by = SY(vis.y + P.fy);
    if (!fall) { g.fillStyle = 'rgba(74,50,34,.22)'; g.beginPath(); g.ellipse(SX(vis.x), SY(Math.floor(vis.y + 0.001)) + 2, sh * 0.42, sh * 0.1, 0, 0, 7); g.fill(); }
    const blink = now > blinkAt && now < blinkAt + 120; if (now > blinkAt + 120) blinkAt = now + 1800 + Math.random() * 2500;
    drawBear(g, bx, by + 2, sh * 1.25, { face: facing, squash: P.squash, rot: P.rot, state: P.state, look: 'stairs' });
    // 눈송이 (아이보리 동글이)
    g.fillStyle = 'rgba(255,246,223,.9)';
    for (const f of flakes) { f.y += 0.0012 * f.s; if (f.y > 1) f.y = 0; g.beginPath(); g.arc(((f.x * W + Math.sin(now / 900 + f.y * 9) * 12) + W) % W, f.y * H, f.r, 0, 7); g.fill(); }
    // 현재 높이: 아이보리 둥근 판 + 코코아 테두리
    const cur = fall ? 0 : pos, fs = Math.round(Math.min(54, sh * 0.78));
    g.font = `${fs}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!cache.hud || cache.hudN !== cur) {
      cache.hudN = cur;
      const tw = g.measureText(`${cur}계단`).width + fs * 1.1, ph = fs * 1.35;
      cache.hud = offCv(tw + 8, ph + 10, () => {
        const px0 = 3, py0 = 3; g.font = `${fs}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = 'rgba(74,50,34,.25)'; g.beginPath(); g.roundRect(px0, py0 + 4, tw, ph, ph / 2); g.fill();
        g.fillStyle = IVORY; g.beginPath(); g.roundRect(px0, py0, tw, ph, ph / 2); g.fill(); grainFill(); g.beginPath(); g.roundRect(px0, py0, tw, ph, ph / 2); ink(3);
        g.fillStyle = INK; g.fillText(`${cur}계단`, px0 + tw / 2, py0 + ph / 2 + 2);
      });
      cache.hudW = tw;
    }
    blit(cache.hud, W / 2 - cache.hudW / 2 - 3, 9); g.textBaseline = 'alphabetic';
    if (msg) {
      const t = (now - msg.t0) / 1200; if (t > 1) msg = null; else {
        g.globalAlpha = Math.min(1, (1 - t) * 3); g.font = `${Math.round(sh * 0.6)}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        const mw = g.measureText(msg.text).width + sh * 1.2, mh = sh * 0.95, mx0 = W / 2 - mw / 2, my0 = H * 0.35 - mh / 2;
        g.fillStyle = CORAL; g.beginPath(); g.roundRect(mx0, my0, mw, mh, mh / 2); g.fill(); grainFill(); g.beginPath(); g.roundRect(mx0, my0, mw, mh, mh / 2); ink(3.5);
        g.fillStyle = IVORY; g.lineWidth = 5; g.strokeStyle = INK; g.strokeText(msg.text, W / 2, H * 0.35 + 2); g.fillText(msg.text, W / 2, H * 0.35 + 2);
        g.globalAlpha = 1; g.textBaseline = 'alphabetic';
      }
    }
  }

  // 계단 한 칸: 둥근 쿠키 블록 + 크림 아이싱 + 사탕 장식
  // 계단 모양은 5가지뿐 (START, i%4) → 한 번 그려 둔 그림을 복사
  function drawStep(i) {
    const s = steps[i], x = SX(s.x), y = SY(i), w = sw * 0.98, th = sh * 0.78, pad = 8;
    if (y < -th * 2 || y > H + th * 2) return;
    const key = i === 0 ? 'S' : 'k' + (i % 4);
    if (!cache[key]) cache[key] = offCv(w + pad * 2 + 4, th * 1.1 + pad * 2 + 6, () => stepArt(i === 0 ? 0 : (i % 4) || 4, pad + w / 2, pad + th * 0.1));
    blit(cache[key], x - w / 2 - pad, y - th * 0.1 - pad);
  }
  function stepArt(i, x, y) {
    const w = sw * 0.98, th = sh * 0.78;
    const body = () => { g.beginPath(); g.roundRect(x - w / 2, y, w, th, th * 0.32); };
    g.fillStyle = 'rgba(74,50,34,.16)'; g.beginPath(); g.roundRect(x - w / 2 + 3, y + 5, w, th, th * 0.32); g.fill();
    g.fillStyle = i === 0 ? ACORN : i % 2 ? '#D9A46C' : '#CE9660'; body(); g.fill();
    g.save(); body(); g.clip();
    const sg = g.createLinearGradient(0, y + th * 0.5, 0, y + th); sg.addColorStop(0, 'rgba(160,90,50,0)'); sg.addColorStop(1, 'rgba(160,90,50,.35)'); g.fillStyle = sg; g.fillRect(x - w / 2, y, w, th);
    g.fillStyle = grain; g.fillRect(x - w / 2, y, w, th); g.restore();
    body(); ink(Math.max(2, sh * 0.05));
    // 사탕 장식 (파스텔 동글이 + 얇은 선)
    if (i > 0) {
      const cols = [CORAL, SPROUT, DBLUE, GOLD];
      for (let k = 0; k < 3; k++) { g.fillStyle = cols[(i + k) % 4]; g.beginPath(); g.arc(x - w * 0.28 + k * w * 0.28, y + th * 0.64, sh * 0.065, 0, 7); g.fill(); ink(Math.max(1, sh * 0.022)); }
    }
    // 크림 아이싱 (물결 모양)
    g.fillStyle = IVORY; g.beginPath(); g.moveTo(x - w / 2 - 1, y + th * 0.12);
    for (let k = 0; k <= 6; k++) { const px = x - w / 2 + (w * k) / 6; g.quadraticCurveTo(px - w / 12, y + th * (k % 2 ? 0.44 : 0.32), px, y + th * 0.24); }
    g.lineTo(x + w / 2 + 1, y + th * 0.12); g.quadraticCurveTo(x + w / 2 + 1, y - th * 0.1, x + w / 2 - th * 0.3, y - th * 0.1);
    g.lineTo(x - w / 2 + th * 0.3, y - th * 0.1); g.quadraticCurveTo(x - w / 2 - 1, y - th * 0.1, x - w / 2 - 1, y + th * 0.12); g.closePath(); g.fill();
    ink(Math.max(1.5, sh * 0.035));
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.roundRect(x - w * 0.3, y - th * 0.02, w * 0.22, th * 0.07, th * 0.035); g.fill();
    if (i === 0) { g.fillStyle = IVORY; g.font = `${Math.round(sh * 0.32)}px Jua, sans-serif`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = INK; g.strokeText('START', x, y + th * 0.78); g.fillText('START', x, y + th * 0.78); }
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
