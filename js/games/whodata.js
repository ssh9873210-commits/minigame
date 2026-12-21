// 누굴까 곰: 30마리 곰의 특징 (선생님이 준 놀이판 그림 순서 1~30번, 그림은 img/who/w1~w30.webp)
// head: S 새싹 · H 챙 모자 · B 방울 털모자 · C 야구 모자 / eye: '' 없음 · G 안경 · SG 선글라스
// band: 볼 반창고 / hand: clover 네잎클로버 · flower 꽃 · cookie 쿠키 · wave 빈손 / neck: cape 망토 · scarf 목도리 · tie 손수건 / bag: acorn 도토리 가방 · pack 배낭 · '' 없음
const T = `S,,0,clover,cape,acorn|S,,0,flower,cape,acorn|S,,0,cookie,cape,acorn|S,G,0,wave,cape,acorn|S,,1,clover,tie,pack|S,,0,cookie,scarf,pack
H,,0,wave,cape,acorn|H,,0,flower,cape,acorn|H,,0,cookie,cape,acorn|H,G,0,clover,cape,|H,,1,wave,tie,pack|H,SG,0,cookie,scarf,
B,,0,flower,scarf,acorn|B,,0,clover,scarf,acorn|B,,1,cookie,scarf,pack|B,G,0,wave,cape,|B,,0,cookie,cape,acorn|B,SG,0,wave,scarf,
C,,0,flower,cape,acorn|C,,0,clover,cape,acorn|C,,1,cookie,scarf,pack|C,G,0,wave,cape,|C,,0,clover,tie,pack|C,SG,0,cookie,scarf,
S,,0,flower,tie,acorn|S,G,0,clover,tie,pack|S,,1,flower,scarf,pack|S,,1,wave,cape,|S,,0,clover,tie,|S,SG,0,wave,tie,acorn`;
export const BEARS = T.split(/[|\n]/).map((row, i) => { const [head, eye, band, hand, neck, bag] = row.split(','); return { n: i + 1, head, eye, band: band === '1', hand, neck, bag }; });

// 단서: [특징 묶음, 문장, 맞는지] — 너무 구체적이면 쉬워서, 넓게 묶은 단서만 씀
export const CLUES = [
  ['head', '🎩 모자를 썼어요', (b) => b.head !== 'S'],
  ['head', '🌱 모자를 쓰지 않았어요', (b) => b.head === 'S'],
  ['face', '✨ 얼굴에 장식이 있어요', (b) => !!b.eye || b.band],
  ['face', '😊 얼굴에 장식이 없어요', (b) => !b.eye && !b.band],
  ['hand', '✋ 손에 무언가를 들었어요', (b) => b.hand !== 'wave'],
  ['hand', '👋 빈손이에요', (b) => b.hand === 'wave'],
  ['hand', '🍪 먹을 것을 들었어요', (b) => b.hand === 'cookie'],
  ['hand', '🌿 식물을 들었어요', (b) => b.hand === 'clover' || b.hand === 'flower'],
  ['cape', '🦸 망토를 둘렀어요', (b) => b.neck === 'cape'],
  ['cape', '🙅 망토를 두르지 않았어요', (b) => b.neck !== 'cape'],
  ['bag', '🎒 가방을 멨어요', (b) => !!b.bag],
  ['bag', '🚫 가방을 메지 않았어요', (b) => !b.bag],
];
