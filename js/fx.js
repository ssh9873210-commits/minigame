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
// 잡음(노이즈) 소리: 철컥·딸깍·탕 같은 기계음/총소리용
let noiseBuf = null;
function noise({ dur = 0.05, vol = 0.2, when = 0, type = 'bandpass', f = 2000, f2 = 0, q = 1, attack = 0.002 } = {}) {
  if (muted) return; const a = ac(); if (!a) return;
  if (!noiseBuf || noiseBuf.sampleRate !== a.sampleRate) {
    noiseBuf = a.createBuffer(1, Math.floor(a.sampleRate * 1.2), a.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = a.currentTime + when, src = a.createBufferSource(), flt = a.createBiquadFilter(), g = a.createGain();
  src.buffer = noiseBuf; flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f, t);
  if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(flt).connect(g).connect(a.destination); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}
// 호루라기 (떨림 있는 높은 소리)
function whistle(dur = 0.5, when = 0, vol = 0.12) {
  if (muted) return; const a = ac(); if (!a) return;
  const t = a.currentTime + when, o = a.createOscillator(), lfo = a.createOscillator(), lg = a.createGain(), g = a.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(2300, t); lfo.frequency.value = 28; lg.gain.value = 90;
  lfo.connect(lg).connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + dur - 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); lfo.start(t); o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
  noise({ dur, vol: vol * 0.25, f: 2300, q: 3, when });
}
const mallet = (f, vol = 0.2, when = 0) => { tone(f, 0.35, 'sine', vol, when); tone(f * 4, 0.06, 'sine', vol * 0.25, when); tone(f * 10, 0.02, 'sine', vol * 0.08, when); };
const clap = (when = 0, vol = 0.3) => { for (let k = 0; k < 3; k++) noise({ dur: 0.02, vol: vol * 0.7, f: 1500, q: 1.2, when: when + k * 0.011 }); noise({ dur: 0.14, vol, f: 1300, q: 1, when: when + 0.033 }); };
// 카운트다운 소리 후보 (CD_STYLE 로 고름)
export const CD = {
  marimba: { name: '마림바 똑똑똑 띵!', n: (i) => mallet([523, 523, 523][i] || 523, 0.22), go: () => { [523, 659, 784, 1046].forEach((f, k) => mallet(f, 0.18, k * 0.05)); } },
  retro: { name: '오락실 삐삐삐 삐요옹', n: (i) => tone(880, 0.12, 'square', 0.07), go: () => { tone(1320, 0.12, 'square', 0.07); tone(660, 0.3, 'square', 0.06, 0.1, 1300); } },
  whistle: { name: '째깍째깍 + 호루라기', n: (i) => { noise({ dur: 0.03, vol: 0.3, f: i % 2 ? 2600 : 3400, q: 8 }); tone(i % 2 ? 1500 : 1900, 0.03, 'square', 0.04); }, go: () => whistle(0.55) },
  clap: { name: '짝 짝 짝 짝짝!', n: () => clap(0, 0.32), go: () => { clap(0, 0.32); clap(0.13, 0.36); tone(196, 0.2, 'sine', 0.3, 0, -80); } },
  pop: { name: '뽁 뽁 뽁 뾰로롱', n: (i) => tone(500 + i * 120, 0.09, 'sine', 0.22, 0, 500), go: () => { [784, 988, 1175, 1568].forEach((f, k) => tone(f, 0.16, 'sine', 0.15, k * 0.055, 200)); } },
  drum: { name: '북소리 둥둥둥 쿵-촤악 (지금 소리)', n: (i) => { tone(170, 0.28, 'sine', 0.38, 0, -120); noise({ dur: 0.03, vol: 0.14, type: 'lowpass', f: 2500, q: 0.7 }); tone(392 * ([1, 1.122, 1.26][i] || 1), 0.11, 'triangle', 0.09, 0.01); }, go: () => { tone(190, 0.35, 'sine', 0.45, 0, -140); noise({ dur: 0.04, vol: 0.2, type: 'lowpass', f: 3000, q: 0.7 }); noise({ dur: 0.55, vol: 0.13, type: 'highpass', f: 5000, q: 0.6 }); tone(330, 0.22, 'sawtooth', 0.05, 0, 900); [523, 659, 784, 1046].forEach((f) => tone(f, 0.32, 'square', 0.035, 0.1)); } },
};
export let CD_STYLE = 'marimba';
export const setCdStyle = (k) => { if (CD[k]) CD_STYLE = k; };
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
  cd: (i = 0) => CD[CD_STYLE].n(i),
  cdGo: () => CD[CD_STYLE].go(),
  // 러시안 룰렛
  rlTick: () => { noise({ dur: 0.025, vol: 0.18, f: 3200, q: 4 }); tone(1900, 0.02, 'square', 0.03); }, // 권총이 한 칸 돌 때
  rlSpin: () => { // 실린더가 촤르륵 도는 소리 (빨라졌다 느려짐)
    let t = 0; for (let i = 0; i < 9; i++) { noise({ dur: 0.018, vol: 0.16 - i * 0.008, f: 2600 + (i % 2) * 500, q: 6, when: t }); t += 0.022 + Math.abs(i - 3) * 0.006; }
  },
  rlCock: () => { // 공이치기 철-컥
    noise({ dur: 0.03, vol: 0.2, f: 2200, q: 5 }); tone(900, 0.02, 'square', 0.03);
    noise({ dur: 0.06, vol: 0.32, f: 1300, q: 3, when: 0.11 }); tone(320, 0.05, 'square', 0.05, 0.11, -80);
  },
  rlHeart: (loud = false) => { const v = loud ? 0.38 : 0.22; tone(62, 0.13, 'sine', v, 0, -12); tone(55, 0.15, 'sine', v * 0.8, 0.2, -10); }, // 두근두근
  rlDry: () => { // 딸깍 (빈 탄창)
    noise({ dur: 0.022, vol: 0.45, type: 'highpass', f: 3500, q: 1 }); tone(2600, 0.018, 'square', 0.06);
    noise({ dur: 0.05, vol: 0.09, f: 1800, q: 8, when: 0.05 });
  },
  rlShot: () => { // 탕!
    noise({ dur: 0.035, vol: 0.5, type: 'highpass', f: 2500, q: 0.7 });
    noise({ dur: 0.7, vol: 0.45, type: 'lowpass', f: 5000, f2: 260, q: 0.8 });
    tone(130, 0.35, 'sine', 0.35, 0, -85);
    noise({ dur: 0.9, vol: 0.08, type: 'lowpass', f: 900, f2: 200, q: 0.5, when: 0.12, attack: 0.05 }); // 메아리
  },
  rlWhoosh: () => { noise({ dur: 0.9, vol: 0.14, f: 400, f2: 2200, q: 1.5, attack: 0.3 }); noise({ dur: 0.9, vol: 0.12, f: 2200, f2: 500, q: 1.5, when: 0.8, attack: 0.25 }); },
  bells: () => { [1318, 1568, 1318, 1046].forEach((f, i) => tone(f, 0.25, 'sine', 0.1, i * 0.09)); },
};

