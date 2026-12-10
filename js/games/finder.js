// 그림 '표시하기' 공용 모듈 (틀린 그림 / 달라진 곳)
// - 터치하면 표시(○)가 생기고, 표시를 다시 누르면 지워짐 (최대 max개)
// - 정답 여부는 review() 때(제출/시간 종료) 한꺼번에 공개
export function makePic(src, aspect) {
  const el = document.createElement('div');
  el.className = 'pic';
  el.style.aspectRatio = aspect;
  el.innerHTML = `<img src="${src}" draggable="false" alt="">`;
  return el;
}
export function relPos(pic, e) {
  const r = pic.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
}
const inZone = (z, x, y) => ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2 <= 1;

export function makeMarker({ pics, zones, max, sfx, onChange, toastEl }) {
  const marks = []; // {x, y, els}
  let enabled = false, reviewed = null;
  function add(x, y) {
    const els = pics.map((p) => {
      const m = document.createElement('div'); m.className = 'mk';
      m.style.left = x * 100 + '%'; m.style.top = y * 100 + '%';
      p.appendChild(m); return m;
    });
    marks.push({ x, y, els });
  }
  function remove(i) { marks[i].els.forEach((e) => e.remove()); marks.splice(i, 1); }
  function onTap(e) {
    e.preventDefault();
    if (!enabled) return;
    const pic = e.currentTarget, [x, y] = relPos(pic, e);
    const w = pic.clientWidth, h = pic.clientHeight, R = 20; // 표시를 지울 때 인정 범위(px)
    const hit = marks.findIndex((m) => Math.hypot((m.x - x) * w, (m.y - y) * h) < R);
    if (hit >= 0) { remove(hit); sfx.tap(); }
    else if (marks.length >= max) { sfx.bad(); toast(`표시는 ${max}개까지! 지우고 다시 표시해요`); return; }
    else { add(x, y); sfx.pop(); }
    onChange && onChange(marks.length);
  }
  function toast(t) {
    if (!toastEl) return;
    toastEl.textContent = t; toastEl.classList.remove('show'); void toastEl.offsetWidth; toastEl.classList.add('show');
  }
  pics.forEach((p) => p.addEventListener('pointerdown', onTap));
  function grade() {
    const credited = new Set(), oks = [];
    for (const m of marks) {
      const zi = zones.findIndex((z, i) => !credited.has(i) && inZone(z, m.x, m.y));
      oks.push(zi >= 0); if (zi >= 0) credited.add(zi);
    }
    return { score: credited.size, credited, oks };
  }
  return {
    get count() { return marks.length; },
    enable(v) { enabled = v; },
    /** 표시 위치 목록 (저장용) */
    list: () => marks.map((m) => [Math.round(m.x * 1e4) / 1e4, Math.round(m.y * 1e4) / 1e4]),
    load(list) { list.forEach(([x, y]) => add(x, y)); onChange && onChange(marks.length); },
    /** 채점만 (화면에 공개하지 않음) */
    evaluate() { return grade().score; },
    /** 채점 + 정답 공개. 한 정답 구역은 한 번만 인정 */
    review() {
      if (reviewed) return reviewed;
      enabled = false;
      const { score, credited, oks } = grade();
      marks.forEach((m, k) => { const ok = oks[k]; m.els.forEach((el) => { el.classList.add(ok ? 'ok' : 'bad'); el.textContent = ok ? '' : '✕'; }); });
      zones.forEach((z, i) => {
        if (credited.has(i)) return;
        pics.forEach((p) => {
          const el = document.createElement('div'); el.className = 'mk-miss';
          el.style.left = z.x * 100 + '%'; el.style.top = z.y * 100 + '%';
          el.style.width = z.rx * 2 * 100 + '%'; el.style.height = z.ry * 2 * 100 + '%';
          p.appendChild(el);
        });
      });
      reviewed = { score, marks: marks.length };
      return reviewed;
    },
  };
}

/**
 * 정답 화면 (전체 화면)
 * - marks 있음: 내 답 확인 (정답 ✔ / 오답 ✕ / 못 찾은 곳)
 * - marks 없음: 정답 공개 (번호 + 바뀐 내용 목록) → 선생님 화면용
 */
export function showAnswerView({ P, both = true, marks = null, title }) {
  const aspect = P.w / P.h, total = P.zones.length;
  const m = document.createElement('div'); m.className = 'answer-modal';
  m.innerHTML = `<div class="am-head"><span class="am-title">${title}</span><span class="mk-info"></span><button class="btn small">닫기 ✕</button></div><div class="spot-wrap"></div><ul class="am-list" hidden></ul>`;
  const wrap = m.querySelector('.spot-wrap'), info = m.querySelector('.mk-info'), list = m.querySelector('.am-list');
  const pics = (both ? [P.a, P.b] : [P.b]).map((src) => makePic(src, aspect));
  wrap.append(...pics);
  document.body.appendChild(m);
  if (marks) {
    const mk = makeMarker({ pics, zones: P.zones, max: total, sfx: { tap() {}, pop() {}, bad() {} } });
    mk.load(marks);
    const r = mk.review();
    info.innerHTML = `정답 <b>${r.score}</b>개 / ${total}개 <span class="mk-legend"><i class="ok"></i>정답 <i class="bad"></i>오답 <i class="miss"></i>못 찾은 곳</span>`;
  } else {
    P.zones.forEach((z, i) => pics.forEach((p) => {
      const el = document.createElement('div'); el.className = 'mk-key';
      el.style.left = z.x * 100 + '%'; el.style.top = z.y * 100 + '%';
      el.style.width = z.rx * 2 * 100 + '%'; el.style.height = z.ry * 2 * 100 + '%';
      el.style.animationDelay = i * 120 + 'ms';
      el.innerHTML = `<span${z.y - z.ry < 0.07 ? ' class="dn"' : ''}>${i + 1}</span>`;
      p.appendChild(el);
    }));
    info.innerHTML = `정답 ${total}곳`;
    list.hidden = false;
    list.innerHTML = P.zones.map((z, i) => `<li><b>${i + 1}</b> ${z.name.replace(/[&<>]/g, '')}</li>`).join('');
  }
  function layout() {
    const W = innerWidth - 24, H = innerHeight - m.querySelector('.am-head').offsetHeight - (list.hidden ? 0 : list.offsetHeight) - 24, gap = 10;
    if (pics.length === 1) { pics[0].style.width = Math.floor(Math.min(W, H * aspect)) + 'px'; return; }
    const side = Math.min((W - gap) / 2, H * aspect), stack = Math.min(W, ((H - gap) / 2) * aspect);
    const horiz = side >= stack; wrap.style.flexDirection = horiz ? 'row' : 'column';
    pics.forEach((p) => (p.style.width = Math.floor(horiz ? side : stack) + 'px'));
  }
  layout(); addEventListener('resize', layout);
  m.querySelector('button').onclick = () => { removeEventListener('resize', layout); m.remove(); };
}
