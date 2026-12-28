// 게임 목록 (선생님이 원하는 게임을 골라 진행)
// 계단 오르기 아이콘 (사다리 이모지 대신 직접 그린 계단)
// 계단 오르기 아이콘: 나무 계단 위에 선 망글곰 (게임 속 캐릭터 그림)
const STAIRS_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true">' + [[1, 55], [14, 46], [27, 37]].map(([x, y]) => `<rect x="${x}" y="${y}" width="24" height="9" rx="2.5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.3"/><rect x="${x + 2}" y="${y + 1.5}" width="20" height="2.6" rx="1.3" fill="#f3d7a6"/>`).join('') + '<image href="img/stair_r.webp" x="21" y="-3" width="36" height="41" preserveAspectRatio="xMidYMax meet"/></svg>';

const DAVINCI_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="10" width="26" height="40" rx="5" fill="#2A2A2E" stroke="#111" stroke-width="2.5"/><rect x="6" y="46" width="26" height="6" rx="3" fill="#0A0A0A"/><text x="19" y="39" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="24" fill="#E3B856">3</text><rect x="13" y="42" width="12" height="2.6" fill="#E3B856"/><rect x="32" y="14" width="26" height="40" rx="5" fill="#FBF7EC" stroke="#8C7A55" stroke-width="2.5"/><rect x="32" y="50" width="26" height="6" rx="3" fill="#B3A486"/><text x="45" y="43" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="24" fill="#1E1E22">7</text><rect x="39" y="46" width="12" height="2.6" fill="#1E1E22"/></svg>';

// 카드 맞추기 아이콘: 같은 망글곰 그림이 그려진 카드 두 장
// 소수결 게임: 손 든 망글곰 + 투표함
const VOTE_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><image href="img/bear_yay.webp" x="3" y="-3" width="58" height="51" preserveAspectRatio="xMidYMid meet"/>'
  + '<g transform="rotate(-8 32 32)"><rect x="23" y="23" width="18" height="16" rx="2.5" fill="#fff" stroke="#5d3a1a" stroke-width="2"/><path d="M27.5 31l3.5 3.5 6-7" fill="none" stroke="#E07A68" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></g>'
  + '<rect x="7" y="37" width="50" height="25" rx="5" fill="#c8874a" stroke="#5d3a1a" stroke-width="2.5"/><rect x="7" y="37" width="50" height="7" rx="3" fill="#e3a967" stroke="#5d3a1a" stroke-width="2.5"/>'
  + '<rect x="20" y="39" width="24" height="3" rx="1.5" fill="#3b2412"/><path d="M32 57c-5-3.2-7.5-5.6-7.5-8.2 0-2 1.6-3.4 3.4-3.4 1.6 0 3 1 4.1 2.6 1.1-1.6 2.5-2.6 4.1-2.6 1.8 0 3.4 1.4 3.4 3.4 0 2.6-2.5 5-7.5 8.2z" fill="#E07A68" stroke="#5d3a1a" stroke-width="1.6"/></svg>';
