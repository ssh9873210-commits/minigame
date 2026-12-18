// 🍞 토스트집: 주문표와 같은 토스트를 만들어 그 주문 번호로 제출 (속재료는 순서 상관없음)
// - 주문은 동시에 최대 4개(주문 1~4 자리), 주문마다 제한 시간. 성공 +점수 · 실패(시간 초과·잘못 제출) -점수
// - 주문 순서·내용은 시드로 정해져 모든 학생이 같음, 뒤로 갈수록 어려워짐
// - 식빵·달걀·베이컨은 철판으로 끌어다 놓아 굽고, 식빵이 구워지는 동안 버터를 올리면 버터 식빵 (다 익고 오래 두면 탐)
// - 재료 그림은 선생님이 준 재료 도감·게임 화면 그림에서 잘라 씀 (img/toast)
// - 미니게임 올림픽의 js/games/toast.js 를 따로 떼어 낸 단독 게임판 (main.js 가 ctx 를 넘겨줌)
import { rng, randInt, shuffle } from './rng.js?v=20261218b';

const IMG = (n) => `img/toast/${n}.png`;
// st: 도마에 쌓일 때 두께(px, 기준 폭 200), w: 기준 폭 대비 크기, ar: 그림 세로/가로 비
export const ING = {
  bread:   { name: '식빵',        img: 'bread',   st: 26, w: 0.92, ar: 0.97, bread: true },
  toast:   { name: '구운 식빵',   img: 'toasted', st: 24, w: 0.98, ar: 0.686, bread: true, cook: true },
  butter:  { name: '버터 식빵',   img: 'butter',  st: 24, w: 0.98, ar: 0.75, bread: true, cook: true },
  jam:     { name: '딸기잼',      img: 'jam',     st: 6,  spread: true },
  sweet:   { name: '달달잼',      img: 'sweet',   st: 6,  spread: true },
  lettuce: { name: '양상추',      img: 'lettuce', st: 18, w: 0.9,  ar: 0.917 },
  cabbage: { name: '양배추',      img: 'cabbage', st: 20, w: 0.88, ar: 0.739 },
  tomato:  { name: '토마토',      img: 'tomato',  st: 16, w: 0.5,  ar: 1.031, two: true },
  ham:     { name: '햄',          img: 'ham',     st: 14, w: 0.92, ar: 0.69 },
  cheese:  { name: '치즈',        img: 'cheese',  st: 10, w: 0.95, ar: 0.703 },
  egg:     { name: '계란후라이',  img: 'egg',     st: 14, w: 0.9,  ar: 0.722, cook: true },
  bacon:   { name: '베이컨',      img: 'bacon',   st: 12, w: 0.95, ar: 0.718, cook: true },
};
const BREADS = ['bread', 'toast', 'butter'];
const COOK_MS = { toast: 4000, butter: 4000, egg: 3000, bacon: 3000 }, BURN_MS = 9000; // 다 익는 시간 · 다 익은 뒤 이만큼 지나면 탐
const SLOTS = 4, MAX_STACK = 8;
// 재료 통 (6칸×2줄, 마지막 칸은 안내) · drag: 철판으로 끌어다 놓는 재료
const BINS = ['bread', 'butter', 'egg', 'bacon', 'cabbage', 'lettuce', 'tomato', 'ham', 'cheese', 'jam', 'sweet'];
const BIN = { bread: ['breads', '식빵'], butter: ['butterdish', '버터'], egg: ['rawegg', '달걀'], bacon: ['rawbacon', '베이컨'] };
const DRAG = { bread: 1, butter: 1, egg: 1, bacon: 1 };

