// 게임 목록 (선생님이 원하는 게임을 골라 진행)
// 계단 오르기 아이콘 (사다리 이모지 대신 직접 그린 계단)
const STAIRS_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><rect x="4" y="53" width="22" height="10" rx="2.5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.5"/><rect x="6" y="54.5" width="18" height="3" rx="1.5" fill="#f3d7a6"/><rect x="18" y="43" width="22" height="10" rx="2.5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.5"/><rect x="20" y="44.5" width="18" height="3" rx="1.5" fill="#f3d7a6"/><rect x="32" y="33" width="22" height="10" rx="2.5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.5"/><rect x="34" y="34.5" width="18" height="3" rx="1.5" fill="#f3d7a6"/><rect x="42" y="23" width="22" height="10" rx="2.5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.5"/><rect x="44" y="24.5" width="18" height="3" rx="1.5" fill="#f3d7a6"/><rect x="28" y="13" width="22" height="10" rx="2.5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.5"/><rect x="30" y="14.5" width="18" height="3" rx="1.5" fill="#f3d7a6"/><circle cx="34" cy="5" r="6.5" fill="#e2a868" stroke="#5d3a1a" stroke-width="2"/><circle cx="29" cy="0.5" r="2.4" fill="#e2a868" stroke="#5d3a1a" stroke-width="1.6"/><circle cx="39" cy="0.5" r="2.4" fill="#e2a868" stroke="#5d3a1a" stroke-width="1.6"/><circle cx="31.8" cy="4.5" r="1.1" fill="#3b2412"/><circle cx="36.2" cy="4.5" r="1.1" fill="#3b2412"/><ellipse cx="34" cy="7.6" rx="2" ry="1.4" fill="#fff3e0"/><path d="M28 -0.5 Q34 -9 41 -1 Q34 -3 28 -0.5Z" fill="#e53935" stroke="#7a1414" stroke-width="1.2"/><circle cx="41.5" cy="-1.5" r="1.8" fill="#fff"/><path d="M12 50 L16 46 M26 40 L30 36 M40 30 L44 26" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/></svg>';

const DAVINCI_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="10" width="26" height="40" rx="5" fill="#2A2A2E" stroke="#111" stroke-width="2.5"/><rect x="6" y="46" width="26" height="6" rx="3" fill="#0A0A0A"/><text x="19" y="39" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="24" fill="#E3B856">3</text><rect x="13" y="42" width="12" height="2.6" fill="#E3B856"/><rect x="32" y="14" width="26" height="40" rx="5" fill="#FBF7EC" stroke="#8C7A55" stroke-width="2.5"/><rect x="32" y="50" width="26" height="6" rx="3" fill="#B3A486"/><text x="45" y="43" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="24" fill="#1E1E22">7</text><rect x="39" y="46" width="12" height="2.6" fill="#1E1E22"/></svg>';

// 카드 맞추기 아이콘: 같은 망글곰 그림이 그려진 카드 두 장
const PAIR_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true">' + [[-10, 1, 14], [10, 31, 10]].map(([r, x, y]) => `<g transform="rotate(${r} ${x + 16} ${y + 20})"><rect x="${x}" y="${y}" width="32" height="40" rx="5" fill="#FBF1DE" stroke="#8C5F38" stroke-width="2.5"/><image href="img/pair/b7.webp" x="${x + 2}" y="${y + 3}" width="28" height="34" preserveAspectRatio="xMidYMid meet"/></g>`).join('') + '</svg>';

