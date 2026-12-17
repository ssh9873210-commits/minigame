// 효과음(WebAudio, 파일 없음) · 폭죽 · 소리 끄기
let actx = null;
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
let muted = ls.get('toast_muted') === '1';
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; ls.set('toast_muted', muted ? '1' : '0'); return muted; }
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
  pour: () => { for (let i = 0; i < 6; i++) tone(300 + Math.random() * 500, 0.05, 'sine', 0.05, i * 0.05); },
  count: () => tone(523, 0.15, 'square', 0.08),
  go: () => { tone(784, 0.25, 'square', 0.09); tone(1046, 0.3, 'square', 0.07, 0.05); },
  win: () => { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.14, i * 0.11)); },
  warn: () => tone(1320, 0.05, 'square', 0.035),
  bells: () => { [1318, 1568, 1318, 1046].forEach((f, i) => tone(f, 0.25, 'sine', 0.1, i * 0.09)); },
};
export function confetti(n = 120, x = 0.5, y = 0.4) {
  const c = document.createElement('canvas');
  c.className = 'fx-confetti'; document.body.appendChild(c);
  const ctx = c.getContext('2d'); const W = c.width = innerWidth, H = c.height = innerHeight;
  const cols = ['#E07A68', '#A9C77E', '#F6C85F', '#FFF6DF', '#9FBCE0', '#F29B8D'];
  const ps = Array.from({ length: n }, () => ({ x: W * x, y: H * y, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, c: cols[Math.floor(Math.random() * cols.length)], s: 5 + Math.random() * 7 }));
  const t0 = performance.now();
  (function loop(t) {
    ctx.clearRect(0, 0, W, H);
    for (const p of ps) { p.vy += 0.45; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    if (t - t0 < 2800) requestAnimationFrame(loop); else c.remove();
  })(t0);
}
