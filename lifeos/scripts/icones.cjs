// Gera o ícone e a imagem de abertura. Precisa do Playwright instalado na máquina.
const { chromium } = require('playwright');
const { join } = require('node:path');
const circulos = `<g style="mix-blend-mode:multiply"><circle cx="400" cy="512" r="212" fill="#A99BD0"/></g><g style="mix-blend-mode:multiply"><circle cx="624" cy="512" r="212" fill="#A3BA98"/></g>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  for (const [nome, fundo] of [['icon', '#F6F2EB'], ['splash', 'transparent']]) {
    await p.setContent(`<style>*{margin:0}body{background:${fundo}}</style><svg width="1024" height="1024" viewBox="${nome === 'icon' ? '0 0 1024 1024' : '180 180 664 664'}">${circulos}</svg>`);
    await p.screenshot({ path: join(__dirname, `../assets/images/${nome}.png`), omitBackground: true });
  }
  await b.close();
})();