// ---------- 주문 만들기 (시드) ----------
const SWEET = ['jam', 'sweet'], SAVORY = ['lettuce', 'cabbage', 'tomato', 'ham', 'cheese', 'egg', 'bacon'];
export function makeOrders(seed, n = 80) {
  const r = rng(seed ^ 0x7057), out = [];
  for (let k = 0; k < n; k++) {
    const lvl = k < 3 ? 0 : k < 8 ? 1 : 2; // 앞쪽 주문일수록 쉬움
    let fill;
    if (r() < (lvl === 0 ? 0.4 : 0.18)) { // 달콤 토스트: 잼 1~2겹
      fill = lvl === 0 ? [SWEET[randInt(r, 2)]] : shuffle(r, [...SWEET]).slice(0, 1 + randInt(r, 2));
    } else {
      const pool = lvl === 0 ? ['lettuce', 'cabbage', 'tomato', 'ham', 'cheese'] : SAVORY;
      const cnt = lvl === 0 ? 1 + randInt(r, 2) : lvl === 1 ? 2 + randInt(r, 2) : 3 + randInt(r, 2);
      fill = shuffle(r, [...pool]).slice(0, cnt);
      if (lvl > 0 && r() < 0.25) fill.unshift(SWEET[randInt(r, 2)]); // 가끔 잼도 한 겹 (빵 바로 위)
    }
    const q = r(), pb = [[0.6, 0.85], [0.4, 0.7], [0.25, 0.6]][lvl]; // 식빵 · 구운 식빵 · 버터 식빵 비율
    const b = q < pb[0] ? 'bread' : q < pb[1] ? 'toast' : 'butter', layers = [b, ...fill, b];
    const cooked = layers.filter((x) => ING[x].cook).length;
    const pts = (1 + fill.length) * 100; // 속재료가 많을수록 높은 점수
    const ms = 22000 + fill.length * 5000 + cooked * 3500; // 구울 게 많으면 시간은 넉넉히
    out.push({ k, layers, pts, ms });
  }
  return out;
}
// 빵은 맨 아래·맨 위가 주문과 같아야 하고, 속재료는 순서 상관없이 같은 것끼리면 성공
export function sameToast(stack, layers) {
  if (stack.length !== layers.length || stack[0] !== layers[0] || stack[stack.length - 1] !== layers[layers.length - 1]) return false;
  const a = stack.slice(1, -1).sort().join(','), b = layers.slice(1, -1).sort().join(',');
  return a === b;
}

// 도마 위 토스트 (아래→위) : 그림을 조금씩 위로 올려 쌓음
function place(layers, base) {
  const k = base / 200, out = [];
  let y = 0, prev = null;
  layers.forEach((id, i) => {
    const d = ING[id];
    if (d.spread) { // 잼: 바로 아래 빵 윗면에 맞춰 발린 그림 (빵이 아니면 구운 식빵 모양으로)
      const onBread = prev && ING[prev.id].bread, m = onBread ? prev.id : 'toast', md = ING[m];
      const w = base * md.w, h = w * md.ar;
      const y0 = onBread ? prev.y : prev ? prev.y + prev.h * 0.5 - h * 0.5 : 0;
      out.push({ id, i, x: -w / 2, y: y0 + 1.5 * k, w, h, img: `${d.img}_${md.img}` });
    } else {
      const w = base * d.w, h = w * d.ar;
      prev = { id, i, x: -w / 2, y, w, h }; out.push(prev);
    }
    y += d.st * k;
  });
  return out;
}
export function stackSize(layers, base = 200) { // 쌓은 그림의 세로 길이
  return place(layers, base).reduce((m, p) => Math.max(m, p.y + p.h), 0);
}
export function stackHTML(layers, base = 200, anim = false) {
  return place(layers, base).map((p) => {
    const d = ING[p.id], nw = anim && p.i === layers.length - 1 ? ' new' : '';
    const pos = `bottom:${p.y.toFixed(1)}px;z-index:${p.i + 1}`;
    if (d.spread) return `<img class="lay jam${nw}" src="${IMG(p.img)}" style="${pos};width:${p.w.toFixed(1)}px;margin-left:${p.x.toFixed(1)}px" alt="">`;
    if (d.two) return `<img class="lay${nw}" src="${IMG(d.img)}" style="${pos};width:${p.w}px;margin-left:${-p.w * 0.95}px" alt=""><img class="lay${nw}" src="${IMG(d.img)}" style="bottom:${p.y + 2}px;z-index:${p.i + 1};width:${p.w}px;margin-left:${-p.w * 0.05}px" alt="">`;
    return `<img class="lay${nw}" src="${IMG(d.img)}" style="${pos};width:${p.w.toFixed(1)}px;margin-left:${p.x.toFixed(1)}px" alt="">`;
  }).join('');
}
// 상자 크기에 맞게 토스트를 그림
function fitStack(box, layers, max = 280, anim = false) {
  const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
  const s200 = stackSize(layers.length ? layers : ['bread'], 200);
  const base = Math.max(40, Math.min(max, W * 0.8, H * 0.94 * 200 / s200));
  box.querySelector('.ts-stack').innerHTML = stackHTML(layers, base, anim);
}