// 누굴까 곰: 털모자 곰 + 물음표 말풍선
const WHO_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><image href="img/who/icon.webp" x="0" y="10" width="52" height="52" preserveAspectRatio="xMidYMid meet"/><circle cx="50" cy="14" r="12" fill="#F6C85F" stroke="#5d3a1a" stroke-width="2.5"/><text x="50" y="20.5" text-anchor="middle" font-family="Jua,sans-serif" font-size="18" fill="#5d3a1a">?</text></svg>';
// 기차 선로 바꾸기: 빨간 기관차
const ROULETTE_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="riD" cx=".38" cy=".33" r=".75"><stop offset="0" stop-color="#E6F6FC"/><stop offset="1" stop-color="#8ECCE8"/></radialGradient><linearGradient id="riS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5E6973"/><stop offset=".38" stop-color="#D3DBE1"/><stop offset=".65" stop-color="#8C98A2"/><stop offset="1" stop-color="#56616B"/></linearGradient><linearGradient id="riW" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5E3219"/><stop offset=".45" stop-color="#B06A3B"/><stop offset="1" stop-color="#6B3A1F"/></linearGradient></defs><circle cx="32" cy="32" r="29" fill="url(#riD)" stroke="#2F3439" stroke-width="2.5"/><circle cx="32" cy="32" r="26.3" fill="none" stroke="#A9B5BD" stroke-width="3.2"/><path d="M14 22a21 21 0 0 1 10-9" fill="none" stroke="#3F5F78" stroke-width="2" stroke-linecap="round" opacity=".55"/><path d="M50 42a21 21 0 0 1-10 9" fill="none" stroke="#3F5F78" stroke-width="2" stroke-linecap="round" opacity=".55"/><g transform="rotate(40 32 32)" stroke="#20272E" stroke-width="1.8" stroke-linejoin="round"><path d="M27.6 38h8.8q1.6 8 1.2 13.5Q37 56 32 56t-5.6-4.5Q26 46 27.6 38z" fill="url(#riW)"/><rect x="30.6" y="40" width="2.8" height="14" rx="1.4" fill="url(#riS)" stroke-width="1.1"/><rect x="27" y="31" width="10" height="9.5" rx="2.4" fill="url(#riS)"/><rect x="25" y="21.5" width="14" height="12" rx="3.4" fill="url(#riS)"/><path d="M29 23.5v8M32 23.5v8M35 23.5v8" stroke="#56616B" stroke-width="1.4" stroke-linecap="round"/><rect x="29.6" y="7.5" width="4.8" height="15" rx="1.6" fill="url(#riS)"/><rect x="28.8" y="19" width="6.4" height="3.4" rx="1.2" fill="#6D7882"/><rect x="31" y="5.6" width="2" height="2.6" rx=".6" fill="#3F4851" stroke-width="1"/></g><g transform="translate(51.5 12.5)"><path d="M0-8 2-2.6 7.6-3.6 3.4 0.6 6.6 6 0.6 3.4-4.6 6.8-3 0.8-7.8-2.4-2-2.8z" fill="#FFB020" stroke="#C0620E" stroke-width="1.1" stroke-linejoin="round"/><circle r="2.2" fill="#FFF1A8"/></g></svg>';
const FLY_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><path d="M38 30q-4 10-8 14" fill="none" stroke="#4A3222" stroke-width="2.2"/><ellipse cx="40" cy="17" rx="13" ry="15" fill="#E0645A" stroke="#4A3222" stroke-width="3"/><ellipse cx="35" cy="11" rx="3.2" ry="5" fill="#fff" opacity=".6" transform="rotate(-25 35 11)"/><image href="img/bear.webp" x="6" y="30" width="32" height="34" preserveAspectRatio="xMidYMax meet"/></svg>';
const GREED_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><rect x="5" y="12" width="30" height="40" rx="5" transform="rotate(-12 20 32)" fill="#F0C96E" stroke="#8C5F38" stroke-width="3"/><g transform="rotate(-12 20 32)" fill="#A9784C"><ellipse cx="20" cy="36" rx="6" ry="5"/><circle cx="13" cy="29" r="2.6"/><circle cx="18" cy="25" r="2.8"/><circle cx="23" cy="25" r="2.8"/><circle cx="27.5" cy="29" r="2.6"/></g><rect x="27" y="10" width="32" height="42" rx="5" transform="rotate(10 43 31)" fill="#FBF1DE" stroke="#8C5F38" stroke-width="3"/><g transform="translate(29 13) scale(.46)"><path d="M40 16q6-9 14-6" fill="none" stroke="#7A5232" stroke-width="4" stroke-linecap="round"/><g transform="translate(55 9)"><path d="M0-8 2-2.5 8-3.5 3.5 1 7 7 0 3.5-5.5 7-3.5 1-8-2.5-2-2.5z" fill="#FFB020" stroke="#C0620E" stroke-width="1.5" stroke-linejoin="round"/></g><rect x="33" y="14" width="11" height="9" rx="2" transform="rotate(40 38 18)" fill="#5C6670" stroke="#1E2329" stroke-width="3"/><circle cx="29" cy="40" r="21" fill="#2F363D" stroke="#1E2329" stroke-width="3.5"/><circle cx="21" cy="32" r="6" fill="#fff" opacity=".3"/></g></svg>';
const TRAIN_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><path d="M2 54h60" stroke="#7A5232" stroke-width="5" stroke-dasharray="4 5"/><path d="M2 51h60M2 57h60" stroke="#8E8A86" stroke-width="2.5"/><rect x="10" y="22" width="42" height="24" rx="6" fill="#E0604E" stroke="#3A2618" stroke-width="3"/><rect x="10" y="12" width="17" height="34" rx="5" fill="#9E3A2C" stroke="#3A2618" stroke-width="3"/><rect x="14" y="17" width="9" height="10" rx="2" fill="#FFF6DF"/><rect x="38" y="10" width="8" height="13" rx="2" fill="#3A2618"/><circle cx="20" cy="48" r="5.5" fill="#4A3222"/><circle cx="42" cy="48" r="5.5" fill="#4A3222"/><circle cx="52" cy="34" r="3.5" fill="#FFE08A" stroke="#3A2618" stroke-width="1.5"/><circle cx="45" cy="6" r="4" fill="#fff" opacity=".85"/><circle cx="52" cy="3" r="2.8" fill="#fff" opacity=".7"/></svg>';
const PAIR_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true">' + [[-10, 1, 14], [10, 31, 10]].map(([r, x, y]) => `<g transform="rotate(${r} ${x + 16} ${y + 20})"><rect x="${x}" y="${y}" width="32" height="40" rx="5" fill="#FBF1DE" stroke="#8C5F38" stroke-width="2.5"/><image href="img/pair/b7.webp" x="${x + 2}" y="${y + 3}" width="28" height="34" preserveAspectRatio="xMidYMid meet"/></g>`).join('') + '</svg>';