export const GAMES = [
  { id: 'spot', title: '틀린 그림 찾기', emoji: '🔍', limitMs: 120000, rank: 'score',
    countPts: [[10, 5], [9, 4], [7, 3], [5, 2]], noRank: true, // 찾은 개수로 점수 (등수 없이 점수만 표시)
    rules: ['두 그림에서 다른 곳 10군데를 찾아 터치하세요.', '표시를 다시 누르면 지워져요.', '시간이 끝나면 한꺼번에 채점해요.', '제한 시간은 2분!'] },
  { id: 'water', title: 'Water Sort!', emoji: '🧪', limitMs: 120000, rank: 'clearTime', endAfter: 15,
    rules: ['병을 누르고, 옮길 병을 누르면 물이 부어져요.', '같은 색 위나 빈 병에만 부을 수 있어요.', '한 병에 한 색씩 모두 모으면 성공!', '빨리 성공할수록 높은 순위, 제한 시간은 2분!'] },
  { id: 'stairs', title: '계단 오르기', emoji: STAIRS_ICON, limitMs: 80000, rank: 'score',
    rules: ['다음 계단이 있는 방향을 누르세요. (← → 키도 돼요)', '방향을 틀리면 0계단부터 다시!', '높이 올라갈수록 높은 순위!', '제한 시간은 1분 20초!'] },
  { id: 'memory', title: '달라진 곳 찾기', emoji: '🧠', limitMs: 90000 + 5000 + 90000, observeMs: 90000, gapMs: 5000, findMs: 90000,
    rank: 'score', countPts: [[10, 6], [9, 5], [7, 4], [5, 3], [3, 2]], noRank: true, // 찾은 개수로 점수 (등수 없음)
    rules: ['1분 30초 동안 그림을 잘 기억하세요.', '잠시 뒤 10군데가 달라진 그림이 나와요.', '달라진 곳을 터치해 표시하세요. (1분 30초)', '시간이 끝나면 한꺼번에 채점해요.'] },
  { id: 'numbers', title: '1 to 50', emoji: '🔢', limitMs: 120000, rank: 'clearTime', endAfter: 15,
    rules: ['1부터 50까지 순서대로 누르세요.', '누른 자리에 새 숫자가 나타나요.', '틀리면 잠깐 멈춰요.', '빨리 성공할수록 높은 순위, 제한 시간은 2분!'] },
  { id: 'parking', title: '주차장 탈출', emoji: '🚗', limitMs: 150000, rank: 'clearTime', endAfter: 15,
    rules: ['차를 끌어서 앞뒤로 움직이세요.', '길을 막는 차를 비켜 곰의 빨간 차를 EXIT로 빼내세요!', '되돌리기·처음부터 버튼을 쓸 수 있어요.', '빨리 탈출할수록 높은 순위, 제한 시간은 2분 30초!'] },
  { id: 'cube', title: '큐브 세기', emoji: '🧊', limitMs: 90000, rank: 'clearTime', hideAnswers: true,
    rules: ['돌아가는 모형을 보고 큐브 개수를 맞히세요.', '큐브는 공중에 떠 있지 않아요.', '답은 딱 한 번만 낼 수 있어요.', '빨리 맞힐수록 높은 순위, 제한 시간은 1분 30초!'] },
  { id: 'gems', title: '보석 찾기', emoji: '💎', limitMs: 120000, rank: 'clearTime', endAfter: 15,
    rules: ['빨간 보석 3개를 찾으세요!', '🟩 초록 보석: 상하좌우에 빨간 보석 1개', '🟪 보라 보석: 상하좌우에 빨간 보석 2개', '바위를 캐면 7초 동안 쉬어야 해요.', '빨리 찾을수록 높은 순위, 제한 시간은 2분!'] },
  { id: 'fire', title: '포화 속으로', emoji: '💥', limitMs: 120000, rank: 'score',
    rules: ['화면을 손가락으로 밀거나, 방향키·버튼으로 움직여요.', '깜빡이는 칸과 둘레의 무기 그림을 잘 보세요!', '살아 있는 동안 점수가 올라가요. 맞으면 3초 쉬어요.', '제한 시간은 2분!'] },
  { id: 'link', title: '컬러 링크', emoji: '🔗', limitMs: 120000, rank: 'clearTime', endAfter: 15,
    rules: ['같은 글자 동그라미끼리 선으로 이으세요.', '선은 상하좌우로만, 겹치면 안 돼요.', 'A~G 일곱 쌍을 모두 이으면 성공!', '빨리 성공할수록 높은 순위, 제한 시간은 2분!'] },
  { id: 'balloon', title: '풍선 터트리기', emoji: '🎈', limitMs: 80000, rank: 'score', limText: '5라운드 × 12초',
    countPts: [[25, 5], [23, 4], [20, 3], [16, 2]], noRank: true, // 점수(맞힌 수-틀린 수)로 점수: 25→5 · 24~23→4 · 22~20→3 · 19~16→2 · 나머지 1
    rules: ['풍선 색, 쓰인 글자, 글자 색이 모두 달라요.', '문제를 잘 읽고 맞는 풍선만 터트리세요!', '맞게 터트리면 +1점, 틀리면 -1점!', '라운드는 5번, 제한 시간은 12초!'] },
  { id: 'knight', title: '기사의 여정', emoji: '🛡️', limitMs: 180000, rank: 'clearTime', endAfter: 15,
    rules: ['카드를 골라 기사를 움직이세요.', '몬스터 5마리를 잡고 오른쪽 아래 🏰 성으로 가세요!', '강은 다리로만 건너고, 바위·나무는 못 지나가요.', '체력 40 이하로 싸우면 쓰러져요. 🧪 물약으로 회복!', '빨리 도착할수록 높은 순위, 제한 시간은 3분!'] },
  { id: 'duel', title: '기사의 대결', emoji: '⚔️', limitMs: 120000, rank: 'clearTime',
    countPts: [[5, 4]], noRank: true, // 시간 안에 고블린을 잡으면 4점, 못 잡으면 1점 (순위 없이 성공·실패만 표시)
    rules: ['고블린이 공격할 곳(상단·중단·하단)을 순서대로 알려 줘요.', '순서를 기억해 제한 시간 안에 차례로 방어하세요.', '틀리거나 시간 안에 못 고르면 맞고, 처음부터 다시!', '모두 막으면 반격! 5번 반격하면 승리.'] },
  { id: 'toast', title: '토스트집', emoji: '🍞', limitMs: 180000, rank: 'score',
    rules: ['주문표와 같은 토스트를 도마에 쌓아요.\n빵은 맨 아래·맨 위, 속재료는 순서 상관없어요.', '🔥 식빵·달걀·베이컨은 철판으로 끌어다 놓아 구워요.\n식빵이 구워지는 동안 버터를 올리면 버터 식빵! 오래 두면 타요.', '다 만들면 그 주문 번호로 제출!'] },
  { id: 'davinci', title: '다빈치 코드', emoji: DAVINCI_ICON, limitMs: 180000, rank: 'clearTime', endAfter: 15,
    rules: ['0~10 흰·검 타일 22개 중 10개가 놓여 있어요.', '왼쪽부터 작은 숫자 순! 같은 숫자면 검은색이 왼쪽.', '세워진 타일을 누르고 숫자를 골라 추리하세요.\n틀리면 8초 동안 쉬어요.', '10개를 모두 맞히면 성공!'] },
  { id: 'bear', title: '나쁜곰 잡기', emoji: '<img class="emo" src="img/bear/bad_in4.webp" alt="">', limitMs: 180000, rank: 'score',
    rules: ['구멍에서 나쁜곰과 착한 망글곰이 튀어나와요.', '화난 나쁜곰을 때리면 +1점!', '웃는 착한 망글곰을 때리면 -1점!', '뒤로 갈수록 더 빨라져요!'],
    // 설명 화면 맨 위에 보여 줄 그림 (나쁜곰 · 망글곰 구별)
    rulesArt: '<div class="rart-c bad"><img src="img/bear/bad_in5.webp" alt=""><b>나쁜곰</b><span>때려요! +1점</span></div><div class="rart-c good"><img src="img/bear/good_in5.webp" alt=""><b>착한 망글곰</b><span>때리면 -1점</span></div>' },
  { id: 'pair', title: '카드 맞추기', emoji: PAIR_ICON, limitMs: 120000, rank: 'clearTime', endAfter: 15,
    rules: ['처음 15초 동안 카드 20장을 모두 보여 줘요. 잘 기억하세요!', '카드 두 장을 뒤집어 같은 망글곰 얼굴을 찾아요.', '짝이 아니면 2초 동안 쉬어요.', '10쌍을 모두 찾으면 성공!'] },
];

