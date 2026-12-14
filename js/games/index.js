// 게임 목록 (선생님이 원하는 게임을 골라 진행)
export const GAMES = [
  { id: 'spot', title: '틀린 그림 찾기', emoji: '🔍', limitMs: 120000, rank: 'scoreTime', hideAnswers: true,
    countPts: [[10, 5], [9, 4], [7, 3], [5, 2]], // 찾은 개수로 점수 (순위는 참고용)
    rules: ['두 그림에서 다른 곳 10군데를 찾아\n터치해 표시하세요.', '표시를 다시 누르면 지워져요. (최대 10개)', '정답은 이 게임이 끝난 뒤\n결과 화면에서 공개돼요!', '점수는 맞힌 개수로 정해져요!\n10개\u00a05점 · 9개\u00a04점 · 7~8개\u00a03점 · 5~6개\u00a02점 · 그\u00a0외\u00a01점'] },
  { id: 'water', title: 'Water Sort!', emoji: '🧪', limitMs: 120000, rank: 'clearTime', endAfter: 15,
    rules: ['병을 눌러 고른 뒤,\n옮길 병을 누르면 물이 부어져요.', '같은 색 위나 빈 병에만 부을 수 있어요.', '11가지 색을 한 병에 한 색씩 모으면 성공!', '먼저 정리한 순서대로 순위!\n15명이 성공하면\u00a0끝나요. (2분 안에 못 하면 1점)'] },
  { id: 'stairs', title: '계단 오르기', emoji: '🪜', limitMs: 80000, rank: 'score',
    rules: ['다음 계단이 있는 방향\u2060(◀ / ▶)\u2060을 누르세요.\n키보드 ← → 또는 화면 버튼 모두 돼요.', '방향을 틀리면 떨어져서 0계단부터 다시!\n(기록이 남지 않아요)', '골인 지점은 없어요.\n1분 20초가 끝나는 순간, 높이 있는 순서대로 순위!'] },
  { id: 'memory', title: '달라진 곳 찾기', emoji: '🧠', limitMs: 90000 + 5000 + 90000, observeMs: 90000, gapMs: 5000, findMs: 90000,
    rank: 'score', countPts: [[10, 6], [9, 5], [7, 4], [5, 3], [3, 2]], // 찾은 개수로 점수
    rules: ['1분 30초 동안 그림을 잘 기억하세요.', '잠시 뒤에 10군데가 달라진 그림이 나와요.', '1분 30초 동안 달라진\u00a0곳을 터치해 표시하세요.\n(다시 누르면 지워져요)', '정답은 시간이 끝나면 공개! 점수는 맞힌 개수로 정해져요.\n10개\u00a06점 · 9개\u00a05점 · 7~8개\u00a04점 · 5~6개\u00a03점 · 3~4개\u00a02점 · 그\u00a0외\u00a01점'] },
  { id: 'numbers', title: '1 to 50', emoji: '🔢', limitMs: 120000, rank: 'clearTime', endAfter: 15,
    rules: ['1부터 50까지 순서대로 누르세요.', '숫자를 누르면 그 자리에 새 숫자가 나타나요.', '틀린 숫자를 누르면 잠깐 멈춰요.', '먼저 성공한 순서대로 순위!\n15명이 성공하면\u00a0끝나요. (2분 안에 못 하면 1점)'] },
  { id: 'parking', title: '주차장 탈출', emoji: '🚗', limitMs: 150000, rank: 'clearTime', endAfter: 15,
    rules: ['차를 손가락(마우스)으로 끌어서\n앞뒤로만 움직일 수 있어요.', '길을 막는 차들을 비켜 주고,\n⭐ 빨간 차를 EXIT 출구로 빼내세요!', '↩ 되돌리기, 🔄 처음부터 버튼을 쓸 수 있어요.', '먼저 탈출한 순서대로 순위!\n15명이 탈출하면\u00a0끝나요. (2분 30초 안에 못 하면 1점)'] },
  { id: 'cube', title: '큐브 세기', emoji: '🧊', limitMs: 90000, rank: 'clearTime', hideAnswers: true,
    rules: ['천천히 돌아가는 모형을 보고,\n큐브가 모두 몇 개인지 맞혀\u00a0보세요.', '큐브는 공중에 떠 있지 않아요.\n보이지 않는 곳도 잘 생각해\u00a0보세요!', '답은 딱 한 번만 낼 수 있어요.\n맞았는지는 게임이 끝나면 공개돼요.', '정답을 먼저 낸 순서대로 순위!\n틀리거나 1분 30초 안에 못 내면 1점'] },
  { id: 'gems', title: '보석 찾기', emoji: '💎', limitMs: 120000, rank: 'clearTime', endAfter: 15,
    rules: ['빨간 보석 3개를 찾으세요!', '🟩 초록 보석\n상하좌우에 빨간\u00a0보석이 정확히\u00a01개\u00a0있어요.', '🟪 보라 보석\n상하좌우에 빨간\u00a0보석이 정확히\u00a02개\u00a0있어요.', '바위를 하나 캐면 7초 동안 다른 바위를 캘\u00a0수\u00a0없어요.\n힌트로 잘 추리하세요!', '먼저 찾은 순서대로 순위!\n15명이 성공하면\u00a0끝나요. (2분 안에 못 찾으면 1점)'] },
  { id: 'fire', title: '포화 속으로', emoji: '💥', limitMs: 120000, rank: 'score',
    rules: ['방향키(또는 화면 버튼)로\n상하좌우 한 칸씩 움직여 공격을 피하세요.', '공격 직전에 칸이 잠깐 빨갛게 깜빡이고 사라져요.\n판 둘레에 나타나는 무기 그림을 잘\u00a0보세요!\n🔫\u00a0권총·쌍권총·샷건, 💣\u00a0수류탄, 🎯\u00a0박격포, ✈️\u00a0공중\u00a0포격', '살아 있는 동안 점수가 올라가요.\n맞으면 3초 동안 부활 대기 (점수 없음)\n그 자리에서 부활하고, 1초 동안 무적!', '시간이 갈수록 공격이 빨라지고 많아져요.\n2분 동안 점수가 높은 순서대로 순위!'] },
  { id: 'link', title: '컬러 링크', emoji: '🔗', limitMs: 120000, rank: 'clearTime', endAfter: 15,
    rules: ['같은 글자(같은 색)의 동그라미 두 개를 선으로 이어 주세요.\n동그라미를 누른 채로 끌면 선이 그려져요.', '선은 상하좌우로만 움직여요.\n다른 선과 겹치거나 엇갈릴 수 없어요.', 'A~F 여섯 쌍을 모두 이으면 성공!', '먼저 성공한 순서대로 순위!\n15명이 성공하면\u00a0끝나요. (2분 안에 못 하면 1점)'] },
];

// 괄호 속 짧은 말은 한 줄에 붙여 보여주기 (줄바꿈 방지 공백). 규칙 속 \n = 줄바꿈
export const ruleHTML = (r, esc = (x) => x) => r.split('\n').map((l) => `<span class="ln">${esc(l)}</span>`).join('');
GAMES.forEach((g) => (g.rules = g.rules.map((r) => r.replace(/\S*\([^)]{1,24}\)\S*/g, (m) => m.replace(/ /g, '\u00a0').replace(/(\S)\(/g, '$1\u2060(').replace(/\)(\S)/g, ')\u2060$1')))));

// 빠른 테스트 모드: 달라진 곳 찾기 관찰 10초 · 찾기 30초
export const FAST = { observeMs: 10000, findMs: 30000 };
export function gameDef(i, fast) {
  const g = GAMES[i];
  if (!fast || g.id !== 'memory') return g;
  return { ...g, observeMs: FAST.observeMs, findMs: FAST.findMs, limitMs: FAST.observeMs + g.gapMs + FAST.findMs, fast: true };
}