// 꿀단지 나누기: 꿀이 흐르는 단지
const HONEY_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><path d="M13 20C4 29 4 51 14 59q18 5 36 0c10-8 10-30 1-39z" fill="#E9A23B" stroke="#4A3222" stroke-width="3"/><path d="M12 20h41v4c-2 0-3 7-6 7s-2-4-5-4-2 10-5 10-3-9-6-9-3 5-6 5-2-6-5-6-2 3-4 3-3-5-4-5z" fill="#FFD562" stroke="#4A3222" stroke-width="2"/><rect x="9" y="9" width="46" height="12" rx="6" fill="#F6C85F" stroke="#4A3222" stroke-width="3"/><path d="M32 54c-5-3.5-8-6-8-9 0-2.2 1.7-3.7 3.7-3.7 1.8 0 3.3 1 4.3 2.8 1-1.8 2.5-2.8 4.3-2.8 2 0 3.7 1.5 3.7 3.7 0 3-3 5.5-8 9z" fill="#FFF6DF" stroke="#4A3222" stroke-width="1.8"/></svg>';

// 등불 켜기: 불 켜진 등불
const LAMP_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="35" r="27" fill="#FFE08A" opacity=".65"/><path d="M32 2v8" stroke="#4A3222" stroke-width="3"/><rect x="20" y="9" width="24" height="8" rx="3" fill="#A56B3F" stroke="#4A3222" stroke-width="3"/><path d="M19 17h26q9 16 0 33H19q-9-17 0-33z" fill="#FFB545" stroke="#4A3222" stroke-width="3"/><path d="M32 24c6 7 8 11 8 15a8 8 0 0 1-16 0c0-4 4-7 8-15z" fill="#FFF3B8" stroke="#E07A38" stroke-width="2"/><rect x="18" y="50" width="28" height="7" rx="3" fill="#A56B3F" stroke="#4A3222" stroke-width="3"/></svg>';

// 연못 건너기: 통나무를 밟고 뛰는 곰
const POND_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="51" rx="30" ry="12" fill="#8CC4E0" stroke="#4A3222" stroke-width="3"/><rect x="9" y="42" width="46" height="13" rx="6.5" fill="#B97F4B" stroke="#4A3222" stroke-width="3"/><ellipse cx="49" cy="48.5" rx="3.5" ry="5" fill="#EBC795" stroke="#4A3222" stroke-width="2"/><image href="img/stair_jr.webp" x="9" y="0" width="38" height="46" preserveAspectRatio="xMidYMax meet"/></svg>';

// 어두운 동굴 미로: 등불을 든 곰
const CAVE_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><path d="M4 60V32a28 28 0 0 1 56 0v28z" fill="#7A6558" stroke="#4A3222" stroke-width="3" stroke-linejoin="round"/><path d="M13 60V34a19 19 0 0 1 38 0v26z" fill="#241A33" stroke="#4A3222" stroke-width="3"/><circle cx="32" cy="42" r="16" fill="#FFD979" opacity=".55"/><image href="img/stair_r.webp" x="18" y="25" width="28" height="35" preserveAspectRatio="xMidYMax meet"/></svg>';

// 거짓말쟁이 곰: 수상한 곰과 말풍선
const LIAR_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="lrc"><circle cx="25" cy="39" r="21"/></clipPath></defs><circle cx="25" cy="39" r="22" fill="#fff"/><image href="img/who/w20.webp" x="-1" y="15" width="64" height="50" preserveAspectRatio="xMinYMid meet" clip-path="url(#lrc)"/><circle cx="25" cy="39" r="22" fill="none" stroke="#4A3222" stroke-width="3"/><path d="M35 4h20a6 6 0 0 1 6 6v9a6 6 0 0 1-6 6H45l-8 7 1-7h-3a6 6 0 0 1-6-6v-9a6 6 0 0 1 6-6z" fill="#C2493E" stroke="#4A3222" stroke-width="3" stroke-linejoin="round"/><path d="M41 10l8 9M49 10l-8 9" stroke="#FFF6DF" stroke-width="3.5" stroke-linecap="round"/></svg>';

// 사천성: 같은 타일 두 장을 잇는 길
const SAC_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><path d="M15 32V8h34v24" fill="none" stroke="#4A3222" stroke-width="8" stroke-linejoin="round"/><path d="M15 32V8h34v24" fill="none" stroke="#FFD94A" stroke-width="3.600" stroke-linejoin="round"/><rect x="3" y="29" width="24" height="28" rx="5" fill="#FFFBEF" stroke="#4A3222" stroke-width="2.8"/><path d="M15 34l3 6.500 7 .8-5.200 4.800 1.400 7-6.200-3.500-6.200 3.500 1.400-7-5.200-4.800 7-.8z" fill="#F9CE46" stroke="#4A3222" stroke-width="1.800" stroke-linejoin="round"/><rect x="37" y="29" width="24" height="28" rx="5" fill="#FFFBEF" stroke="#4A3222" stroke-width="2.8"/><path d="M49 34l3 6.500 7 .8-5.200 4.800 1.400 7-6.200-3.500-6.200 3.500 1.400-7-5.200-4.800 7-.8z" fill="#F9CE46" stroke="#4A3222" stroke-width="1.800" stroke-linejoin="round"/></svg>';

