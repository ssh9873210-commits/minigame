// 그림 속 '다른 곳' 터치 판정 공용 모듈 (틀린그림 / 달라진그림)
export function makePic(src, aspect) {
  const el = document.createElement('div');
  el.className = 'pic';
  el.style.aspectRatio = aspect;
  el.innerHTML = `<img src="${src}" draggable="false" alt="">`;
  return el;
}
export function hitZone(zones, found, x, y) {
  let best = -1, bd = 1e9;
  zones.forEach((z, i) => {
    if (found.has(i)) return;
    const d = ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2;
    if (d <= 1 && d < bd) { bd = d; best = i; }
  });
  if (best >= 0) return best;
  // 이미 찾은 곳을 다시 누르면 무시(벌칙 없음)
  for (const i of found) { const z = zones[i]; if (((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2 <= 1) return -2; }
  return -1;
}
export function markFound(pic, z, idx) {
  const m = document.createElement('div');
  m.className = 'mark-ok';
  m.style.left = z.x * 100 + '%'; m.style.top = z.y * 100 + '%';
  // 정답 영역보다 살짝 작게 표시
  m.style.width = (z.rx - 0.006) * 2 * 100 + '%';
  m.style.height = (z.ry - 0.01) * 2 * 100 + '%';
  m.dataset.i = idx;
  pic.appendChild(m);
}
export function markWrong(pic, x, y) {
  const m = document.createElement('div');
  m.className = 'mark-bad'; m.textContent = '✕';
  m.style.left = x * 100 + '%'; m.style.top = y * 100 + '%';
  pic.appendChild(m); setTimeout(() => m.remove(), 1000);
}
export function relPos(pic, e) {
  const r = pic.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
}
export function dots(total) {
  const el = document.createElement('div'); el.className = 'found-dots';
  el.innerHTML = Array.from({ length: total }, () => '<i></i>').join('');
  return { el, set(n) { el.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < n)); } };
}
