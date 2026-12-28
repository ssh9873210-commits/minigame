import { GAMES } from './games/index.js';

// 점수표
const TABLE_STD = [[1, 5], [4, 4], [10, 3], [15, 2]]; // 1등 5 / 2~4등 4 / 5~10등 3 / 11~15등 2 / 16등~ 1 (failZero 게임: 못 끝내면 0)
export function pointsFor(rank, table) {
  for (const [maxRank, pts] of table) if (rank <= maxRank) return pts;
  return 1;
}
/** 찾은 개수로 점수 (game.countPts: [[최소 개수, 점수], ...] 큰 개수부터) */
export function countPoints(n, table) {
  for (const [min, pts] of table) if (n >= min) return pts;
  return 1;
}

export function fmtTime(ms) {
  const s = ms / 1000, m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r.toFixed(2).padStart(5, '0')}`;
}

export function resultText(game, r) {
  if (!r) return game.rank === 'clearTime' && !game.hideAnswers ? '미완주' : '미제출';
  if (game.id === 'greed') return r.cleared ? `${r.score}점` : '💣 폭탄';
  const t = fmtTime(r.time_ms);
  if (game.id === 'duel' && r.cleared) return '고블린 처치!';
  if (game.id === 'cube') return r.score > 0 ? `${r.cleared ? '정답' : '오답'} ${r.score}개 · ${t}` : '미제출';
  switch (game.rank) {
    case 'scoreTime': return `${r.score}${game.id === 'liar' ? '라운드' : game.id === 'penguin' ? '마리' : game.id === 'side' || game.id === 'bubble' ? '점' : game.id === 'snake' ? '칸' : game.id === 'tower' ? '층' : '개'} · ${r.time_ms >= game.limitMs ? '시간 종료' : t}`;
    case 'score': return game.id === 'stairs' ? `${r.score}계단` : game.id === 'fly' ? `${r.score}m` : game.id === 'pond' ? `${r.score}줄` : game.id === 'vote' ? `소수결 ${r.score}번` : game.id === 'train' ? `${r.score}대` : game.id === 'fire' || game.id === 'balloon' || game.id === 'toast' || game.id === 'bear' || game.id === 'honey' ? `${r.score}점` : `${r.score}개`;
    default: return r.cleared ? `완주 ${t}` : (game.id === 'stairs' ? `최고 ${r.score}칸` : game.id === 'numbers' ? `${r.score}까지` : game.id === 'gems' ? `빨강 ${r.score}개` : game.id === 'link' ? `${r.score}쌍 연결` : game.id === 'duel' ? `반격 ${r.score}번` : game.id === 'davinci' ? `타일 ${r.score}개` : game.id === 'pair' ? `짝 ${r.score}개` : game.id === 'who' || game.id === 'sacheon' ? `${r.score}라운드` : '미완료');
  }
}

/** 결과 목록 첫 칸: 등수 / (등수 없는 게임) 성공·실패 또는 빈칸 */
export function rankCell(game, x) {
  if (x.rank) return x.rank + '등';
  if (!game.noRank) return '-';
  if (game.id === 'roulette') return x.ok ? '<span class="okc">생존</span>' : x.text === '탈락' ? '탈락' : '';
  if (game.rank === 'clearTime') return x.ok ? '<span class="okc">성공</span>' : '실패';
  return '';
}

/** 라운드 순위 계산. 공동순위(1,1,3...) 방식 */
export function rankRound(gameIdx, players, results) {
  const game = GAMES[gameIdx];
  const byId = new Map(results.map((r) => [r.player_id, r]));
  const rows = players.map((p) => ({ id: p.id, name: p.nickname, r: byId.get(p.id) || null }));
  const table = TABLE_STD;
  const q = (ms) => Math.round(ms / 10); // 0.01초 단위로 비교
  let cmp, eligible;
  if (game.rank === 'scoreTime') {
    // 많이 찾은 순 → 빨리 제출한 순 (시간 종료면 같은 시간 → 공동순위)
    const key = (x) => [x.r ? x.r.score : -1e9 /* 니편내편은 0점 아래도 있음 */, x.r ? q(Math.min(x.r.time_ms, game.limitMs)) : 1e12];
    cmp = (a, b) => { const A = key(a), B = key(b); return B[0] - A[0] || A[1] - B[1]; };
    eligible = () => true;
  } else if (game.rank === 'score') {
    cmp = (a, b) => b.r.score - a.r.score;
    // 기록이 없는 사람(미제출)과 계단 0칸은 1점
    eligible = (x) => !!x.r && ((game.id !== 'stairs' && game.id !== 'greed' && game.id !== 'fly' && game.id !== 'honey' && game.id !== 'pond') || x.r.score > 0);
  } else { // clearTime: 완주한 사람만 시간순, 나머지 1점
    cmp = (a, b) => q(a.r.time_ms) - q(b.r.time_ms);
    eligible = (x) => x.r && x.r.cleared;
  }
  const ok = rows.filter(eligible).sort(cmp);
  const rest = rows.filter((x) => !eligible(x));
  ok.forEach((x, i) => {
    x.rank = i > 0 && cmp(ok[i - 1], x) === 0 ? ok[i - 1].rank : i + 1;
    x.pts = game.countPts ? countPoints(x.r ? x.r.score : 0, game.countPts) : pointsFor(x.rank, table);
  });
  // 미완주자: 기록이 있으면 참고용으로 정렬 (점수는 1점, failZero 게임은 시간 안에 못 끝내면 0점)
  rest.sort((a, b) => (b.r ? b.r.score : -1) - (a.r ? a.r.score : -1));
  rest.forEach((x) => { x.rank = null; x.pts = game.failZero ? 0 : 1; });
  // 순위와 상관없이 점수가 정해지는 게임(noRank): 등수 없이 받은 점수 높은 순 → 같은 점수는 이름순
  if (game.noRank) {
    const all = [...ok, ...rest]; all.forEach((x) => (x.rank = null));
    all.sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name));
    ok.length = 0; rest.length = 0; ok.push(...all);
  }
  return [...ok, ...rest].map((x) => ({ id: x.id, name: x.name, rank: x.rank, pts: x.pts, ok: !!(x.r && x.r.cleared), text: resultText(game, x.r) }));
}

export function rankBoard(players, prevRanks = {}) {
  const sorted = [...players].sort((a, b) => b.total - a.total || a.nickname.localeCompare(b.nickname));
  sorted.forEach((p, i) => { p._rank = i > 0 && sorted[i - 1].total === p.total ? sorted[i - 1]._rank : i + 1; });
  return sorted.map((p) => ({ id: p.id, name: p.nickname, total: p.total, rank: p._rank, prev: prevRanks[p.id] ?? null }));
}
