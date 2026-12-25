// Renders the app icons from favicon.svg with the test Chromium:
//   node tests/make-icons.js
// icons/icon-192.png and icon-512.png are the favicon as drawn (a rounded
// tile); icons/maskable-512.png puts the wheel inside the 80% safe circle on
// a full-bleed background, for launchers that crop icons to their own shape.
const fs = require('fs');
const path = require('path');
const { launch } = require('./helpers');

const root = path.join(__dirname, '..');
const svg = fs.readFileSync(path.join(root, 'favicon.svg'), 'utf8');
const art = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

const page = (size, maskable) => `<!doctype html><html><body style="margin:0;background:${maskable ? '#06060d' : 'transparent'}">
  <img src="${art}" style="display:block;width:${maskable ? size * 0.72 : size}px;height:${maskable ? size * 0.72 : size}px;margin:${maskable ? size * 0.14 : 0}px">
</body></html>`;

(async () => {
  const browser = await launch();
  const jobs = [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['maskable-512.png', 512, true]];
  for (const [file, size, maskable] of jobs) {
    const p = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await p.setContent(page(size, maskable));
    await p.waitForFunction(() => document.images[0].complete);
    await p.screenshot({ path: path.join(root, 'icons', file), omitBackground: !maskable });
    await p.close();
    console.log('icons/' + file);
  }
  await browser.close();
})();
