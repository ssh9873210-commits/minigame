// 방 상태(state)를 작게 줄여 보내기. 게임을 많이 할수록 커지던 '게임별 점수 기록'을 학생 번호표 + 숫자 줄로 바꿈 (약 30KB → 4KB)
// hist: [{ g, r?, p: { 학생id: 점수 } }]  ↔  hk: [학생id…], hz: [[g, r|0, "5,4,,3"]]  (빈칸 = 그 게임에 없던 학생)
export function packState(state) {
  if (!state || !Array.isArray(state.hist)) return trim(state);
  const { hist, ...s } = state, ids = [...new Set(hist.flatMap((h) => Object.keys(h.p)))];
  s.hk = ids; s.hz = hist.map((h) => [h.g, h.r || 0, ids.map((i) => h.p[i] ?? '').join(',')]);
  return trim(s);
}
// 그 단계에서 안 쓰는 큰 목록은 빼고 보냄
function trim(state) {
  if (!state) return state;
  const s = { ...state };
  if (s.phase !== 'round_result') delete s.roundResult;
  if (s.phase !== 'playing') delete s.rp;
  return s;
}
export function unpackState(row) {
  const st = row && row.state;
  if (!st || typeof st !== 'object' || !st.hz) return row;
  const { hk, hz, ...s } = st;
  s.hist = hz.map(([g, r, v]) => { const a = v.split(','), p = {}; (hk || []).forEach((id, i) => { if (a[i] !== '' && a[i] != null) p[id] = Number(a[i]); }); return r ? { g, r, p } : { g, p }; });
  return { ...row, state: s };
}