export default function create(stage, ctx) {
  const ORDERS = makeOrders(ctx.seed);
  stage.classList.add('g-toast');
  const waitHTML = (i) => `<div class="tk-rings"><i></i><i></i></div><div class="tk-wait">주문 ${i + 1}<small>기다리는 중…</small></div>`;
  stage.innerHTML = `
    <div class="ts-rail"><div class="ts-bar"></div>${[0, 1, 2, 3].map((i) => `<div class="ts-tk empty" data-s="${i}">${waitHTML(i)}</div>`).join('')}</div>
    <div class="ts-grill">${[0, 1, 2, 3].map((i) => `<div class="ts-zone empty" data-z="${i}"><div class="zi"></div><div class="zl">빈 자리</div></div>`).join('')}</div>
    <div class="ts-low">
      <div class="ts-bins">${BINS.map((id) => `<button class="ts-bin${DRAG[id] ? ' drag' : ''}" data-i="${id}"><img src="${IMG((BIN[id] || [ING[id].img])[0])}" alt="" draggable="false"><span>${(BIN[id] || [0, ING[id].name])[1]}</span>${DRAG[id] ? '<em>🔥</em>' : ''}</button>`).join('')}
        <div class="ts-legend"><span><em>🔥</em> 표시는<br>철판으로<br>끌어다 놓기</span></div></div>
      <div class="ts-board">
        <div class="ts-cut"><div class="ts-stack"></div><div class="ts-chips"></div><div class="ts-hint">재료를 눌러 쌓아요</div></div>
        <div class="ts-side">
          <div class="ts-done">토스트 완성<br>⬇</div>
          <div class="ts-sub">${[1, 2, 3, 4].map((n) => `<button class="btn gold" data-sub="${n - 1}">${n}번 제출</button>`).join('')}</div>
          <div class="ts-tools"><button class="ts-undo">↩ 한 층 빼기</button><button class="ts-trash" aria-label="폐기통">🗑️<span>폐기통</span></button></div>
        </div>
      </div>
    </div>
    <div class="ts-combo" hidden></div>
    <div class="ts-fx"></div>`;
  const $ = (s) => stage.querySelector(s);
  const tks = [...stage.querySelectorAll('.ts-tk')], zones = [...stage.querySelectorAll('.ts-zone')];
  const chipsEl = $('.ts-chips'), hintEl = $('.ts-hint'), fxEl = $('.ts-fx'), cutEl = $('.ts-cut'), comboEl = $('.ts-combo'), grillEl = $('.ts-grill');

  let active = false, gone = false, raf = 0, score = 0, ok = 0, bad = 0, combo = 0;
  let next = 0, nextAt = 0;
  const slots = [null, null, null, null]; // 주문 자리 {o, t0, bar, tx}
  const stack = [];
  const grill = [null, null, null, null]; // {id, t0, st}

  const now = () => ctx.elapsed();
  const progress = () => ctx.setProgress(`⭐ ${score.toLocaleString()}점`);

  // ---------- 주문표 ----------
  function addOrder(t) {
    const s = slots.indexOf(null); if (s < 0) return;
    const o = ORDERS[next++ % ORDERS.length];
    const el = tks[s], b = o.layers[0];
    el.className = 'ts-tk in';
    el.innerHTML = `<div class="tk-rings"><i></i><i></i></div><div class="tk-head">주문 ${s + 1}<span class="tk-pts">+${o.pts}</span></div>
      <div class="tk-time"><i></i><b></b></div>
      <div class="tk-body"><ul class="tk-list"><li class="bb"><img src="${IMG(ING[b].img)}" alt="">${ING[b].name}<small>×2</small></li>${o.layers.slice(1, -1).map((id) => `<li><img src="${IMG(ING[id].img)}" alt="">${ING[id].name}</li>`).join('')}</ul>
      <div class="tk-pic"><div class="ts-stack"></div></div></div>
      <button class="tk-sub" data-sub="${s}">제출 ${s + 1}</button>`;
    slots[s] = { o, t0: t, bar: el.querySelector('.tk-time i'), tx: el.querySelector('.tk-time b'), el, pic: el.querySelector('.tk-pic') };
    fitStack(slots[s].pic, o.layers, 120);
    ctx.sfx.warn();
  }
  function clearSlot(s, cls) {
    const L = slots[s]; slots[s] = null;
    L.el.classList.add(cls);
    setTimeout(() => { if (slots[s]) return; L.el.className = 'ts-tk empty'; L.el.innerHTML = waitHTML(s); }, 450);
  }
  function float(text, good, anchor) {
    const f = document.createElement('div'); f.className = 'ts-float ' + (good ? 'g' : 'b'); f.textContent = text;
    const sr = stage.getBoundingClientRect(), ar = (anchor || cutEl).getBoundingClientRect();
    f.style.left = `${ar.left - sr.left + ar.width / 2}px`; f.style.top = `${ar.top - sr.top + ar.height * 0.4}px`;
    fxEl.appendChild(f); setTimeout(() => f.remove(), 1100);
  }
  function showCombo() {
    comboEl.hidden = combo < 2;
    if (combo >= 2) { comboEl.innerHTML = `<b>${combo}</b>COMBO!`; comboEl.classList.remove('pop'); void comboEl.offsetWidth; comboEl.classList.add('pop'); }
  }

  // ---------- 도마 ----------
  function drawStack(anim) {
    fitStack(cutEl, stack, 280, anim);
    chipsEl.innerHTML = stack.map((id, i) => `<span>${i + 1}. ${ING[id].name}</span>`).join('');
    hintEl.hidden = stack.length > 0;
  }
  function bump(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  function put(id) {
    if (!active) return false;
    if (stack.length >= MAX_STACK) { ctx.sfx.bad(); bump(cutEl); return false; }
    stack.push(id); drawStack(true); ctx.sfx.step(stack.length); return true;
  }
  const pressFx = (b) => { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 110); };

  // ---------- 재료 통: 누르면 도마로 · 🔥 재료는 철판으로 끌어다 놓기 ----------
  let drag = null; // {id, b, x0, y0, ghost, moved, over}
  stage.querySelectorAll('.ts-bin').forEach((b) => b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (!active || drag) return;
    const id = b.dataset.i;
    if (!DRAG[id]) { if (put(id)) pressFx(b); return; }
    pressFx(b);
    drag = { id, b, x0: e.clientX, y0: e.clientY, pid: e.pointerId, ghost: null, moved: false, over: null };
  }));
  function dropTarget(x, y) {
    const el = document.elementFromPoint(x, y);
    const z = el && el.closest('.ts-zone');
    if (z && stage.contains(z)) return z;
    if (el && el.closest('.ts-cut') && stage.contains(el)) return cutEl;
    return null;
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && dx * dx + dy * dy < 64) return;
    if (!drag.moved) {
      drag.moved = true;
      const g = document.createElement('img'); g.className = 'ts-ghost'; g.src = IMG(drag.id === 'bread' ? 'bread' : BIN[drag.id][0]); g.alt = '';
      fxEl.appendChild(g); drag.ghost = g; stage.classList.add('dragging');
    }
    const sr = stage.getBoundingClientRect();
    drag.ghost.style.left = `${e.clientX - sr.left}px`; drag.ghost.style.top = `${e.clientY - sr.top}px`;
    const t = dropTarget(e.clientX, e.clientY);
    if (t !== drag.over) { drag.over?.classList.remove('over'); drag.over = t; t?.classList.add('over'); }
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag; drag = null;
    d.ghost?.remove(); d.over?.classList.remove('over'); stage.classList.remove('dragging');
    if (!active || e.type === 'pointercancel') return;
    const t = d.moved ? dropTarget(e.clientX, e.clientY) : null;
    if (t && t.classList.contains('ts-zone')) return dropOnGrill(d.id, +t.dataset.z);
    if (d.id === 'bread' && (!d.moved || t === cutEl)) { put('bread'); return; } // 그냥 식빵은 눌러서 도마로
    const msg = d.id === 'butter' ? '굽는 식빵 위로 끌어다 놓아요' : d.id === 'bread' ? '철판에 놓으면 구워져요' : '철판으로 끌어다 놓아요';
    ctx.sfx.tap(); float(msg, false, d.moved ? grillEl : d.b);
  }
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  $('.ts-undo').onclick = () => { if (!active || !stack.length) return; stack.pop(); drawStack(); ctx.sfx.tap(); };
  $('.ts-trash').onclick = () => { if (!active || !stack.length) return; stack.length = 0; drawStack(); ctx.sfx.pop(); };
  stage.addEventListener('click', (e) => { const b = e.target.closest('[data-sub]'); if (b) serve(+b.dataset.sub, b); });

  function serve(s, btn) {
    if (!active) return;
    const L = slots[s];
    if (!stack.length) { bump(cutEl); return; }
    if (!L) { ctx.sfx.bad(); float(`주문 ${s + 1}은 비어 있어요`, false, btn); return; }
    if (sameToast(stack, L.o.layers)) {
      combo++; ok++;
      const bonus = Math.min(combo - 1, 4) * 50, got = L.o.pts + bonus;
      score += got; float(`+${got}${bonus ? ' (콤보)' : ''}`, true, L.el); ctx.sfx.good();
      clearSlot(s, 'done');
    } else {
      const pen = L.o.pts / 2; score -= pen; bad++; combo = 0;
      float(`주문과 달라요! -${pen}`, false, L.el); ctx.sfx.bad(); bump(cutEl);
      clearSlot(s, 'fail');
    }
    stack.length = 0; drawStack(); progress(); showCombo();
  }

  // ---------- 철판 ----------
  // 식빵 → 구운 식빵, 굽는 동안 버터를 올리면 → 버터 식빵, 달걀 → 계란후라이, 베이컨 → 구운 베이컨
  function dropOnGrill(src, i) {
    const z = zones[i], g = grill[i];
    if (src === 'butter') {
      if (g && g.id === 'toast' && g.st === 'raw') {
        g.id = 'butter'; z.querySelector('.zi').insertAdjacentHTML('beforeend', '<i class="pat"></i>');
        z.querySelector('.ckd').src = IMG('butter'); z.querySelector('.zl').textContent = '버터 식빵';
        ctx.sfx.pour(); return true;
      }
      ctx.sfx.bad(); bump(z); float(g && g.id === 'butter' ? '버터는 이미 올렸어요' : '굽는 중인 식빵에 올려요', false, z); return false;
    }
    if (g) { ctx.sfx.bad(); bump(z); float('빈 자리에 놓아요', false, z); return false; }
    const id = src === 'bread' ? 'toast' : src;
    grill[i] = { id, t0: now(), st: 'raw' };
    z.className = 'ts-zone raw';
    z.innerHTML = `<div class="zi"><img class="raw ${src}" src="${IMG(src === 'bread' ? 'bread' : ING[id].img)}" alt=""><img class="ckd" src="${IMG(ING[id].img)}" alt="" style="opacity:0"></div><div class="zr"><b>0%</b><small>굽는 중</small></div><div class="zl">${ING[id].name}</div>`;
    ctx.sfx.pop(); return true;
  }
  zones.forEach((z, i) => z.addEventListener('pointerdown', (e) => {
    e.preventDefault(); const g = grill[i]; if (!g || !active) return;
    if (g.st === 'raw') { ctx.sfx.bad(); bump(z); return; }
    if (g.st === 'burnt') { grill[i] = null; emptyZone(i); ctx.sfx.pop(); float('탄 건 버려요', false, z); return; }
    if (put(g.id)) { grill[i] = null; emptyZone(i); }
  }));
  function emptyZone(i) { const z = zones[i]; z.className = 'ts-zone empty'; z.innerHTML = '<div class="zi"></div><div class="zl">빈 자리</div>'; }
  function tickGrill(t) {
    grill.forEach((g, i) => {
      if (!g) return; const z = zones[i], el = t - g.t0, cm = COOK_MS[g.id];
      const st = el < cm ? 'raw' : el < cm + BURN_MS ? 'ok' : 'burnt';
      const ck = z.querySelector('.ckd'), r = z.querySelector('.zr');
      if (st === 'raw') { const p = el / cm; ck.style.opacity = p.toFixed(2); z.querySelector('.raw').style.opacity = Math.min(1, 1.6 - 1.2 * p).toFixed(2); r.firstChild.textContent = `${Math.floor(p * 100)}%`; r.style.setProperty('--p', `${p * 360}deg`); }
      if (st !== g.st) {
        g.st = st; z.className = 'ts-zone ' + st;
        if (st === 'ok') { ck.style.opacity = 1; z.querySelector('.raw').style.opacity = 0; z.querySelector('.pat')?.remove(); r.innerHTML = '<b>✨</b><small>조리 완료!</small>'; r.style.setProperty('--p', '360deg'); ctx.sfx.good(); }
        if (st === 'burnt') { r.innerHTML = '<b>💨</b><small>탔어요!</small>'; }
      }
      if (st === 'ok') z.classList.toggle('hot', el > cm + BURN_MS - 3000);
    });
  }

  // ---------- 진행 ----------
  function frame() {
    if (gone) return;
    raf = requestAnimationFrame(frame);
    if (!active) return;
    const t = now();
    const n = slots.filter(Boolean).length;
    if (n < SLOTS && (t >= nextAt || !n)) { addOrder(t); nextAt = t + Math.max(5500, 11000 - next * 300); }
    slots.forEach((L, s) => {
      if (!L) return;
      const left = 1 - (t - L.t0) / L.o.ms;
      if (left <= 0) {
        const pen = L.o.pts / 2; score -= pen; bad++; combo = 0;
        float(`시간 초과 -${pen}`, false, L.el); ctx.sfx.bad(); progress(); showCombo();
        clearSlot(s, 'fail'); return;
      }
      L.bar.style.transform = `scaleX(${left})`;
      L.bar.style.background = left > 0.5 ? '#6FA0D8' : left > 0.25 ? '#F6C85F' : '#E0503D';
      const sec = Math.ceil((L.o.ms * left) / 1000);
      if (L.tx._s !== sec) { L.tx._s = sec; L.tx.textContent = `${left < 0.25 ? '⚠ ' : ''}00:${String(sec).padStart(2, '0')}`; }
      L.el.classList.toggle('hurry', left < 0.25);
    });
    tickGrill(t);
  }

  drawStack(); progress();
  const ro = new ResizeObserver(() => { drawStack(); slots.forEach((L) => L && fitStack(L.pic, L.o.layers, 120)); });
  ro.observe(cutEl); ro.observe($('.ts-rail'));
  raf = requestAnimationFrame(frame);
  window.__toast = { ORDERS, slots, stack, grill, put, serve, dropOnGrill, get score() { return score; } };

  return {
    start() { active = true; const t = now(); addOrder(t); nextAt = t + 4000; },
    snapshot: () => ({ score, ok, bad }),
    stop() { active = false; },
    destroy() {
      gone = true; cancelAnimationFrame(raf); ro.disconnect();
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
    },
  };
}
