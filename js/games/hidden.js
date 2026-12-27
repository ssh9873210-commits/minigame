// 🔎 숨은 그림 찾기: 겨울 얼음 놀이 그림 속에 숨은 물건 10개 찾기
// - 찾으면 바로 표시, 엉뚱한 곳을 누르면 WAIT 동안 못 누름 (마구 누르기 방지)
// - 끌어서 움직이고 두 손가락·휠·버튼으로 확대. 그림은 학생마다 좌우로 뒤집힐 수 있음
import { HIDDEN, W, H, PIC } from './hiddendata.js';
import { showAnswerView } from './finder.js';

const WAIT = 2000, MAX = 5, T = HIDDEN.length;
const icon = (h) => `<svg viewBox="${-h.box - 2} ${-h.box - 2} ${h.box * 2 + 4} ${h.box * 2 + 4}" aria-hidden="true">${h.art}</svg>`;

export default function create(stage, ctx) {
  const KEY = ctx.storeKey ? ctx.storeKey + '_hid' : null; let sv = null;
  try { sv = JSON.parse((KEY && localStorage.getItem(KEY)) || 'null'); } catch {}
  if (!sv) sv = { flip: Math.random() < 0.5, found: [], at: 0, until: 0 };
  const save = () => { try { KEY && localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  const zx = (h) => sv.flip ? W - h.at[0] : h.at[0];
  let active = false, z = 1, fit = 1, px = 0, py = 0, vw = 1, vh = 1, first = true, tid = 0;

  stage.classList.add('g-hid');
  stage.innerHTML = `<div class="hd-view"><div class="hd-pic"><img src="${PIC}" alt="" draggable="false"${sv.flip ? ' style="transform:scaleX(-1)"' : ''}></div><div class="hd-zoom"><button type="button" data-z="1.5" aria-label="확대">＋</button><button type="button" data-z=".667" aria-label="축소">－</button></div><div class="hd-toast"></div></div>
    <ul class="hd-list">${HIDDEN.map((h) => `<li>${icon(h)}<span>${h.name}</span></li>`).join('')}</ul>`;
  const $ = (x) => stage.querySelector(x), view = $('.hd-view'), pic = $('.hd-pic'), toast = $('.hd-toast'), chips = [...stage.querySelectorAll('li')];

  // z: 그림 1px 이 화면 몇 px 인지, px·py: 그림 왼쪽 위의 화면 위치
  function apply() {
    const w = W * z, h = H * z; px = w <= vw ? (vw - w) / 2 : Math.min(0, Math.max(vw - w, px)); py = h <= vh ? (vh - h) / 2 : Math.min(0, Math.max(vh - h, py));
    pic.style.width = w + 'px'; pic.style.height = h + 'px'; pic.style.transform = `translate(${px}px, ${py}px)`;
  }
  function zoom(k, cx = vw / 2, cy = vh / 2) { const n = Math.max(fit, Math.min(fit * MAX, z * k)), q = n / z; px = cx - (cx - px) * q; py = cy - (cy - py) * q; z = n; apply(); }
  function layout() {
    const a = stage.clientWidth, b = stage.clientHeight; // 목록을 옆에 둘지 아래에 둘지: 그림이 더 커지는 쪽
    const tall = a < b, side = !tall && Math.min((a - 190) / W, (b - 12) / H) > Math.min((a - 16) / W, (b - 70) / H); stage.classList.toggle('side', side);
    const mx = first ? 0.5 : (vw / 2 - px) / (W * z), my = first ? 0.5 : (vh / 2 - py) / (H * z), rel = z / fit;
    vw = view.clientWidth; vh = view.clientHeight; fit = Math.min(vw / W, vh / H);
    z = first ? Math.min(Math.max(vw / W, vh / H), fit * (tall ? 2.2 : 1)) : fit * rel; px = vw / 2 - mx * W * z; py = vh / 2 - my * H * z; first = false; apply();
  }
  function ring(i, cls) { const h = HIDDEN[i], el = document.createElement('div'); el.className = 'hd-ring ' + cls; el.style.cssText = `left:${zx(h) / W * 100}%;top:${h.at[1] / H * 100}%;width:${h.hit[0] * 2.1 / W * 100}%;height:${h.hit[1] * 2.1 / H * 100}%`; pic.appendChild(el); }
  const say = (t) => { toast.textContent = t; toast.classList.add('on'); };
  function progress() { chips.forEach((c, i) => c.classList.toggle('ok', sv.found.includes(i))); ctx.setProgress(`🔎 ${sv.found.length} / ${T}`); }
  function rest() {
    const ms = Math.min(WAIT, sv.until - ctx.elapsed()); if (ms <= 0) return; view.classList.add('rest'); say('앗, 여기가 아니에요! 잠깐 쉬어요');
    clearTimeout(tid); tid = setTimeout(() => { view.classList.remove('rest'); toast.classList.remove('on'); }, ms);
  }
  const result = () => ({ score: sv.found.length, cleared: sv.found.length === T, at: sv.at });
  function tap(cx, cy) {
    if (!active || ctx.elapsed() < sv.until) return; const x = (cx - px) / z, y = (cy - py) / z; if (x < 0 || y < 0 || x > W || y > H) return;
    let hit = -1, bd = 1e9; HIDDEN.forEach((h, i) => { const dx = Math.abs(x - zx(h)), dy = Math.abs(y - h.at[1]), d = Math.hypot(dx, dy); if ((Math.hypot(dx / h.hit[0], dy / h.hit[1]) <= 1.05 || d * z < 15) && d < bd) { bd = d; hit = i; } });
    if (hit >= 0) {
      if (sv.found.includes(hit)) return; sv.found.push(hit); sv.at = Math.round(ctx.elapsed()); save(); ring(hit, 'ok'); progress(); ctx.sfx.good();
      if (sv.found.length === T) { active = false; ctx.finish(result()); } return;
    }
    const el = document.createElement('div'); el.className = 'hd-x'; el.textContent = '✕'; el.style.cssText = `left:${x / W * 100}%;top:${y / H * 100}%`; pic.appendChild(el); setTimeout(() => el.remove(), 900);
    sv.until = ctx.elapsed() + WAIT; save(); ctx.sfx.bad(); rest();
  }
  // ---------- 톡 누르기 · 끌기 · 두 손가락 확대 ----------
  const pts = new Map(); let moved = false, gap = 0;
  const pos = (e) => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  view.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.hd-zoom')) return; e.preventDefault(); if (!pts.size) moved = false; pts.set(e.pointerId, [...pos(e), ...pos(e)]); try { view.setPointerCapture(e.pointerId); } catch {}
    if (pts.size === 2) { moved = true; const [a, b] = [...pts.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  view.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return; const [x, y] = pos(e), dx = x - p[0], dy = y - p[1];
    if (pts.size === 1) { if (!moved && Math.hypot(x - p[2], y - p[3]) < 9) return; moved = true; px += dx; py += dy; p[0] = x; p[1] = y; apply(); return; }
    p[0] = x; p[1] = y; const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); px += dx / 2; py += dy / 2; if (gap > 0) zoom(g / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = g;
  });
  view.addEventListener('pointerup', (e) => { const p = pts.get(e.pointerId); if (!p) return; pts.delete(e.pointerId); if (!moved) tap(p[2], p[3]); });
  view.addEventListener('pointercancel', (e) => pts.delete(e.pointerId));
  view.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, ...pos(e)); }, { passive: false });
  $('.hd-zoom').onclick = (e) => { const b = e.target.closest('button'); if (b) zoom(Number(b.dataset.z)); };

  const ro = new ResizeObserver(layout); ro.observe(stage); layout(); sv.found.forEach((i) => ring(i, 'ok')); progress();
  window.__hid = { sv, tap, HIDDEN, screen: (i) => { const r = view.getBoundingClientRect(); return [r.left + px + zx(HIDDEN[i]) * z, r.top + py + HIDDEN[i].at[1] * z]; } };
  return {
    start() { active = true; save(); if (sv.found.length === T) { ctx.finish(result()); return; } if (sv.until > ctx.elapsed()) rest(); },
    snapshot: () => { HIDDEN.forEach((h, i) => { if (!sv.found.includes(i)) ring(i, 'miss'); }); z = fit; apply(); return { ...result(), reviewMs: 3500 }; }, // 시간이 끝나면 못 찾은 곳을 보여 줌
    stop() { active = false; },
    destroy() { clearTimeout(tid); ro.disconnect(); },
  };
}

/** 정답 공개 (선생님 화면) */
export function showKey() {
  showAnswerView({ P: { w: W, h: H, a: PIC, b: PIC, zones: HIDDEN.map((h) => ({ name: h.name, x: h.at[0] / W, y: h.at[1] / H, rx: h.hit[0] * 1.05 / W, ry: h.hit[1] * 1.05 / H })) }, both: false, title: '🔎 숨은 그림 찾기 정답' });
}
