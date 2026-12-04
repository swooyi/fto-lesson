// Run with Node and Playwright. The PNGs are exports of the bundled case player's canvas.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { applyTokens, parseNotation } from '../vendor/fto/src/fto-engine.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const context = vm.createContext({});
vm.runInContext(read('assets/js/lessons.js') + read('assets/js/beginner.js'), context);
const figures = vm.runInContext('FTO_FIGURES', context);
const out = path.join(root, 'assets/images/beginner');
fs.mkdirSync(out, {recursive: true});
const browser = await chromium.launch({channel: 'chrome'});
try {
  const page = await browser.newPage({viewport: {width: 960, height: 900}});
  for (const [id, figure] of Object.entries(figures)) {
    const key = id.slice('beginner-'.length);
    if (process.argv.length > 2 && !process.argv.slice(2).includes(key)) continue;
    // A new document resets the player's per-session back-face and marking controls.
    await page.goto(pathToFileURL(path.join(root, 'vendor/fto/case-player-fto.html')).href);
    await page.locator('.player-root').waitFor();
    await page.addStyleTag({content: '#sim-canvas {width: 640px !important; height: 640px !important; max-height: none !important; flex: none !important;}'});
    const image = figure.imageState.settings.image;
    const data = {...figure, type: 'alg-note-player-load', imageState: {settings: {image: {...image,
      baseColors: applyTokens(image.baseColors, parseNotation(figure.colorRotation || ''))}}}};
    const png = await page.evaluate(data => {
      window.dispatchEvent(new MessageEvent('message', {source: window, origin: 'null', data}));
      const error = document.getElementById('notation-error');
      if (!error.hidden) throw new Error(error.textContent);
      const canvas = document.getElementById('sim-canvas');
      if (!canvas.width || !canvas.height || !document.querySelector('.player-message').textContent.includes('드래그')) {
        throw new Error('The case player did not render the requested figure.');
      }
      // Keep a consistent scale while trimming the player's orbit/zoom margins.
      const side = Math.min(canvas.width, canvas.height);
      const crop = document.createElement('canvas');
      crop.width = crop.height = Math.ceil(side * (data.imageState.settings.image.showBackFaces ? .88 : .71));
      crop.getContext('2d').drawImage(canvas, (crop.width - canvas.width) / 2, (crop.height - canvas.height) / 2);
      return crop.toDataURL('image/png').split(',')[1];
    }, data);
    fs.writeFileSync(path.join(out, key + '.png'), Buffer.from(png, 'base64'));
  }
} finally {
  await browser.close();
}
