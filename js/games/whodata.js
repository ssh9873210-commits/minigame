// 누굴까 곰: 30마리 곰의 특징 (선생님이 준 놀이판 그림 순서 1~30번, 그림은 img/who/w1~w30.webp)
// head: S 새싹 · H 챙 모자 · B 방울 털모자 · C 야구 모자 / eye: '' 없음 · G 안경 · SG 선글라스
// band: 볼 반창고 / hand: clover 네잎클로버 · flower 꽃 · cookie 쿠키 · wave 빈손 / neck: cape 망토 · scarf 목도리 · tie 손수건 / bag: acorn 도토리 가방 · pack 배낭 · '' 없음
const T = `S,,0,clover,cape,acorn|S,,0,flower,cape,acorn|S,,0,cookie,cape,acorn|S,G,0,wave,cape,acorn|S,,1,clover,tie,pack|S,,0,cookie,scarf,pack
H,,0,wave,cape,acorn|H,,0,flower,cape,acorn|H,,0,cookie,cape,acorn|H,G,0,clover,cape,|H,,1,wave,tie,pack|H,SG,0,cookie,scarf,
B,,0,flower,scarf,acorn|B,,0,clover,scarf,acorn|B,,1,cookie,scarf,pack|B,G,0,wave,cape,|B,,0,cookie,cape,acorn|B,SG,0,wave,scarf,
C,,0,flower,cape,acorn|C,,0,clover,cape,acorn|C,,1,cookie,scarf,pack|C,G,0,wave,cape,|C,,0,clover,tie,pack|C,SG,0,cookie,scarf,
S,,0,flower,tie,acorn|S,G,0,clover,tie,pack|S,,1,flower,scarf,pack|S,,1,wave,cape,|S,,0,clover,tie,|S,SG,0,wave,tie,acorn`;
export const BEARS = T.split(/[|\n]/).map((row, i) => { const [head, eye, band, hand, neck, bag] = row.split(','); return { n: i + 1, head, eye, band: band === '1', hand, neck, bag }; });

// 단서: [특징 묶음, 문장, 맞는지, 쉬운 단서인가(구체적인 것)]
export const CLUES = [
  ['head', '🌱 머리에 새싹이 났어요', (b) => b.head === 'S', 1],
  ['head', '👒 챙이 둥근 모자를 썼어요', (b) => b.head === 'H', 1],
  ['head', '🧶 방울 털모자를 썼어요', (b) => b.head === 'B', 1],
  ['head', '🧢 야구 모자를 썼어요', (b) => b.head === 'C', 1],
  ['head', '🎩 모자를 썼어요', (b) => b.head !== 'S', 0],
  ['eye', '👓 동그란 안경을 썼어요', (b) => b.eye === 'G', 1],
  ['eye', '🕶️ 선글라스를 꼈어요', (b) => b.eye === 'SG', 1],
  ['eye', '👀 안경도 선글라스도 없어요', (b) => !b.eye, 0],
  ['band', '🩹 볼에 반창고를 붙였어요', (b) => b.band, 1],
  ['band', '😊 볼에 반창고가 없어요', (b) => !b.band, 0],
  ['hand', '🍀 네잎클로버를 들었어요', (b) => b.hand === 'clover', 1],
  ['hand', '🌸 꽃을 들었어요', (b) => b.hand === 'flower', 1],
  ['hand', '🍪 쿠키를 들었어요', (b) => b.hand === 'cookie', 1],
  ['hand', '👋 빈손으로 손을 흔들어요', (b) => b.hand === 'wave', 1],
  ['hand', '✋ 손에 무언가를 들었어요', (b) => b.hand !== 'wave', 0],
  ['neck', '🦸 망토를 둘렀어요', (b) => b.neck === 'cape', 1],
  ['neck', '🧣 목도리를 했어요', (b) => b.neck === 'scarf', 1],
  ['neck', '🎀 목에 손수건만 맸어요', (b) => b.neck === 'tie', 1],
  ['neck', '🙅 망토를 두르지 않았어요', (b) => b.neck !== 'cape', 0],
  ['bag', '🌰 도토리 가방을 멨어요', (b) => b.bag === 'acorn', 1],
  ['bag', '🎒 배낭을 멨어요', (b) => b.bag === 'pack', 1],
  ['bag', '🚫 가방을 메지 않았어요', (b) => !b.bag, 0],
  ['bag', '👜 가방을 멨어요', (b) => !!b.bag, 0],
];
