// 효과: 눈 내리는 배경, 폭죽(컨페티), 효과음(WebAudio, 파일 없음)
let actx = null;
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
let muted = ls.get('mg_muted') === '1';
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; ls.set('mg_muted', muted ? '1' : '0'); return muted; }
function ac() {
  if (!actx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
document.addEventListener('pointerdown', () => ac(), { once: true });
function tone(freq, dur = 0.12, type = 'sine', vol = 0.15, when = 0, slide = 0) {
  if (muted) return; const a = ac(); if (!a) return;
  const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  tap: () => tone(660, 0.06, 'triangle', 0.12),
  pop: () => { tone(520, 0.08, 'sine', 0.18, 0, 400); },
  good: () => { tone(784, 0.1, 'triangle', 0.16); tone(1175, 0.16, 'triangle', 0.14, 0.07); },
  bad: () => { tone(200, 0.18, 'sawtooth', 0.08, 0, -80); },
  step: (i = 0) => tone(440 + (i % 8) * 40, 0.05, 'square', 0.05),
  fall: () => tone(500, 0.6, 'triangle', 0.15, 0, -420),
  pour: () => { for (let i = 0; i < 6; i++) tone(300 + Math.random() * 500, 0.05, 'sine', 0.05, i * 0.05); },
  count: () => tone(523, 0.15, 'square', 0.08),
  go: () => { tone(784, 0.25, 'square', 0.09); tone(1046, 0.3, 'square', 0.07, 0.05); },
  win: () => { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.14, i * 0.11)); },
  bang: () => { tone(900, 0.07, 'square', 0.07, 0, -700); tone(160, 0.12, 'sawtooth', 0.06, 0.01, -90); },
  boom: () => { tone(140, 0.45, 'sawtooth', 0.1, 0, -100); tone(70, 0.5, 'sine', 0.18, 0.02, -30); },
  warn: () => tone(1320, 0.05, 'square', 0.035),
  bells: () => { [1318, 1568, 1318, 1046].forEach((f, i) => tone(f, 0.25, 'sine', 0.1, i * 0.09)); },
};

export function startSnow(canvas, count = 70) {
  const ctx = canvas.getContext('2d');
  let w, h, flakes = [], raf, dpr = Math.min(2, window.devicePixelRatio || 1);
  function resize() { w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  resize(); window.addEventListener('resize', resize);
  for (let i = 0; i < count; i++) flakes.push({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 3, s: 0.3 + Math.random() * 0.9, d: Math.random() * 6 });
  let last = performance.now();
  function loop(t) {
    const dt = Math.min(50, t - last) / 16; last = t;
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,246,223,0.85)';
    for (const f of flakes) {
      f.y += f.s * dt; f.x += Math.sin(t / 1200 + f.d) * 0.3 * dt;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
    }
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
  return { stop() { cancelAnimationFrame(raf); ctx.clearRect(0, 0, w, h); }, resume() { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); } };
}

export function confetti(n = 120, x = 0.5, y = 0.4) {
  const c = document.createElement('canvas');
  c.className = 'fx-confetti'; document.body.appendChild(c);
  const ctx = c.getContext('2d'); const W = c.width = innerWidth, H = c.height = innerHeight;
  const cols = ['#e53935', '#43a047', '#fdd835', '#ffffff', '#1e88e5', '#f06292'];
  const ps = Array.from({ length: n }, () => ({ x: W * x, y: H * y, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, c: cols[Math.floor(Math.random() * cols.length)], s: 5 + Math.random() * 7 }));
  let t0 = performance.now();
  (function loop(t) {
    ctx.clearRect(0, 0, W, H);
    for (const p of ps) { p.vy += 0.45; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    if (t - t0 < 2800) requestAnimationFrame(loop); else c.remove();
  })(t0);
}

export function burst(el, x, y, color = '#ffd54f', n = 10) {
  // DOM 파티클 (버튼 누를 때)
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i'); s.className = 'fx-spark';
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.5, d = 30 + Math.random() * 30;
    s.style.left = x + 'px'; s.style.top = y + 'px'; s.style.background = color;
    s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d + 'px');
    el.appendChild(s); setTimeout(() => s.remove(), 600);
  }
}

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * 게임 화면 위에 뜨는 안내 창 (브라우저 기본 confirm/alert 대신)
 * ask(제목, 설명, { ok, cancel, icon, danger }) → Promise<boolean>
 * cancel: false 이면 확인 버튼만 (알림 창)
 */
export function ask(title, msg = '', { ok = '확인', cancel = '취소', icon = '🐻', danger = false, cls = '' } = {}) {
  return new Promise((done) => {
    const m = document.createElement('div'); m.className = 'modal gdlg' + (cls ? ' ' + cls : '');
    m.innerHTML = `<div class="card" role="dialog" aria-modal="true">
      <div class="gd-ic">${icon}</div><div class="gd-t">${title}</div>${msg ? `<div class="gd-m">${msg}</div>` : ''}
      <div class="row">${cancel === false ? '' : `<button class="btn gd-no">${cancel}</button>`}<button class="btn ${danger ? '' : 'green'} gd-ok">${ok}</button></div></div>`;
    const close = (v) => { removeEventListener('keydown', onKey, true); m.classList.add('out'); setTimeout(() => m.remove(), 160); done(v); };
    const onKey = (e) => { if (!m.isConnected) { removeEventListener('keydown', onKey, true); return; } if (e.key !== 'Tab') e.stopPropagation(); // 창이 떠 있는 동안 게임은 키를 받지 않음
      if (e.key === 'Escape') { e.preventDefault(); close(false); } else if (e.key === 'Enter') { e.preventDefault(); close(true); } };
    m.querySelector('.gd-ok').onclick = () => close(true);
    const no = m.querySelector('.gd-no'); if (no) no.onclick = () => close(false);
    m.addEventListener('pointerdown', (e) => { if (e.target === m && cancel !== false) close(false); });
    addEventListener('keydown', onKey, true);
    document.body.appendChild(m); sfx.tap?.();
    setTimeout(() => m.querySelector('.gd-ok').focus(), 30);
  });
}
export const notice = (title, msg, opt = {}) => ask(title, msg, { cancel: false, ...opt });
