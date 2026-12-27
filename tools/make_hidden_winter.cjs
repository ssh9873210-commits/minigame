// 숨은 그림 찾기 그림 만들기: node tools/make_hidden_winter.cjs → assets/hidden_winter.png (webp 로 바꿔 씀)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const { HIDDEN } = await import('../js/games/hiddendata.js');
  const base = 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, 'winter_base.webp')).toString('base64');
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1344, height: 756 } });
  await p.setContent(`<body style="margin:0"><svg width="1344" height="756"><defs><filter id="f" color-interpolation-filters="sRGB" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.8"/><feGaussianBlur stdDeviation=".38"/></filter></defs><image href="${base}" width="1344" height="756"/>${HIDDEN.map((h) => `<g filter="url(#f)"><g transform="translate(${h.at[0]} ${h.at[1]}) rotate(${h.at[2]}) scale(${h.at[3]})">${h.art}</g></g>`).join('')}</svg></body>`);
  await p.waitForTimeout(400); await p.screenshot({ path: process.argv[2] || 'hidden_winter.png' }); await b.close();
})();
