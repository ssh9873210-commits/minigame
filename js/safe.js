// 가장 먼저 불러오는 파일: 저장소(localStorage)가 막혀 있거나 꽉 찬 기기에서도 게임이 멈추지 않게 함
let ok = true;
try { localStorage.setItem('mg__t', '1'); localStorage.removeItem('mg__t'); } catch { ok = false; }
if (!ok) {
  // 1) 꽉 찬 것이면 지난 게임 기록을 지우고 다시 시도
  try { for (const k of Object.keys(localStorage)) if (/^mg_(done|start|vt|hn)_/.test(k)) localStorage.removeItem(k); localStorage.setItem('mg__t', '1'); localStorage.removeItem('mg__t'); ok = true; } catch {}
}
if (!ok) { // 2) 아예 막힌 기기: 메모리에만 저장 (새로고침하면 사라짐)
  const m = new Map();
  const mem = { getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null), setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: (k) => { m.delete(String(k)); }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
  try { Object.defineProperty(window, 'localStorage', { value: mem, configurable: true }); } catch {}
}

/** 저장된 JSON 읽기 (깨져 있으면 기본값) */
export function readJSON(key, def = null) { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? def : v; } catch { return def; } }

/** 지난 방의 게임 기록 지우기 (저장소가 계속 쌓이지 않게) */
export function cleanOld(code) {
  try { for (const k of Object.keys(localStorage)) { const m = /^mg_(?:done|start|vt|hn)_([^_]+)_/.exec(k); if (m && m[1] !== String(code)) localStorage.removeItem(k); } } catch {}
}