// 니편내편: 곰과 다람쥐, 양쪽 화살표
const SIDE_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><image href="img/side/c0.webp" x="1" y="1" width="31" height="42" preserveAspectRatio="xMidYMax meet"/><image href="img/side/c2.webp" x="31" y="5" width="33" height="38" preserveAspectRatio="xMidYMax meet"/><g stroke="#4A3222" stroke-width="2.6" stroke-linejoin="round"><path d="M3 54l11-8v5h14v6H14v5z" fill="#A9C77E"/><path d="M61 54l-11-8v5H36v6h14v5z" fill="#F6B25F"/></g></svg>';

// 펭귄 얼음판
const PENG_ICON = '<svg class="emo" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 32l26 12v8L32 63 6 52v-8z" fill="#8FC3DD" stroke="#4A3222" stroke-width="3" stroke-linejoin="round"/><path d="M32 32l26 12-26 12L6 44z" fill="#EAF6FC" stroke="#4A3222" stroke-width="3" stroke-linejoin="round"/><g transform="translate(32 26) scale(.78)"><ellipse cx="0" cy="27" rx="17" ry="4" fill="rgba(74,50,34,.22)"/><g stroke="#4A3222" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">  <path d="M-9 25q-6 4-8 0 1-4 7-4zM9 25q6 4 8 0-1-4-7-4z" fill="#F2A33C"/><path d="M-15 2q-8 6-7 14 6 0 9-7zM15 2q8 6 7 14-6 0-9-7z" fill="#4F6B8C"/>  <path d="M0-26c13 0 17 10 17 25 0 17-5 25-17 25s-17-8-17-25c0-15 4-25 17-25z" fill="#5E7FA6"/><path d="M0-10c4-6 12-5 12 3 0 4-1 6-1 11 0 11-4 17-11 17S-11 15-11 4c0-5-1-7-1-11 0-8 8-9 12-3z" fill="#FFFDF6" stroke-width="1.6"/>  <path d="M-4-4h8L0 1z" fill="#F2A33C" stroke-width="1.8"/><path d="M-13 6q13 7 26 0v5q-13 7-26 0z" fill="#D9584F"/><path d="M6 11l1 10h6l-2-12z" fill="#D9584F"/></g>  <circle cx="-6" cy="-7" r="2" fill="#4A3222"/><circle cx="6" cy="-7" r="2" fill="#4A3222"/><circle cx="-9" cy="-2" r="2.4" fill="#F5A9A0"/><circle cx="9" cy="-2" r="2.4" fill="#F5A9A0"/><path d="M-1-26q-3-6 2-8M1-26q3-4 6-4" fill="none" stroke="#4A3222" stroke-width="2.4" stroke-linecap="round"/></g></svg>';

