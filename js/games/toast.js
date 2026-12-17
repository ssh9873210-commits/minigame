// 🍞 토스트집: 주문표와 똑같은 토스트를 쌓아서 제출
// - 주문은 동시에 최대 4개, 주문마다 제한 시간. 성공하면 +점수, 시간이 지나면 -점수
// - 주문 순서·내용은 시드로 정해져 모든 학생이 같음
// - 버터 식빵·계란후라이·베이컨은 팬에 구워야 함 (너무 오래 두면 탐)
import { rng, randInt, shuffle } from '../rng.js';

const INK = '#4A3222';
// 재료: h = 옆에서 본 두께, wx = 빵보다 삐져나오는 폭
export const ING = {
  bread:  { name: '식빵',       h: 24, wx: 0 },
  butter: { name: '버터 식빵',  h: 24, wx: 0, cook: true },
  jam:    { name: '딸기잼',     h: 9,  wx: -10 },
  sweet:  { name: '달달잼',     h: 9,  wx: -10 },
  lettuce:{ name: '양상추',     h: 12, wx: 16 },
  cabbage:{ name: '양배추',     h: 13, wx: 6 },
  tomato: { name: '토마토',     h: 11, wx: 4 },
  ham:    { name: '햄',         h: 9,  wx: 10 },
  cheese: { name: '치즈',       h: 7,  wx: 8 },
  egg:    { name: '계란후라이', h: 13, wx: 12, cook: true },
  bacon:  { name: '베이컨',     h: 9,  wx: 14, cook: true },
};
const COOK_MS = 3000, BURN_MS = 9000; // 다 익는 시간 · 다 익은 뒤 이만큼 지나면 탐
const MAX_ORDERS = 4, MAX_STACK = 9;

