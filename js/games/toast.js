// 🍞 토스트집: 주문표와 똑같은 순서로 재료를 쌓아 그 주문 번호로 제출
// - 주문은 동시에 최대 4개(주문 1~4 자리), 주문마다 제한 시간. 성공 +점수 · 실패(시간 초과·잘못 제출) -점수
// - 주문 순서·내용은 시드로 정해져 모든 학생이 같음, 뒤로 갈수록 어려워짐
// - 버터 식빵·계란후라이·베이컨은 철판에 구워야 함 (다 익고 오래 두면 탐)
// - 재료 그림은 선생님이 준 재료 도감·게임 화면 그림에서 잘라 씀 (img/toast)
import { rng, randInt, shuffle } from '../rng.js';

const IMG = (n) => `img/toast/${n}.png`;
// st: 도마에 쌓일 때 두께(px, 기준 폭 200), w: 기준 폭 대비 크기
export const ING = {
  bread:   { name: '식빵',        img: 'bread',  st: 26, w: 0.92 },
  butter:  { name: '버터 식빵',   img: 'butter', st: 26, w: 0.98, cook: true },
  jam:     { name: '딸기잼',      img: 'jam',    st: 8,  w: 0.8, spread: '#D8343F' },
  sweet:   { name: '달달잼',      img: 'sweet',  st: 8,  w: 0.8, spread: '#F2B233' },
  lettuce: { name: '양상추',      img: 'lettuce',st: 18, w: 0.9 },
  cabbage: { name: '양배추',      img: 'cabbage',st: 20, w: 0.88 },
  tomato:  { name: '토마토',      img: 'tomato', st: 16, w: 0.5, two: true },
  ham:     { name: '햄',          img: 'ham',    st: 14,  w: 0.92 },
  cheese:  { name: '치즈',        img: 'cheese', st: 10,  w: 0.95 },
  egg:     { name: '계란후라이',  img: 'egg',    st: 14, w: 0.9, cook: true },
  bacon:   { name: '베이컨',      img: 'bacon',  st: 12,  w: 0.95, cook: true },
};
const COOK_MS = 3000, BURN_MS = 9000; // 다 익는 시간 · 다 익은 뒤 이만큼 지나면 탐
const SLOTS = 4, MAX_STACK = 8;
const BIN_ROWS = [['bread', 'egg', 'bacon', 'cabbage', 'lettuce'], ['tomato', 'ham', 'cheese', 'jam', 'sweet']];
const BIN = { bread: ['breads', '식빵'], egg: ['rawegg', '생달걀'], bacon: ['rawbacon', '생베이컨'] };

// ---------- 주문 만들기 (시드) ----------
const SWEET = ['jam', 'sweet'], SAVORY = ['lettuce', 'cabbage', 'tomato', 'ham', 'cheese', 'egg', 'bacon'];
export function makeOrders(seed, n = 80) {
  const r = rng(seed ^ 0x7057), out = [];
  for (let k = 0; k < n; k++) {
    const lvl = k < 3 ? 0 : k < 8 ? 1 : 2; // 앞쪽 주문일수록 쉬움
    let fill, butter;
    if (r() < (lvl === 0 ? 0.4 : 0.18)) { // 달콤 토스트: 잼 1~2겹
      fill = lvl === 0 ? [SWEET[randInt(r, 2)]] : shuffle(r, [...SWEET]).slice(0, 1 + randInt(r, 2));
      butter = r() < (lvl === 0 ? 0.2 : 0.5);
    } else {
      const pool = lvl === 0 ? ['lettuce', 'cabbage', 'tomato', 'ham', 'cheese'] : SAVORY;
      const cnt = lvl === 0 ? 1 + randInt(r, 2) : lvl === 1 ? 2 + randInt(r, 2) : 3 + randInt(r, 2);
      fill = shuffle(r, [...pool]).slice(0, cnt);
      if (lvl > 0 && r() < 0.25) fill.splice(randInt(r, fill.length + 1), 0, SWEET[randInt(r, 2)]); // 가끔 잼도 한 겹
      butter = r() < (lvl === 0 ? 0.15 : lvl === 1 ? 0.35 : 0.55);
    }
    const b = butter ? 'butter' : 'bread', layers = [b, ...fill, b];
    const cooked = layers.filter((x) => ING[x].cook).length;
    const pts = (1 + fill.length + cooked) * 100; // 재료가 많고 구울 게 많을수록 높은 점수
    const ms = 22000 + fill.length * 5000 + cooked * 3500;
    out.push({ k, layers, pts, ms });
  }
  return out;
}