export const GAMES = [
  { id: 'spot', title: '틀린 그림 찾기', emoji: '🔍', limitMs: 120000, rank: 'score',
    countPts: [[10, 5], [9, 4], [7, 3], [5, 2]], noRank: true, // 찾은 개수로 점수 (등수 없이 점수만 표시)
    rules: ['두 그림에서 다른 곳 10군데를 찾아 터치하세요.', '표시를 다시 누르면 지워져요.', '시간이 끝나면 한꺼번에 채점해요.', '제한 시간은 2분!'] },
  { id: 'water', title: 'Water Sort!', emoji: '🧪', limitMs: 120000, rank: 'clearTime', failZero: true,
    rules: ['병을 누르고, 옮길 병을 누르면 물이 부어져요.', '같은 색 위나 빈 병에만 부을 수 있어요.', '한 병에 한 색씩 모두 모으면 성공!', '빨리 성공할수록 높은 순위, 제한 시간은 2분!'] },
  { id: 'stairs', title: '계단 오르기', emoji: STAIRS_ICON, limitMs: 80000, rank: 'score',
    rules: ['다음 계단이 있는 방향을 누르세요. (← → 키도 돼요)', '방향을 틀리면 0계단부터 다시!', '높이 올라갈수록 높은 순위!', '제한 시간은 1분 20초!'] },
  { id: 'memory', title: '달라진 곳 찾기', emoji: '🧠', limitMs: 90000 + 5000 + 45000, observeMs: 90000, gapMs: 5000, findMs: 45000,
    rank: 'score', countPts: [[10, 6], [9, 5], [7, 4], [5, 3], [3, 2]], noRank: true, // 찾은 개수로 점수 (등수 없음)
    rules: ['1분 30초 동안 그림을 잘 기억하세요.', '잠시 뒤 10군데가 달라진 그림이 나와요.', '달라진 곳을 터치해 표시하세요. (45초)', '시간이 끝나면 한꺼번에 채점해요.'] },
  { id: 'numbers', title: '1 to 50', emoji: '🔢', limitMs: 100000, rank: 'clearTime', failZero: true,
    rules: ['1부터 50까지 순서대로 누르세요.', '누른 자리에 새 숫자가 나타나요.', '틀리면 잠깐 멈춰요.', '빨리 성공할수록 높은 순위, 제한 시간은 1분 40초!'] },
  { id: 'parking', title: '주차장 탈출', emoji: '🚗', limitMs: 130000, rank: 'clearTime', failZero: true,
    rules: ['차를 끌어서 앞뒤로 움직이세요.', '길을 막는 차를 비켜 곰의 빨간 차를 EXIT로 빼내세요!', '되돌리기·처음부터 버튼을 쓸 수 있어요.', '빨리 탈출할수록 높은 순위, 제한 시간은 2분 10초!'] },
  { id: 'cube', title: '큐브 세기', emoji: '🧊', limitMs: 80000, rank: 'clearTime', hideAnswers: true, failZero: true, failRule: '🏅 15등까지 순위 점수, 그 뒤라도 맞히면 1점!\n틀리거나 내지 못하면 0점이에요.',
    rules: ['돌아가는 모형을 보고 큐브 개수를 맞히세요.', '큐브는 공중에 떠 있지 않아요.', '답은 딱 한 번만 낼 수 있어요.', '빨리 맞힐수록 높은 순위, 제한 시간은 1분 20초!'] },
  { id: 'gems', title: '보석 찾기', emoji: '💎', limitMs: 100000, rank: 'clearTime', failZero: true,
    rules: ['빨간 보석 3개를 찾으세요!', '🟩 초록 보석: 상하좌우에 빨간 보석 1개', '🟪 보라 보석: 상하좌우에 빨간 보석 2개', '바위를 캐면 5초 동안 쉬어야 해요.', '빨리 찾을수록 높은 순위, 제한 시간은 1분 40초!'] },
  { id: 'fire', title: '포화 속으로', emoji: '💥', limitMs: 100000, rank: 'score',
    rules: ['화면을 손가락으로 밀거나, 방향키·버튼으로 움직여요.', '깜빡이는 칸과 둘레의 무기 그림을 잘 보세요!', '살아 있는 동안 점수가 올라가요. 맞으면 3초 쉬어요.', '제한 시간은 1분 40초!'] },
  { id: 'link', title: '컬러 링크', emoji: '🔗', limitMs: 90000, rank: 'clearTime', failZero: true,
    rules: ['같은 글자 동그라미끼리 선으로 이으세요.', '선은 상하좌우로만, 겹치면 안 돼요.', 'A~G 일곱 쌍을 모두 이으면 성공!', '빨리 성공할수록 높은 순위, 제한 시간은 1분 30초!'] },
  { id: 'balloon', title: '풍선 터트리기', emoji: '🎈', limitMs: 70000, rank: 'score', limText: '5라운드 × 10초',
    countPts: [[25, 5], [23, 4], [20, 3], [16, 2]], noRank: true, // 점수(맞힌 수-틀린 수)로 점수: 25→5 · 24~23→4 · 22~20→3 · 19~16→2 · 나머지 1
    rules: ['풍선 색, 쓰인 글자, 글자 색이 모두 달라요.', '문제를 잘 읽고 맞는 풍선만 터트리세요!', '맞게 터트리면 +1점, 틀리면 -1점!', '라운드는 5번, 제한 시간은 10초!'] },
  // 삭제한 게임(기사의 여정, 아래의 블록 땅따먹기·탑 쌓기도 같음): 예전 방의 점수 기록이 순서 번호로 저장돼 있어 자리만 남김 (gone: 목록에 안 나옴)
  { id: 'knight', title: '기사의 여정', emoji: '🛡️', gone: true, limitMs: 1000, rank: 'clearTime', rules: [] },
  { id: 'duel', title: '기사의 대결', emoji: '⚔️', limitMs: 90000, rank: 'clearTime',
    countPts: [[5, 3]], noRank: true, // 시간 안에 고블린을 잡으면 3점, 못 잡으면 1점 (순위 없이 성공·실패만 표시)
    rules: ['고블린이 공격할 곳(상단·중단·하단)을 순서대로 알려 줘요.', '순서를 기억해 제한 시간 안에 차례로 방어하세요.', '틀리거나 시간 안에 못 고르면 맞고, 처음부터 다시!', '모두 막으면 반격! 5번 반격하면 승리.'] },
  { id: 'toast', title: '토스트집', emoji: '🍞', limitMs: 120000, rank: 'score',
    rules: ['주문표와 같은 토스트를 도마에 쌓아요.\n빵은 맨 아래·맨 위, 속재료는 순서 상관없어요.', '🔥 식빵·달걀·베이컨은 철판으로 끌어다 놓아 구워요.\n식빵이 구워지는 동안 버터를 올리면 버터 식빵! 오래 두면 타요.', '다 만들면 그 주문 번호로 제출!'] },
  { id: 'davinci', title: '다빈치 코드', emoji: DAVINCI_ICON, limitMs: 110000, rank: 'clearTime', failZero: true,
    rules: ['0~10 흰·검 타일 22개 중 10개가 놓여 있어요.', '왼쪽부터 작은 숫자 순! 같은 숫자면 검은색이 왼쪽.', '시작하면 먼저 원하는 타일 2개를 골라 숫자를 확인해요! 👀', '그다음 세워진 타일을 누르고 숫자를 골라 추리하세요.\n틀리면 5초 동안 쉬어요.', '10개를 모두 맞히면 성공!'] },
  { id: 'bear', title: '나쁜곰 잡기', emoji: '<img class="emo" src="img/bear/bad_in4.webp" alt="">', limitMs: 90000, rank: 'score',
    rules: ['구멍에서 나쁜곰과 착한 망글곰이 튀어나와요.', '화난 나쁜곰을 때리면 +1점!', '웃는 착한 망글곰을 때리면 -1점!', '뒤로 갈수록 더 빨라져요!'],
    // 설명 화면 맨 위에 보여 줄 그림 (나쁜곰 · 망글곰 구별)
    rulesArt: '<div class="rart-c bad"><img src="img/bear/bad_in5.webp" alt=""><b>나쁜곰</b><span>때려요! +1점</span></div><div class="rart-c good"><img src="img/bear/good_in5.webp" alt=""><b>착한 망글곰</b><span>때리면 -1점</span></div>' },
  { id: 'pair', title: '카드 맞추기', emoji: PAIR_ICON, limitMs: 15000 + 80000, limText: '기억 15초 + 찾기 1분 20초', rank: 'clearTime', failZero: true,
    rules: ['처음 15초 동안 카드 20장을 모두 보여 줘요. 잘 기억하세요!', '카드 두 장을 뒤집어 같은 망글곰 얼굴을 찾아요.', '짝이 아니면 2초 동안 쉬어요.', '10쌍을 모두 찾으면 성공! 찾기 시간은 1분 20초!'] },
  { id: 'vote', title: '소수결 게임', emoji: VOTE_ICON, limitMs: 30000, // 미리보기(예시 3문제 27초)용. 실제 게임은 선생님이 질문을 낼 때마다 진행
    rank: 'score', noRank: true, limText: '질문 수는 선생님이 정해요',
    rules: ['선생님이 낸 질문에 둘 중 하나를 골라요.', '반에서 더 적게 고른 쪽에 있으면 바로 +1점! 🤫', '동점이거나 모두 같은 쪽을 고르면 모두 0점,\n시간 안에 못 고르면 0점.', '질문이 많을수록 점수를 얻을 기회도 많아져요!'] },
  { id: 'who', title: '누굴까 곰', emoji: WHO_ICON, limitMs: 120000, rank: 'clearTime', failZero: true,
    rules: ['단서를 모두 만족하는 곰을 30마리 중에서 모두 찾아요.', '"모자를 썼어요", "얼굴에 장식이 있어요"처럼\n단서가 넓어서 꼼꼼히 봐야 해요! (얼굴 장식: 안경·선글라스·반창고)', '라운드는 3개! 라운드마다 4마리를 찾아요.\n틀린 곰을 고르면 3초 동안 쉬어요.', '3라운드를 빨리 다 끝낼수록 높은 순위!'] },
  { id: 'train', title: '기차 선로 바꾸기', emoji: TRAIN_ICON, limitMs: 120000, rank: 'score',
    rules: ['화면 밖에서 선로 3줄을 따라 색깔 기차가 하나씩 들어와요.', '노란 동그라미(갈림길)를 눌러 화살표 방향을 바꿔서\n기차를 같은 색 도착역으로 보내요.', '기차는 갈림길에 닿는 순간의 화살표 방향으로 가요.\n갈수록 기차가 자주 나오고 빨라져요!', '제 역에 보낸 기차가 많을수록 높은 순위!'] },
  // 반 전체가 함께 보는 운 게임: 선생님 화면과 학생 화면이 같은 시드·같은 시각으로 똑같은 장면을 그림 (limitMs 는 미리보기용)
  { id: 'roulette', title: '러시안 룰렛', emoji: ROULETTE_ICON, limitMs: 100000, rank: 'score', noRank: true, limText: '약 1분 · 모두 함께 봐요',
    rules: ['자리를 빙글빙글 섞은 뒤,\n권총이 한 명씩 차례로 방아쇠를 당겨요.', '탕! 맞으면 0점 · 딸깍! 불발이면 통과', '끝까지 살아남으면 +2점! 🙏'] },
  // 학생마다 카드 배치가 다름. 폭탄을 뒤집으면 0점 → 순위 없이 1점 (scoring.js 에서 0점은 순위 제외)
  { id: 'greed', title: '곰 카드 찾기', emoji: GREED_ICON, limitMs: 80000, rank: 'score',
    rules: ['카드 100장 중 곰 95장, 폭탄 5장이 숨어 있어요.', '곰을 뒤집을 때마다 +1점!\n폭탄을 뒤집으면 그 기회는 바로 끝나고 0점이 돼요. 💣', '\'그만! 점수 지키기\'를 누르면 그때 점수로 그 기회가 끝나요.', '기회는 2번! 2번째는 카드를 새로 섞어요.\n두 기회 중 높은 점수가 내 점수 · 시간은 두 기회 합쳐서 1분 20초!'] },
  { id: 'fly', title: '풍선 곰 날기', emoji: FLY_ICON, limitMs: 80000, rank: 'score',
    rules: ['화면을 누르고 있으면 풍선 곰이 올라가고, 떼면 내려가요.\n(스페이스 키나 ↑ 키도 돼요)', '위의 고드름과 아래의 얼음 가시를 피해 날아가세요!', '부딪히면 잠깐 느려지고, 깜빡이는 동안은 무적이에요.\n땅에 떨어지면 그 자리에서 다시 날아요.', '시간이 끝날 때까지 날아간 거리가 내 점수예요.', '멀리 갈수록 높은 순위, 제한 시간은 1분 20초!'] },
  // 선생님이 라운드를 넘기며 진행 (limitMs 는 미리보기용: 5라운드 × 14초)
  { id: 'honey', title: '꿀단지 나누기', emoji: HONEY_ICON, limitMs: 71000, rank: 'score', limText: '5라운드 · 약 2분',
    rules: ['50점부터 25점까지 꿀단지 6개 중 하나를 몰래 골라요.', '같은 단지를 고른 친구끼리 점수를 똑같이 나눠 가져요.\n(소수는 버려요)', '15초 안에 못 고르면 그 라운드는 0점!', '5라운드 점수를 모두 더해서 순위를 정해요. 🍯'] },
  { id: 'lamp', title: '등불 켜기', emoji: LAMP_ICON, limitMs: 90000, rank: 'clearTime', failZero: true,
    rules: ['스위치 6개는 저마다 정해진 등불 2~3개를 바꿔요.\n켜진 등불은 꺼지고, 꺼진 등불은 켜져요!', '어떤 스위치가 어떤 등불을 바꾸는지\n눌러 보면서 잘 기억하세요.', '같은 스위치를 두 번 누르면 원래대로 돌아와요.', '등불 6개를 모두 밝히면 성공!\n빨리 성공할수록 높은 순위, 제한 시간은 1분 30초!'] },
  { id: 'pond', title: '연못 건너기', emoji: POND_ICON, limitMs: 90000, rank: 'score',
    rules: ['▲ 버튼으로 앞으로, ◀ ▶ 버튼으로 옆으로 폴짝!\n(방향키도 돼요)', '떠다니는 통나무와 얼음을 밟고 연못을 건너요.\n금 간 얼음은 오래 서 있으면 가라앉아요!', '물에 빠지면 마지막 눈밭에서 다시 시작해요.\n가장 멀리 간 기록은 그대로 남아요.', '멀리 갈수록 높은 순위, 제한 시간은 1분 30초!'] },
  { id: 'cave', title: '어두운 동굴 미로', emoji: CAVE_ICON, limitMs: 90000, rank: 'clearTime', failZero: true,
    rules: ['곰 둘레만 보이는 어두운 동굴에서\n빛이 새어 나오는 출구를 찾아요!', '방향 버튼을 꾹 누르면 계속 걸어가요.\n(방향키도 돼요)', '지나온 길에는 발자국이 남아요.\n빛나는 버섯을 표지로 삼아 길을 기억하세요.', '빨리 나갈수록 높은 순위, 제한 시간은 1분 30초!'] },
  { id: 'liar', title: '거짓말쟁이 곰', emoji: LIAR_ICON, limitMs: 90000, rank: 'scoreTime',
    rules: ['누군가 꿀을 훔쳤어요! 곰들이 한마디씩 하는데\n딱 한 마리만 거짓말을 해요.', '말을 비교해서 꿀을 훔친 곰을 찾아요.\n거짓말한 곰이 꼭 범인은 아니에요!', '모두 3라운드! 틀리면 그 라운드를\n5초 뒤 새 문제로 다시 해야 해요.', '많이 성공할수록, 같으면 빠를수록 높은 순위!\n제한 시간은 1분 30초예요.'] },
  { id: 'penguin', title: '펭귄 얼음판', emoji: PENG_ICON, limitMs: 80000, rank: 'scoreTime',
    rules: ['펭귄 옆의 노란 얼음 칸을 눌러 한 칸씩 움직이고\n물고기를 모아요.', '펭귄이 떠난 칸은 가라앉아요!\n갈 곳이 없으면 갇혀요.', '물고기가 많은 칸은 막다른 구석에 많아요.\n욕심내면 금방 갇힐 수 있어요!', '1분 20초 동안 몇 번이고 다시 할 수 있어요.\n가장 많이 모은 기록으로 순위를 정해요. 같으면 먼저 낸 사람이 앞서요!'] },
  { id: 'blocks', title: '블록 땅따먹기', emoji: '🧱', gone: true, limitMs: 120000, rank: 'scoreTime', rules: [] },
  { id: 'hidden', title: '숨은 그림 찾기', emoji: '🔎', limitMs: 120000, rank: 'scoreTime',
    rules: ['겨울 그림 속에 숨은 물건 10개를 찾아 누르세요.', '끌어서 움직이고, 두 손가락이나 ＋ 버튼으로\n크게 볼 수 있어요.', '엉뚱한 곳을 누르면 2초 동안 쉬어야 해요!', '많이 찾을수록, 같으면 빠를수록 높은 순위!\n제한 시간은 2분이에요.'] },
  { id: 'snake', title: '스네이크', emoji: '🐍', limitMs: 100000, rank: 'scoreTime',
    rules: ['화면을 밀거나 방향 버튼(방향키)으로\n뱀을 움직여 사과를 먹어요. 먹을 때마다 길어져요!', '내 몸을 가로지르면\n닿은 곳부터 꼬리가 모두 잘려요!', '벽을 지나면 반대편으로 나와요.\n길어질수록 조금씩 빨라져요.', '1분 40초가 끝난 순간의 길이로 순위를 정해요.\n마지막까지 꼬리를 지키세요!'] },
  { id: 'tower', title: '탑 쌓기', emoji: '🏗️', gone: true, limitMs: 60000, rank: 'scoreTime', rules: [] },
  { id: 'bubble', title: '버블 슈터', emoji: '🫧', limitMs: 100000, rank: 'scoreTime',
    rules: ['화면을 누른 채 방향을 정하고, 손을 떼면 발사!\n날아갈 길을 알려 주는 점선은 처음 6번만 나와요.', '벽에 튕겨서 쏠 수도 있어요.', '같은 색 3개 이상이 붙으면 터져요.\n터지면 1점, 매달려 있다 떨어지면 2점!', '4번 못 터뜨리면 위에서 새 줄이 내려와요.\n선을 넘으면 15점을 잃고 2초 쉬어요!'] },
  { id: 'side', title: '니편내편', emoji: SIDE_ICON, limitMs: 90000, rank: 'scoreTime',
    rules: ['줄 맨 앞에 선 동물을 제 편으로 보내요!\n왼쪽·오른쪽 버튼(방향키)이나 화면 양쪽을 눌러요.', '옳게 보내면 1점을 얻고,\n틀리면 1점을 잃어요.', '처음에는 왼쪽 1마리, 오른쪽 1마리!\n120점을 넘으면 2마리씩으로 늘어나요.', '제한 시간은 1분 30초예요.\n점수가 높을수록, 같으면 먼저 낸 사람이 앞서요!'] },
  { id: 'sacheon', title: '사천성', emoji: SAC_ICON, limitMs: 100000, rank: 'clearTime', failZero: true,
    rules: ['같은 그림 타일 2개를 차례로 누르면\n길로 이어져 사라져요!', '길은 2번까지만 꺾여요.\n빈 곳이나 판 바깥으로 돌아갈 수 있어요.', '같은 층(같은 색 타일)끼리만 이을 수 있어요!\n2층·3층 길은 낮은 층 타일 위로도 지나가요.', '모두 3라운드! 이을 짝이 없으면 저절로 섞여요.\n먼저 다 끝낼수록 높은 순위, 제한 시간은 1분 40초!'] },
];

