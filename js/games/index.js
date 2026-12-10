// 게임 목록 (순서 = 진행 순서)
export const GAMES = [
  { id: 'spot', title: '틀린 그림 찾기', emoji: '🔍', limitMs: 120000, rank: 'scoreTime',
    rules: ['두 그림에서 다른 곳 10군데를 찾아 터치하세요.', '다 찾았거나 그만 찾으려면 [정답 제출]!', '많이 찾은 순 → 빨리 제출한 순으로 순위가 정해져요.', '아무 데나 누르면 1초 동안 멈춰요.'] },
  { id: 'water', title: 'Water Sort!', emoji: '🧪', limitMs: 120000, rank: 'clearTime',
    rules: ['병을 눌러 고르고, 옮길 병을 누르면 물이 부어져요.', '같은 색 위에만, 또는 빈 병에만 부을 수 있어요.', '한 병에 한 가지 색만 모으면 성공!', '먼저 9가지 색을 모두 정리한 순서대로 순위!'] },
  { id: 'stairs', title: '계단 오르기', emoji: '🪜', limitMs: 90000, rank: 'clearTime',
    rules: ['다음 계단이 있는 방향(◀ / ▶)을 누르세요.', '키보드 ← → 또는 화면 버튼 모두 가능해요.', '방향을 틀리면 떨어져서 처음부터 다시!', '100계단을 먼저 오른 순서대로 순위!'] },
  { id: 'memory', title: '달라진 그림 찾기', emoji: '🧠', limitMs: 120000 + 5000 + 90000, observeMs: 120000, gapMs: 5000, findMs: 90000,
    rank: 'score', table: 'memory',
    rules: ['2분 동안 그림을 잘 기억하세요.', '5초 뒤 10군데가 달라진 그림이 나와요.', '1분 30초 동안 달라진 곳을 터치!', '많이 찾은 순서대로 순위 (같으면 공동 순위)'] },
  { id: 'numbers', title: '1 to 50', emoji: '🔢', limitMs: 180000, rank: 'clearTime', endAfter: 15,
    rules: ['1부터 50까지 순서대로 누르세요.', '숫자를 누르면 그 자리에 새 숫자가 나타나요.', '틀린 숫자를 누르면 잠깐 멈춰요.', '15명이 완주하면 게임 끝!'] },
];
