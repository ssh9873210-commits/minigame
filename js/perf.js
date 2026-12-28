// 렉 줄이기: 화면이 느린 기기에서는 그림 해상도를 자동으로 낮춰서 부드러움을 지킴
const STEPS = [1, 0.8, 0.66, 0.5];
let step = 0;
const subs = new Set();

/** 캔버스 해상도 배율. 고해상도 기기도 1.5배까지만, 느린 기기는 더 낮게 */
export const pixelRatio = () => Math.max(0.6, Math.min(1.5, window.devicePixelRatio || 1) * STEPS[step]);

/** ResizeObserver 대신 쓰는 도우미: 크기가 바뀌거나 해상도 단계가 바뀌면 fn 을 부름 */
export function watchSize(el, fn) {
  const ro = new ResizeObserver(() => fn()); ro.observe(el);
  const f = () => fn(); subs.add(f);
  return { disconnect() { ro.disconnect(); subs.delete(f); } };
}

/** 프레임 간격(ms)을 넣어 주면, 1.5초 동안 초당 40장보다 느릴 때 해상도를 한 단계 낮춤 (다시 올리지는 않음: 왔다 갔다 하면 더 끊겨 보임) */
let sum = 0, n = 0;
export function resetFrames() { sum = n = 0; }
export function frame(dt) {
  if (dt > 400) { sum = n = 0; return; } // 탭을 벗어났다 온 것
  sum += dt; n++;
  if (sum < 1500) return;
  const avg = sum / n; sum = n = 0;
  if (avg > 25 && step < STEPS.length - 1 && subs.size) { step++; for (const f of [...subs]) f(); }
}
export const quality = () => STEPS[step];