// 괄호 속 짧은 말은 한 줄에 붙여 보여주기 (줄바꿈 방지 공백). 규칙 속 \n = 줄바꿈
// 설명 목록 HTML (그림이 있는 게임은 맨 위에 그림 한 줄)
export const FAIL_ZERO_RULE = '🏅 15등까지 순위 점수, 그 뒤라도 시간 안에 성공하면 1점!\n시간 안에 못 하면 0점이에요.';
export const rulesListHTML = (g, esc) => (g.rulesArt ? `<li class="rart">${g.rulesArt}</li>` : '') + [...g.rules, ...(g.failZero ? [g.failRule || FAIL_ZERO_RULE] : [])].map((x) => `<li>${ruleHTML(x, esc)}</li>`).join('');
export const ruleHTML = (r, esc = (x) => x) => r.split('\n').map((l) => `<span class="ln">${esc(l)}</span>`).join('');
GAMES.forEach((g) => (g.rules = g.rules.map((r) => r.replace(/\S*\([^)]{1,24}\)\S*/g, (m) => m.replace(/ /g, '\u00a0').replace(/(\S)\(/g, '$1\u2060(').replace(/\)(\S)/g, ')\u2060$1')))));

// 빠른 테스트 모드: 달라진 곳 찾기 관찰 10초 · 찾기 30초
export const FAST = { observeMs: 10000, findMs: 30000 };
export const SPOT_TYPES = ['A', 'B', 'C'];
export const VARIANTS = { spot: 2, cube: 2 }; // 유형을 고르는 게임: 틀린 그림 찾기 A·B, 큐브 세기 A·B
export function gameDef(i, fast, variant = 0) {
  const g = GAMES[i];
  if (VARIANTS[g.id]) { const v = variant >= 0 && variant < VARIANTS[g.id] ? variant : 0; return { ...g, variant: v, title: `${g.title} ${SPOT_TYPES[v]}` }; }
  if (!fast || g.id !== 'memory') return g;
  return { ...g, observeMs: FAST.observeMs, findMs: FAST.findMs, limitMs: FAST.observeMs + g.gapMs + FAST.findMs, fast: true };
}
