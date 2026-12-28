// 연결 상태 안내 · 화면 꺼짐 방지 (학생·선생님 화면이 함께 씀)
const down = new Set();
let el = null, timer = 0;
function paint() {
  const bad = down.size > 0;
  if (!bad) { clearTimeout(timer); timer = 0; if (el) el.hidden = true; return; }
  if (timer || (el && !el.hidden)) return;
  timer = setTimeout(() => { // 잠깐 끊긴 것은 알리지 않음
    timer = 0; if (!down.size) return;
    if (!el) { el = document.createElement('div'); el.className = 'net-bar'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = '📡 인터넷 연결을 다시 잇는 중… 화면을 닫지 말고 기다려요'; el.hidden = false;
  }, 4000);
}
/** 연결 하나의 상태 알리기 (key: 구분 이름) */
export function netState(key, up) { up ? down.delete(key) : down.add(key); paint(); }
export const isDown = () => down.size > 0;
window.addEventListener('offline', () => netState('wifi', false));
window.addEventListener('online', () => netState('wifi', true));

/** 화면이 다시 보이거나 인터넷이 돌아왔을 때 fn 을 부름 (짧은 시간에 여러 번 부르지 않음) */
export function onBack(fn) {
  let at = 0;
  const go = () => { if (document.visibilityState === 'hidden') return; const t = performance.now(); if (t - at < 500) return; at = t; fn(); };
  document.addEventListener('visibilitychange', go);
  window.addEventListener('online', go); window.addEventListener('pageshow', (e) => e.persisted && go()); window.addEventListener('focus', go);
}

/** 게임 중 화면이 저절로 꺼지지 않게 (지원하는 기기만) */
let lock = null, want = false;
async function lockNow() {
  if (!want || lock || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch {}
}
export function keepAwake() { if (want) return; want = true; lockNow(); document.addEventListener('visibilitychange', lockNow); document.addEventListener('pointerdown', lockNow); }
