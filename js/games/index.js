// 게임 목록 (선생님이 원하는 게임을 골라 진행)
// 계단 오르기 아이콘 (사다리 이모지 대신 직접 그린 계단)
const STAIRS_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><rect x="4" y="53" width="22" height="10" rx="2.5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.5"/><rect x="6" y="54.5" width="18" height="3" rx="1.5" fill="#f3d7a6"/><rect x="18" y="43" width="22" height="10" rx="2.5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.5"/><rect x="20" y="44.5" width="18" height="3" rx="1.5" fill="#f3d7a6"/><rect x="32" y="33" width="22" height="10" rx="2.5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.5"/><rect x="34" y="34.5" width="18" height="3" rx="1.5" fill="#f3d7a6"/><rect x="42" y="23" width="22" height="10" rx="2.5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.5"/><rect x="44" y="24.5" width="18" height="3" rx="1.5" fill="#f3d7a6"/><rect x="28" y="13" width="22" height="10" rx="2.5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.5"/><rect x="30" y="14.5" width="18" height="3" rx="1.5" fill="#f3d7a6"/><circle cx="34" cy="5" r="6.5" fill="#e2a868" stroke="#5d3a1a" stroke-width="2"/><circle cx="29" cy="0.5" r="2.4" fill="#e2a868" stroke="#5d3a1a" stroke-width="1.6"/><circle cx="39" cy="0.5" r="2.4" fill="#e2a868" stroke="#5d3a1a" stroke-width="1.6"/><circle cx="31.8" cy="4.5" r="1.1" fill="#3b2412"/><circle cx="36.2" cy="4.5" r="1.1" fill="#3b2412"/><ellipse cx="34" cy="7.6" rx="2" ry="1.4" fill="#fff3e0"/><path d="M28 -0.5 Q34 -9 41 -1 Q34 -3 28 -0.5Z" fill="#e53935" stroke="#7a1414" stroke-width="1.2"/><circle cx="41.5" cy="-1.5" r="1.8" fill="#fff"/><path d="M12 50 L16 46 M26 40 L30 36 M40 30 L44 26" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/></svg>';

export const GAMES = [
  { id: 'spot', title: '틀린 그림 찾기', emoji: '🔍', limitMs: 120000, rank: 'score',
    countPts: [[10, 5], [9, 4], [7, 3], [5, 2]], // 찾은 개수로 점수 (순위는 참고용)
    rules: ['두 그림에서 다른 곳 10군데를 찾아\n터치해 표시하세요.', '표시를 다시 누르면 지워져요. (최대 10개)', '제출 버튼은 없어요. 2분 동안 끝까지 찾으세요!\n시간이 끝나면 표시한 곳을 한꺼번에 채점해요.'] },
  { id: 'water', title: 'Water Sort!', emoji: '🧪', limitMs: 120000, rank: 'clearTime', endAfter: 15,
    rules: ['병을 눌러 고른 뒤,\n옮길 병을 누르면 물이 부어져요.', '같은 색 위나 빈 병에만 부을 수 있어요.', '11가지 색을 한 병에 한 색씩 모으면 성공!', '먼저 정리한 순서대로 순위!\n15명이 성공하면\u00a0끝나요. (2분 안에 못 하면 1점)'] },
  { id: 'stairs', title: '계단 오르기', emoji: STAIRS_ICON, limitMs: 80000, rank: 'score',
    rules: ['다음 계단이 있는 방향\u2060(◀ / ▶)\u2060을 누르세요.\n키보드 ← → 또는 화면 버튼 모두 돼요.', '방향을 틀리면 떨어져서 0계단부터 다시!\n(기록이 남지 않아요)', '골인 지점은 없어요.\n1분 20초가 끝나는 순간, 높이 있는 순서대로 순위!'] },
  { id: 'memory', title: '달라진 곳 찾기', emoji: '🧠', limitMs: 90000 + 5000 + 90000, observeMs: 90000, gapMs: 5000, findMs: 90000,
    rank: 'score', countPts: [[10, 6], [9, 5], [7, 4], [5, 3], [3, 2]], // 찾은 개수로 점수
    rules: ['1분 30초 동안 그림을 잘 기억하세요.', '잠시 뒤에 10군데가 달라진 그림이 나와요.', '1분 30초 동안 달라진\u00a0곳을 터치해 표시하세요.\n(다시 누르면 지워져요)', '시간이 끝나면 표시한 곳을 한꺼번에 채점해요.'] },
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
  { id: 'balloon', title: '풍선 터트리기', emoji: '🎈', limitMs: 80000, rank: 'score', limText: '5라운드 × 12초',
    countPts: [[25, 5], [23, 4], [20, 3], [16, 2]], // 점수(맞힌 수-틀린 수)로 점수: 25→5 · 24~23→4 · 22~20→3 · 19~16→2 · 나머지 1
    rules: ['풍선 색, 쓰인 글자, 글자 색이 모두 달라요.\n(예: 노란 풍선에 빨간 글씨로 \'초록\')', '문제를 잘 읽고 맞는 풍선만 터트리세요!\n풍선 색인지, 쓰인\u00a0글자인지, 글자\u00a0색인지 헷갈리지 마세요.\n"쓰이지 않은"처럼 반대로 묻는 문제도 있어요!', '맞게 터트리면 +1점, 틀리면 -1점!', '라운드는 5번, 라운드마다 12초예요.\n라운드마다 정답 풍선은 5개! 다 찾으면 바로 다음 라운드로!', '정답 풍선은 모두 25개예요.\n25점 → 5점 · 24~23점 → 4점 · 22~20점 → 3점\n19~16점 → 2점 · 나머지 → 1점'] },
  { id: 'knight', title: '기사의 여정', emoji: '🛡️', limitMs: 180000, rank: 'clearTime', endAfter: 15,
    rules: ['기사를 움직여 오른쪽 아래 🏰\u00a0성\u2060(4칸)\u2060으로 가세요!\n단, 몬스터 5마리를 모두 잡아야 성에 들어갈 수 있어요.', '행동 카드 2장 중 1장을 고르고,\n반짝이는 칸을 눌러 이동해요.\n쓴 카드는 사라지고 새 카드가 나와요.', '🌊 강과 연못은 다리로만 건널 수 있어요.\n🪨 바위·🌲 나무 칸에는 못\u00a0서고,\n지나갈 수도 없어요.', '몬스터 바로 옆 칸\u2060(대각선 포함)\u2060에 서면 자동으로 싸워요.\n싸우면 체력 -40, 몬스터는 사라져요.', '한 번 이동할 때마다 체력 +3 (최대 100)\n🧪 회복 물약 칸에 서면 체력 +20 (2개, 한 번씩)\n가시·함정 칸에 서면 회복 없이 체력 -10\n체력이 40 이하일 때 싸우면 져서 쓰러져요.\n쓰러지면 출발 칸에서 다시 시작!', '먼저 성에 도착한 순서대로 순위!\n15명이 성공하면\u00a0끝나요. (3분 안에 못 하면 1점)'] },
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