// 도마 위 토스트 (아래→위) : 그림을 조금씩 위로 올려 쌓음
export function stackHTML(layers, base = 200, anim = false) {
  let y = 0, h = '';
  layers.forEach((id, i) => {
    const d = ING[id], w = base * d.w, nw = anim && i === layers.length - 1 ? ' new' : '';
    if (d.spread) {
      h += `<svg class="lay${nw}" style="bottom:${y}px;width:${w}px;margin-left:${-w / 2}px;z-index:${i + 1}" viewBox="0 0 100 34"><path d="M8 17 C6 7 22 4 34 6 C46 2 62 3 74 6 C88 5 96 12 92 19 C95 27 80 31 66 28 C56 33 40 32 30 29 C17 31 4 27 8 17Z" fill="${d.spread}" stroke="#4A3222" stroke-width="1.6" opacity=".93"/><path d="M24 12 Q40 8 56 10" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55" fill="none"/></svg>`;
    } else if (d.two) {
      h += `<img class="lay${nw}" src="${IMG(d.img)}" style="bottom:${y}px;width:${w}px;margin-left:${-w * 0.95}px;z-index:${i + 1}" alt=""><img class="lay${nw}" src="${IMG(d.img)}" style="bottom:${y + 2}px;width:${w}px;margin-left:${-w * 0.05}px;z-index:${i + 1}" alt="">`;
    } else {
      h += `<img class="lay${nw}" src="${IMG(d.img)}" style="bottom:${y}px;width:${w}px;margin-left:${-w / 2}px;z-index:${i + 1}" alt="">`;
    }
    y += d.st * (base / 200);
  });
  return h;
}