export function startSnow(canvas, count = 70) {
  const ctx = canvas.getContext('2d');
  let w, h, flakes = [], raf = 0, on = true, dpr = 1; // 작은 눈송이라 고해상도로 그릴 필요 없음
  function resize() { if (!on) return; w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  resize(); window.addEventListener('resize', resize);
  for (let i = 0; i < count; i++) flakes.push({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 3, s: 0.3 + Math.random() * 0.9, d: Math.random() * 6 });
  let last = performance.now();
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - last < 30) return; // 1초에 30번이면 충분
    const dt = Math.min(50, t - last) / 16; last = t;
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,246,223,0.85)';
    for (const f of flakes) {
      f.y += f.s * dt; f.x += Math.sin(t / 1200 + f.d) * 0.3 * dt;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
    }
  }
  raf = requestAnimationFrame(loop);
  return {
    // 게임 중: 캔버스를 비우고 화면에서 빼야 태블릿이 매번 겹쳐 그리지 않음
    stop() { if (!on) return; on = false; cancelAnimationFrame(raf); canvas.style.display = 'none'; canvas.width = canvas.height = 1; },
    resume() { if (on) return; on = true; canvas.style.display = ''; resize(); last = performance.now(); raf = requestAnimationFrame(loop); },
  };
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
/** 여러 개 중 하나 고르기 (그림 카드). items: [{label, sub, img}] → 고른 번호, 취소하면 -1 */
export function choose(title, items, { icon = '🔍', msg = '' } = {}) {
  return new Promise((done) => {
    const m = document.createElement('div'); m.className = 'modal gdlg gd-choose';
    m.innerHTML = `<div class="card" role="dialog" aria-modal="true"><div class="gd-ic">${icon}</div><div class="gd-t">${title}</div>${msg ? `<div class="gd-m">${msg}</div>` : ''}
      <div class="gd-opts">${items.map((it, i) => `<button class="gd-opt" data-i="${i}">${it.img ? `<img src="${it.img}" alt="">` : ''}<b>${it.label}</b>${it.sub ? `<span>${it.sub}</span>` : ''}</button>`).join('')}</div>
      <div class="row"><button class="btn gd-no">취소</button></div></div>`;
    const close = (v) => { removeEventListener('keydown', onKey, true); m.classList.add('out'); setTimeout(() => m.remove(), 160); done(v); };
    const onKey = (e) => { if (!m.isConnected) { removeEventListener('keydown', onKey, true); return; } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(-1); } };
    m.querySelectorAll('.gd-opt').forEach((b) => (b.onclick = () => close(Number(b.dataset.i))));
    m.querySelector('.gd-no').onclick = () => close(-1);
    m.addEventListener('pointerdown', (e) => { if (e.target === m) close(-1); });
    addEventListener('keydown', onKey, true);
    document.body.appendChild(m); sfx.tap?.();
  });
}