// 괄호 속 짧은 말은 한 줄에 붙여 보여주기 (줄바꿈 방지 공백). 규칙 속 \n = 줄바꿈
// 설명 목록 HTML (그림이 있는 게임은 맨 위에 그림 한 줄)
export const rulesListHTML = (g, esc) => (g.rulesArt ? `<li class="rart">${g.rulesArt}</li>` : '') + g.rules.map((x) => `<li>${ruleHTML(x, esc)}</li>`).join('');
export const ruleHTML = (r, esc = (x) => x) => r.split('\n').map((l) => `<span class="ln">${esc(l)}</span>`).join('');
GAMES.forEach((g) => (g.rules = g.rules.map((r) => r.replace(/\S*\([^)]{1,24}\)\S*/g, (m) => m.replace(/ /g, '\u00a0').replace(/(\S)\(/g, '$1\u2060(').replace(/\)(\S)/g, ')\u2060$1')))));

// 빠른 테스트 모드: 달라진 곳 찾기 관찰 10초 · 찾기 30초
export const FAST = { observeMs: 10000, findMs: 30000 };
export function gameDef(i, fast) {
  const g = GAMES[i];
  if (!fast || g.id !== 'memory') return g;
  return { ...g, observeMs: FAST.observeMs, findMs: FAST.findMs, limitMs: FAST.observeMs + g.gapMs + FAST.findMs, fast: true };
}