// ---------- 그림 (옆에서 본 모습, 곰 캐릭터 화풍: 코코아 선 + 웜 파스텔) ----------
// 위쪽 y 에서 시작해 h 만큼 아래로. state: 'raw' 굽는 중 · 'ok' · 'burnt'
function layer(id, cx, y, w, state = 'ok') {
  const d = ING[id], h = d.h, W = w + d.wx * 2, x = cx - W / 2, burnt = state === 'burnt', raw = state === 'raw';
  const S = `stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"`;
  const B = (c) => (burnt ? '#5B3B2A' : c);
  switch (id) {
    case 'bread': case 'butter': {
      const toasted = id === 'butter' && !raw;
      let s = `<rect x="${x}" y="${y}" width="${W}" height="${h}" rx="9" fill="${B(toasted ? '#C9853F' : '#D9A262')}" ${S}/>`
        + `<rect x="${x + 5}" y="${y + 4}" width="${W - 10}" height="${h - 9}" rx="6" fill="${B(toasted ? '#F2BE66' : '#FCE5B4')}"/>`;
      if (toasted && !burnt) for (let k = 1; k < 5; k++) s += `<path d="M${x + (W * k) / 5 - 6} ${y + h - 6} l12 -12" stroke="#C47A35" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;
      if (id === 'butter' && raw) s += `<rect x="${cx - 13}" y="${y - 7}" width="26" height="9" rx="3" fill="#FFE58A" ${S}/>`;
      return s;
    }
    case 'jam': case 'sweet': {
      const c = id === 'jam' ? '#E0505E' : '#F2A23A', hi = id === 'jam' ? '#F3909A' : '#FFD27A';
      const drip = (dx) => `<path d="M${dx - 5} ${y + h - 1} q0 9 5 9 q5 0 5 -9z" fill="${B(c)}" ${S}/>`;
      return drip(x + W * 0.3) + drip(x + W * 0.72) + `<rect x="${x}" y="${y}" width="${W}" height="${h}" rx="4.5" fill="${B(c)}" ${S}/>`
        + `<rect x="${x + 8}" y="${y + 2}" width="${W * 0.3}" height="2.5" rx="1.2" fill="${hi}" opacity=".9"/>`;
    }
    case 'lettuce': {
      let p = `M${x} ${y + h * 0.5}`;
      const n = 9; for (let k = 0; k < n; k++) { const x0 = x + (W * k) / n, x1 = x + (W * (k + 1)) / n; p += ` Q${(x0 + x1) / 2} ${y - 4} ${x1} ${y + h * 0.5}`; }
      for (let k = n; k > 0; k--) { const x0 = x + (W * k) / n, x1 = x + (W * (k - 1)) / n; p += ` Q${(x0 + x1) / 2} ${y + h + 3} ${x1} ${y + h * 0.5}`; }
      return `<path d="${p}Z" fill="${B(raw ? '#B5D98F' : '#86BF5A')}" ${S}/><path d="M${x + 12} ${y + h * 0.5} H${x + W - 12}" stroke="#C9E7A6" stroke-width="2" stroke-dasharray="10 8"/>`;
    }
    case 'cabbage': {
      let s = `<rect x="${x}" y="${y}" width="${W}" height="${h}" rx="6" fill="${B('#DCEDB0')}" ${S}/>`;
      for (let k = 0; k < 7; k++) { const xx = x + 10 + ((W - 20) * k) / 6; s += `<path d="M${xx - 7} ${y + 4 + (k % 2) * 4} q7 -3 14 0" stroke="#9DBF6C" stroke-width="2" fill="none" stroke-linecap="round"/>`; }
      return s;
    }
    case 'tomato': {
      let s = ''; const n = 3, sw = W / n;
      for (let k = 0; k < n; k++) {
        const sx = x + k * sw;
        s += `<rect x="${sx + 1}" y="${y}" width="${sw - 2}" height="${h}" rx="${h / 2}" fill="${B('#E5533F')}" ${S}/>`
          + `<ellipse cx="${sx + sw / 2 - 8}" cy="${y + h / 2}" rx="3" ry="2" fill="#FFD3A8"/><ellipse cx="${sx + sw / 2 + 8}" cy="${y + h / 2}" rx="3" ry="2" fill="#FFD3A8"/>`;
      }
      return s;
    }
    case 'ham':
      return `<rect x="${x}" y="${y}" width="${W}" height="${h}" rx="4.5" fill="${B('#F4A6A2')}" ${S}/><path d="M${x + 10} ${y + h / 2} H${x + W - 10}" stroke="#FBD0CC" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'cheese':
      return `<path d="M${x} ${y} H${x + W} V${y + h} L${x + W - 4} ${y + h + 9} L${x + W - 16} ${y + h} H${x + 16} L${x + 6} ${y + h + 9} L${x} ${y + h} Z" fill="${B('#F8CF4B')}" ${S}/><circle cx="${cx + 18}" cy="${y + 3.5}" r="1.8" fill="#E2AE2C"/><circle cx="${cx - 26}" cy="${y + 3.5}" r="1.5" fill="#E2AE2C"/>`;
    case 'egg': {
      const yolk = raw ? '#FFD86B' : '#F8B93A', white = raw ? 'rgba(255,255,255,.75)' : '#FFFDF5';
      return `<path d="M${x + 4} ${y + h} Q${x - 4} ${y + 2} ${x + W * 0.25} ${y + 2} Q${cx} ${y - 2} ${x + W * 0.75} ${y + 2} Q${x + W + 4} ${y + 2} ${x + W - 4} ${y + h} Z" fill="${B(white)}" ${S}/>`
        + `<ellipse cx="${cx}" cy="${y + h * 0.5}" rx="17" ry="${h * 0.42}" fill="${B(yolk)}" ${S}/><ellipse cx="${cx - 6}" cy="${y + h * 0.35}" rx="4" ry="1.6" fill="#fff" opacity="${burnt ? 0 : 0.75}"/>`;
    }
    case 'bacon': {
      let p = `M${x} ${y + 3}`; const n = 6;
      for (let k = 0; k < n; k++) p += ` q${W / n / 2} ${k % 2 ? 5 : -5} ${W / n} 0`;
      p += ` v${h - 3}`;
      for (let k = 0; k < n; k++) p += ` q-${W / n / 2} ${k % 2 ? -5 : 5} -${W / n} 0`;
      const c = raw ? '#F0A39A' : '#C8553D', f = raw ? '#FFE3DD' : '#F6C3A8';
      return `<path d="${p}Z" fill="${B(c)}" ${S}/><path d="M${x + 6} ${y + h / 2 + 1.5} H${x + W - 6}" stroke="${burnt ? '#7a5a48' : f}" stroke-width="2.4" stroke-dasharray="14 7" stroke-linecap="round"/>`;
    }
  }
  return '';
}
// 쌓은 토스트 (아래→위 순서의 배열) 전체 SVG
export function stackSVG(layers, { w = 150, plate = true, empty = '', pad = 34 } = {}) {
  const gap = 1, tot = layers.reduce((s, id) => s + ING[id].h + gap, 0);
  const H = Math.max(tot + 30, 60), VW = w + pad * 2, base = H - (plate ? 16 : 6);
  let y = base, g = '';
  if (plate) g += `<ellipse cx="${VW / 2}" cy="${base + 6}" rx="${VW / 2 - 6}" ry="9" fill="#FFF6DF" stroke="${INK}" stroke-width="2.4"/><ellipse cx="${VW / 2}" cy="${base + 4}" rx="${VW / 2 - 26}" ry="4" fill="#E8D5B5"/>`;
  for (const id of layers) { y -= ING[id].h + gap; g += layer(id, VW / 2, y, w); }
  if (!layers.length && empty) g += `<text x="${VW / 2}" y="${base - 14}" text-anchor="middle" font-size="16" fill="#A88B6E">${empty}</text>`;
  return `<svg viewBox="0 ${Math.min(0, y - 14)} ${VW} ${H - Math.min(0, y - 14)}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${g}</svg>`;
}
const iconSVG = (id, state) => { const h = ING[id].h; return `<svg viewBox="0 ${-6 - (24 - h) / 2} 112 ${h + 14 + (24 - h)}" aria-hidden="true">${layer(id, 56, 0, 80, state)}</svg>`; };

// ---------- 주문 만들기 (시드) ----------
const SWEET = ['jam', 'sweet'], SAVORY = ['lettuce', 'cabbage', 'tomato', 'ham', 'cheese', 'egg', 'bacon'];
export function makeOrders(seed, n = 60) {
  const r = rng(seed ^ 0x7057), out = [];
  for (let k = 0; k < n; k++) {
    const lvl = k < 3 ? 0 : k < 8 ? 1 : 2; // 앞쪽 주문일수록 쉬움
    let fill, butter;
    if (r() < (lvl === 0 ? 0.45 : 0.22)) { // 달콤 토스트: 잼 1~2겹
      fill = lvl === 0 ? [SWEET[randInt(r, 2)]] : shuffle(r, [...SWEET]).slice(0, 1 + randInt(r, 2));
      butter = r() < (lvl === 0 ? 0.2 : 0.5);
    } else { // 든든 토스트
      const pool = lvl === 0 ? ['lettuce', 'cabbage', 'tomato', 'ham', 'cheese'] : SAVORY;
      const cnt = lvl === 0 ? 1 + randInt(r, 2) : lvl === 1 ? 2 + randInt(r, 2) : 3 + randInt(r, 3);
      fill = shuffle(r, [...pool]).slice(0, cnt);
      butter = r() < (lvl === 0 ? 0.15 : lvl === 1 ? 0.35 : 0.55);
    }
    const b = butter ? 'butter' : 'bread', layers = [b, ...fill, b];
    const cooked = layers.filter((x) => ING[x].cook).length;
    const pts = 1 + fill.length + cooked; // 재료가 많고 구울 게 많을수록 높은 점수
    const ms = 20000 + fill.length * 5000 + cooked * 3500;
    out.push({ k, layers, pts, ms, name: toastName(fill, butter) });
  }
  return out;
}
function toastName(fill, butter) {
  const has = (x) => fill.includes(x);
  let n = fill.every((x) => SWEET.includes(x)) ? (fill.length > 1 ? '듬뿍 잼' : has('jam') ? '딸기잼' : '달달잼')
    : has('bacon') && has('egg') ? '베이컨에그' : has('bacon') ? '베이컨' : has('egg') ? '에그' : has('ham') && has('cheese') ? '햄치즈' : has('ham') ? '햄' : has('cheese') ? '치즈' : '야채';
  return `${butter ? '버터 ' : ''}${n} 토스트`;
}

export default function create(stage, ctx) {
  const ORDERS = makeOrders(ctx.seed);
  stage.classList.add('g-toast');
  stage.innerHTML = `
    <div class="ts-orders"></div>
    <div class="ts-mid">
      <div class="ts-pan"><div class="ts-ptitle">🍳 팬 (누르면 꺼내요)</div><div class="ts-slots"></div>
        <div class="ts-cookbtns">
          <button data-c="butter">${iconSVG('butter', 'raw')}<span>버터 식빵</span></button>
          <button data-c="egg">${iconSVG('egg', 'raw')}<span>계란</span></button>
          <button data-c="bacon">${iconSVG('bacon', 'raw')}<span>베이컨</span></button>
        </div></div>
      <div class="ts-plate"><div class="ts-stack"></div></div>
      <div class="ts-acts">
        <button class="btn green ts-serve">🛎️ 제출!</button>
        <button class="btn gold ts-undo">↩ 한 층 빼기</button>
        <button class="btn ts-trash">🗑️ 다 버리기</button>
      </div>
    </div>
    <div class="ts-shelf">${['bread', 'jam', 'sweet', 'lettuce', 'cabbage', 'tomato', 'ham', 'cheese'].map((id) => `<button data-i="${id}">${iconSVG(id)}<span>${ING[id].name}</span></button>`).join('')}</div>
    <div class="ts-fx"></div>`;
  const $ = (s) => stage.querySelector(s);
  const ordersEl = $('.ts-orders'), slotsEl = $('.ts-slots'), stackEl = $('.ts-stack'), fxEl = $('.ts-fx'), plateEl = $('.ts-plate');

  let active = false, gone = false, raf = 0, score = 0, served = 0, missed = 0;
  let next = 0, nextAt = 0; // 다음 주문 번호 · 나올 시각
  const live = []; // 지금 들어와 있는 주문 {o, t0, el, bar}
  const stack = [];
  const pan = [null, null, null]; // {id, t0}

  const now = () => ctx.elapsed();
  const progress = () => ctx.setProgress(`⭐ ${score}점`);

  // ---------- 주문표 ----------
  function addOrder(t) {
    const o = ORDERS[next++ % ORDERS.length];
    const el = document.createElement('div'); el.className = 'ts-ticket in';
    el.innerHTML = `<div class="tk-head"><b>${o.name}</b><span class="tk-pts">+${o.pts}</span></div>
      <div class="tk-body"><div class="tk-pic">${stackSVG(o.layers, { w: 110, plate: false, pad: 14 })}</div>
      <ol class="tk-list">${[...o.layers].reverse().map((id) => `<li class="${ING[id].cook ? 'ck' : ''}">${ING[id].name}${ING[id].cook ? ' 🔥' : ''}</li>`).join('')}</ol></div>
      <div class="tk-bar"><i></i></div>`;
    ordersEl.appendChild(el);
    live.push({ o, t0: t, el, bar: el.querySelector('.tk-bar i') });
    ctx.sfx.warn();
  }
  function removeOrder(L, cls) {
    live.splice(live.indexOf(L), 1);
    L.el.classList.add(cls);
    setTimeout(() => L.el.remove(), 450);
  }
  function float(text, good, anchor) {
    const f = document.createElement('div'); f.className = 'ts-float ' + (good ? 'g' : 'b'); f.textContent = text;
    const sr = stage.getBoundingClientRect(), ar = (anchor || plateEl).getBoundingClientRect();
    f.style.left = `${ar.left - sr.left + ar.width / 2}px`; f.style.top = `${ar.top - sr.top + ar.height * 0.35}px`;
    fxEl.appendChild(f); setTimeout(() => f.remove(), 1100);
  }

  // ---------- 접시 ----------
  function drawStack() { stackEl.innerHTML = stackSVG(stack, { w: 150, empty: '재료를 눌러 쌓아요' }); }
  function put(id) {
    if (!active) return false;
    if (stack.length >= MAX_STACK) { ctx.sfx.bad(); bump(plateEl); return false; }
    stack.push(id); drawStack(); ctx.sfx.step(stack.length); return true;
  }
  function bump(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

  stage.querySelectorAll('.ts-shelf button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (put(b.dataset.i)) pressFx(b); }));
  $('.ts-undo').onclick = () => { if (!active || !stack.length) return; stack.pop(); drawStack(); ctx.sfx.tap(); };
  $('.ts-trash').onclick = () => { if (!active || !stack.length) return; stack.length = 0; drawStack(); ctx.sfx.pop(); };
  $('.ts-serve').onclick = serve;
  function pressFx(b) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 110); }

  function serve() {
    if (!active) return;
    if (!stack.length) { bump(plateEl); return; }
    const key = stack.join(',');
    const match = live.filter((L) => L.o.layers.join(',') === key).sort((a, b) => (a.t0 + a.o.ms) - (b.t0 + b.o.ms))[0];
    if (match) {
      score += match.o.pts; served++;
      float(`+${match.o.pts}`, true, match.el); ctx.sfx.good();
      removeOrder(match, 'done');
    } else {
      score -= 1; float('주문과 달라요! -1', false); ctx.sfx.bad(); bump(plateEl);
    }
    stack.length = 0; drawStack(); progress();
  }

  // ---------- 팬 ----------
  stage.querySelectorAll('.ts-cookbtns button').forEach((b) => b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (!active) return;
    const i = pan.indexOf(null);
    if (i < 0) { ctx.sfx.bad(); bump(slotsEl); return; }
    pan[i] = { id: b.dataset.c, t0: now() }; pressFx(b); ctx.sfx.pop(); drawPan(true);
  }));
  slotsEl.addEventListener('pointerdown', (e) => {
    const s = e.target.closest('.ts-slot'); if (!s || !active) return; e.preventDefault();
    const i = +s.dataset.s, p = pan[i]; if (!p) return;
    const st = panState(p);
    if (st === 'raw') { ctx.sfx.bad(); bump(s); return; }
    if (st === 'burnt') { pan[i] = null; ctx.sfx.pop(); float('앗, 탔어요!', false, s); drawPan(true); return; }
    if (put(p.id)) { pan[i] = null; drawPan(true); }
  });
  const panState = (p) => { const t = now() - p.t0; return t < COOK_MS ? 'raw' : t < COOK_MS + BURN_MS ? 'ok' : 'burnt'; };
  let panSig = '';
  function drawPan(force) {
    const sig = pan.map((p) => (p ? p.id + panState(p) : '-')).join('|');
    if (sig !== panSig || force) {
      panSig = sig;
      slotsEl.innerHTML = pan.map((p, i) => {
        if (!p) return `<div class="ts-slot empty" data-s="${i}"><span>빈 자리</span></div>`;
        const st = panState(p);
        return `<div class="ts-slot ${st}" data-s="${i}"><div class="ring"></div>${iconSVG(p.id, st)}<span>${st === 'raw' ? '굽는 중…' : st === 'ok' ? '다 익었어요!' : '탔어요 (눌러서 버리기)'}</span></div>`;
      }).join('');
    }
    // 굽기 진행 링 · 타기 직전 경고
    pan.forEach((p, i) => {
      if (!p) return; const el = slotsEl.children[i], ring = el && el.firstElementChild; if (!ring) return;
      const t = now() - p.t0;
      if (t < COOK_MS) ring.style.setProperty('--p', (t / COOK_MS) * 360 + 'deg');
      else if (t < COOK_MS + BURN_MS) { ring.style.setProperty('--p', '360deg'); el.classList.toggle('hot', t > COOK_MS + BURN_MS - 3000); }
    });
  }

  // ---------- 진행 ----------
  function frame() {
    if (gone) return;
    raf = requestAnimationFrame(frame);
    if (!active) return;
    const t = now();
    // 새 주문: 처음엔 2개, 이후 간격이 점점 짧아짐 (빈자리가 있을 때만)
    if (live.length < MAX_ORDERS && (t >= nextAt || !live.length)) {
      addOrder(t);
      nextAt = t + Math.max(5500, 11000 - next * 300);
    }
    for (const L of [...live]) {
      const left = 1 - (t - L.t0) / L.o.ms;
      if (left <= 0) {
        const pen = Math.ceil(L.o.pts / 2); score -= pen; missed++;
        float(`시간 초과 -${pen}`, false, L.el); ctx.sfx.bad(); progress();
        removeOrder(L, 'fail'); continue;
      }
      L.bar.style.transform = `scaleX(${left})`;
      L.bar.style.background = left > 0.5 ? '#7EA653' : left > 0.25 ? '#F6C85F' : '#E07A68';
      L.el.classList.toggle('hurry', left < 0.25);
    }
    drawPan(false);
  }

  drawStack(); drawPan(true); progress();
  raf = requestAnimationFrame(frame);
  window.__toast = { ORDERS, live, stack, pan, put, serve, get score() { return score; } };

  return {
    start() {
      active = true;
      const t = now(); addOrder(t); nextAt = t + 4000; // 처음 2개는 조금 간격을 두고
    },
    snapshot: () => ({ score, cleared: false }),
    stop() { active = false; },
    destroy() { gone = true; cancelAnimationFrame(raf); },
  };
}
