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