export default function create(stage, ctx) {
  const ORDERS = makeOrders(ctx.seed);
  stage.classList.add('g-toast');
  stage.innerHTML = `
    <div class="ts-rail"><div class="ts-bar"></div>${[0, 1, 2, 3].map((i) => `<div class="ts-tk empty" data-s="${i}"><div class="tk-rings"><i></i><i></i></div><div class="tk-wait">주문 ${i + 1}<small>기다리는 중…</small></div></div>`).join('')}</div>
    <div class="ts-grill-row">
      <div class="ts-grill">${[0, 1, 2, 3].map((i) => `<div class="ts-zone empty" data-z="${i}"><div class="zi"></div><div class="zl">빈 자리</div></div>`).join('')}</div>
      <button class="ts-butter" aria-label="버터 식빵 굽기"><img src="${IMG('butterdish')}" alt=""><span>버터 식빵<br>굽기</span></button>
    </div>
    <div class="ts-low">
      <div class="ts-bins">${BIN_ROWS.flat().map((id) => `<button class="ts-bin" data-i="${id}"><img src="${IMG((BIN[id] || [ING[id].img])[0])}" alt=""><span>${(BIN[id] || [0, ING[id].name])[1]}</span></button>`).join('')}</div>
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
  const stackEl = $('.ts-stack'), chipsEl = $('.ts-chips'), hintEl = $('.ts-hint'), fxEl = $('.ts-fx'), cutEl = $('.ts-cut'), comboEl = $('.ts-combo');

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
    const el = tks[s];
    el.className = 'ts-tk in';
    el.innerHTML = `<div class="tk-rings"><i></i><i></i></div><div class="tk-head">주문 ${s + 1}<span class="tk-pts">+${o.pts}</span></div>
      <div class="tk-time"><i></i><b></b></div>
      <ol class="tk-list">${o.layers.map((id) => `<li><img src="${IMG(ING[id].img)}" alt="">${ING[id].name}${ING[id].cook ? '<em>🔥</em>' : ''}</li>`).join('')}</ol>
      <button class="tk-sub" data-sub="${s}">제출 ${s + 1}</button>`;
    slots[s] = { o, t0: t, bar: el.querySelector('.tk-time i'), tx: el.querySelector('.tk-time b'), el };
    ctx.sfx.warn();
  }
  function clearSlot(s, cls) {
    const L = slots[s]; slots[s] = null;
    L.el.classList.add(cls);
    setTimeout(() => { if (slots[s]) return; L.el.className = 'ts-tk empty'; L.el.innerHTML = `<div class="tk-rings"><i></i><i></i></div><div class="tk-wait">주문 ${s + 1}<small>기다리는 중…</small></div>`; }, 450);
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
  let base = 200;
  function drawStack(anim) {
    base = Math.max(110, Math.min(280, cutEl.clientWidth * 0.8, cutEl.clientHeight * 0.85));
    stackEl.innerHTML = stackHTML(stack, base, anim);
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

  // 재료 통: 생달걀·생베이컨은 철판으로, 나머지는 도마로
  stage.querySelectorAll('.ts-bin').forEach((b) => b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (!active) return;
    const id = b.dataset.i;
    if (id === 'egg' || id === 'bacon') { if (toGrill(id)) pressFx(b); }
    else if (put(id)) pressFx(b);
  }));
  $('.ts-butter').addEventListener('pointerdown', (e) => { e.preventDefault(); if (active && toGrill('butter')) pressFx(e.currentTarget); });
  $('.ts-undo').onclick = () => { if (!active || !stack.length) return; stack.pop(); drawStack(); ctx.sfx.tap(); };
  $('.ts-trash').onclick = () => { if (!active || !stack.length) return; stack.length = 0; drawStack(); ctx.sfx.pop(); };
  stage.addEventListener('click', (e) => { const b = e.target.closest('[data-sub]'); if (b) serve(+b.dataset.sub, b); });

  function serve(s, btn) {
    if (!active) return;
    const L = slots[s];
    if (!stack.length) { bump(cutEl); return; }
    if (!L) { ctx.sfx.bad(); float(`주문 ${s + 1}은 비어 있어요`, false, btn); return; }
    if (stack.join(',') === L.o.layers.join(',')) {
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
  function toGrill(id) {
    const i = grill.indexOf(null);
    if (i < 0) { ctx.sfx.bad(); bump($('.ts-grill')); float('철판이 꽉 찼어요', false, $('.ts-grill')); return false; }
    grill[i] = { id, t0: now(), st: '' };
    const z = zones[i]; z.className = 'ts-zone';
    const raw = id === 'butter' ? `<img class="raw" src="${IMG('bread')}" alt=""><i class="pat"></i>` : `<img class="raw ${id}" src="${IMG(ING[id].img)}" alt="">`;
    z.innerHTML = `<div class="zi">${raw}<img class="ckd" src="${IMG(ING[id].img)}" alt="" style="opacity:0"></div><div class="zr"><b>0%</b><small>굽는 중</small></div><div class="zl">${ING[id].name}</div>`;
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
      if (!g) return; const z = zones[i], el = t - g.t0;
      const st = el < COOK_MS ? 'raw' : el < COOK_MS + BURN_MS ? 'ok' : 'burnt';
      const ck = z.querySelector('.ckd'), r = z.querySelector('.zr');
      if (st === 'raw') { const p = el / COOK_MS; ck.style.opacity = p.toFixed(2); r.firstChild.textContent = `${Math.floor(p * 100)}%`; r.style.setProperty('--p', `${p * 360}deg`); }
      if (st !== g.st) {
        g.st = st; z.className = 'ts-zone ' + st;
        if (st === 'ok') { ck.style.opacity = 1; r.innerHTML = '<b>✨</b><small>조리 완료!</small>'; r.style.setProperty('--p', '360deg'); ctx.sfx.good(); }
        if (st === 'burnt') { r.innerHTML = '<b>💨</b><small>탔어요!</small>'; }
      }
      if (st === 'ok') z.classList.toggle('hot', el > COOK_MS + BURN_MS - 3000);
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
  const ro = new ResizeObserver(() => drawStack()); ro.observe(cutEl);
  raf = requestAnimationFrame(frame);
  window.__toast = { ORDERS, slots, stack, grill, put, serve, toGrill, get score() { return score; } };

  return {
    start() { active = true; const t = now(); addOrder(t); nextAt = t + 4000; },
    snapshot: () => ({ score, cleared: false }),
    stop() { active = false; },
    destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
