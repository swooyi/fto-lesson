// Run with Node and Playwright, as with render-beginner.mjs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const http = require('node:http');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({});
vm.runInContext(['lessons', 'roadmap-figures', 'beginner', 'lbt'].map(name => fs.readFileSync(path.join(root, 'assets/js', name + '.js'), 'utf8')).join('\n') +
  ';globalThis.slides=FTO_SLIDES;', context);
const slide = context.slides.find(s => s.html.includes('data-open-case="beginner-'));
const lesson = 'fto_1.beginner.html?stage=' + slide.stageId + '#' + slide.id;

async function notationMetrics(player) {
  return player.locator('#notation').evaluate(el => ({height:el.clientHeight, scrollHeight:el.scrollHeight,
    font:parseFloat(getComputedStyle(el).fontSize), overflow:getComputedStyle(el).overflowY,
    canvas:document.getElementById('sim-canvas').clientHeight, viewport:innerHeight,
    content:document.querySelector('.player-root').offsetHeight}));
}

(async () => {
  const server = http.createServer((req, res) => {
    const target = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!target.startsWith(root + path.sep)) return res.writeHead(403).end();
    fs.readFile(target, (error, body) => {
      if (error) return res.writeHead(404).end();
      const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json'};
      res.setHeader('Content-Type', (types[path.extname(target)] || 'application/octet-stream') + '; charset=utf-8');
      res.end(body);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({channel: 'chrome'});
    for (const base of [pathToFileURL(root + path.sep).href, `http://127.0.0.1:${server.address().port}/`]) {
      for (const viewport of [{width:1280, height:900}, {width:390, height:844}]) {
        const page = await browser.newPage({viewport});
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(base + lesson);
        const player = page.frameLocator('.slide-player').first();
        await player.locator('.lbt-settings').waitFor({state:'attached'});
        await player.locator('#sim-next').waitFor({state:'visible'});
        const shortMetrics = await notationMetrics(player);
        assert(shortMetrics.scrollHeight <= shortMetrics.height + 1, 'Short ALG must not scroll');
        await player.locator('#sim-next').click();
        await page.waitForTimeout(750);
        assert.match(await player.locator('#sim-progress').textContent(), /^1\s*\//);
        await player.locator('#sim-start').click();
        await player.locator('.lbt-settings summary').click();
        await player.locator('.player-speed select').selectOption('200');
        assert.equal(await player.locator('#sim-speed').inputValue(), '200');
        assert.equal(await player.locator('.player-options').isVisible(), true);
        const overflow = await player.locator('.player-root').evaluate(el => el.scrollWidth > innerWidth + 1);
        assert.equal(overflow, false, 'Player horizontal overflow');
        await player.locator('.lbt-settings summary').click();
        await page.locator('#edit-slide').click();
        await page.locator('.edit-content').first().click();
        const editor = page.frameLocator('#figure-editor iframe');
        await editor.locator('#lesson-kind:enabled').waitFor();
        assert.equal(await editor.locator('#lesson-kind').inputValue(), 'simulator');
        assert.equal(await editor.locator('#lesson-preview').count(), 0);
        assert.equal(await editor.locator('#single-workspace').isVisible(), false);
        assert.equal(await editor.locator('#sim-canvas').isVisible(), true);
        assert.equal(await editor.locator('body').evaluate(el => el.scrollWidth <= innerWidth + 1), true, 'Simulator editor horizontal overflow');
        await editor.locator('#notation').fill("R2 / Br Bl'");
        await editor.locator('#sim-next').click();
        await page.waitForTimeout(750);
        assert.match(await editor.locator('#sim-progress').textContent(), /^1\s*\//);
        await editor.locator('#mark-scale').evaluate(el => { el.value = '140'; el.dispatchEvent(new Event('input', {bubbles:true})); });
        assert.match(await editor.locator('#sim-progress').textContent(), /^1\s*\//);
        await editor.locator('#sim-face-symbol-size').evaluate(el => { el.value = '150'; el.dispatchEvent(new Event('input', {bubbles:true})); });
        await editor.locator('#lesson-apply').click();
        await page.locator('#figure-editor').waitFor({state:'hidden'});
        const saved = await page.evaluate(() => new Promise((resolve, reject) => {
          const request = indexedDB.open('fto-lesson-figures', 1);
          request.onsuccess = () => {
            const db = request.result;
            const query = db.transaction('figures').objectStore('figures').getAll();
            query.onsuccess = () => { db.close(); resolve(query.result.map(r => ({data:r.data, size:r.blob.size}))); };
            query.onerror = () => reject(query.error);
          };
          request.onerror = () => reject(request.error);
        }));
        assert.equal(saved.length, 1);
        assert.equal(saved[0].data.algorithm, "R2 / Br Bl'");
        assert(saved[0].size > 1000, 'Missing exported still');
        assert(saved[0].data.camera.basis.length === 3, 'Missing camera');
        assert.equal(saved[0].data.imageState.settings.simulator.faceSymbolSize, 150);
        assert.equal(saved[0].data.imageState.settings.image.markScale, 140);
        await player.locator('.lbt-settings').waitFor({state:'attached'});
        assert.equal(await player.locator('#notation').inputValue(), "R2 / Br Bl'");
        assert.equal(await player.locator('#notation-error').isVisible(), false);
        assert.equal(await player.locator('#sim-face-symbol-size').inputValue(), '150');
        assert.equal(await player.locator('#mark-scale').inputValue(), '140');
        await page.locator('.edit-content').first().click();
        await editor.locator('#lesson-kind:enabled').waitFor();
        assert.equal(await editor.locator('#lesson-kind').inputValue(), 'simulator');
        await editor.locator('#lesson-kind').selectOption('image');
        assert.equal(await editor.locator('#sim-canvas').isVisible(), false);
        assert.equal(await editor.locator('#single-workspace').isVisible(), true);
        assert.equal(await editor.locator('body').evaluate(el => el.scrollWidth <= innerWidth + 1), true, 'Image editor horizontal overflow');
        const setup = await editor.locator('#notation').inputValue();
        if (base.startsWith('http:')) await page.screenshot({path:path.join(require('node:os').tmpdir(), `fto-editor-image-${viewport.width}.png`)});
        await editor.locator('#lesson-apply').click();
        await page.locator('#figure-editor').waitFor({state:'hidden'});
        const figure = page.locator('[data-figure]').first();
        assert.equal(await figure.locator('.slide-player').count(), 0);
        assert.equal(await figure.locator('img').isVisible(), true);
        assert.equal(await figure.locator('.lbt-alg').isVisible(), true, 'Static image retains its formula');
        await page.reload();
        await page.locator('#edit-slide').click();
        await page.locator('.edit-content').first().click();
        await editor.locator('#lesson-kind:enabled').waitFor();
        assert.equal(await editor.locator('#lesson-kind').inputValue(), 'image');
        assert.equal(await editor.locator('#sim-canvas').isVisible(), false);
        assert.equal(await editor.locator('#notation').inputValue(), setup);
        assert.equal(await figure.locator('.slide-player').count(), 0, 'Image conversion must survive reload');
        await editor.locator('#lesson-kind').selectOption('simulator');
        assert.equal(await editor.locator('#notation').inputValue(), "R2 / Br Bl'");
        assert.equal(await editor.locator('#lesson-setup').inputValue(), setup);
        assert.equal(await editor.locator('#sim-face-symbol-size').inputValue(), '150');
        if (base.startsWith('http:')) await page.screenshot({path:path.join(require('node:os').tmpdir(), `fto-editor-simulator-${viewport.width}.png`)});
        const longAlg = "R U R' U' ".repeat(12) + "\nL F L' F'\nBr Bl'";
        await editor.locator('#notation').fill(longAlg);
        await editor.locator('#lesson-apply').click();
        await page.locator('#figure-editor').waitFor({state:'hidden'});
        await figure.locator('.slide-player').waitFor();
        await player.locator('.lbt-settings').waitFor({state:'attached'});
        await page.waitForTimeout(200);
        const metrics = await notationMetrics(player);
        assert(metrics.height > 80, 'Long and multiline ALG should grow');
        assert(metrics.scrollHeight <= metrics.height + 1, 'ALG must not scroll');
        assert.equal(metrics.overflow, 'hidden');
        assert(metrics.content <= metrics.viewport + 1, 'Frame must fit ALG and puzzle');
        assert.equal(await figure.locator('.lbt-alg').isVisible(), false, 'No duplicate formula under the player');
        await player.locator('.lbt-settings summary').click();
        await player.locator('#lesson-font-scale').evaluate(el => { el.value = '150'; el.dispatchEvent(new Event('input', {bubbles:true})); });
        await page.waitForTimeout(200);
        const larger = await notationMetrics(player);
        assert(Math.abs(larger.font / metrics.font - 1.5) < .02, 'ALG font scaling');
        assert.equal(larger.canvas, metrics.canvas, 'Font size must preserve puzzle height');
        assert(larger.height > metrics.height, 'Font size should grow ALG area');
        assert(larger.scrollHeight <= larger.height + 1);
        await player.locator('.lbt-settings summary').click();
        await page.setViewportSize({width:viewport.width - 40, height:viewport.height});
        await page.waitForTimeout(200);
        const resized = await notationMetrics(player);
        assert(resized.scrollHeight <= resized.height + 1, 'ALG must fit after resizing');
        assert(resized.content <= resized.viewport + 1);
        await page.setViewportSize(viewport);
        await page.locator('#capture').click();
        await player.locator('body.slide-capture').waitFor();
        assert.equal(await player.locator('#sim-play').isVisible(), false);
        assert.equal(await player.locator('.lbt-settings').isVisible(), false);
        const controls = page.context().pages().find(other => other !== page);
        const rows = controls.locator('#control-animations > li');
        assert.equal(await rows.count(), 2, 'Separate playback controls per case');
        const first = rows.first();
        await first.locator('[data-action="next"]').click();
        await page.waitForTimeout(750);
        assert.match(await first.locator('output').textContent(), /^1\s*\//);
        assert.match(await rows.nth(1).locator('output').textContent(), /^0\s*\//);
        await first.locator('select').selectOption('200');
        assert.equal(await player.locator('#sim-speed').inputValue(), '200');
        await first.locator('[data-action="play"]').click();
        await page.waitForTimeout(300);
        assert.equal(await first.locator('[data-action="play"]').getAttribute('aria-label'), '일시정지');
        await first.locator('[data-action="play"]').click();
        await page.waitForTimeout(750);
        const paused = await first.locator('output').textContent();
        await page.waitForTimeout(300);
        assert.equal(await first.locator('output').textContent(), paused, 'Pause from capture controls');
        await first.locator('[data-action="end"]').click();
        await first.locator('output').filter({hasText:/^54\s*\/\s*54/}).waitFor();
        await first.locator('[data-action="start"]').click();
        await first.locator('output').filter({hasText:/^0\s*\//}).waitFor();
        if (base.startsWith('http:')) await page.screenshot({path:path.join(require('node:os').tmpdir(), `fto-capture-alg-${viewport.width}.png`)});
        await controls.locator('#control-prev').click();
        await page.waitForFunction(id => location.hash !== '#' + id, slide.id);
        await controls.locator('#control-next').click();
        await page.waitForFunction(id => location.hash === '#' + id, slide.id);
        await player.locator('body.slide-capture').waitFor();
        assert.equal(await player.locator('#sim-play').isVisible(), false, 'Capture mode applies after slide navigation');
        await controls.locator('#control-exit').click();
        await player.locator('body:not(.slide-capture)').waitFor();
        assert.equal(await player.locator('#sim-play').isVisible(), true);
        await page.reload();
        await player.locator('#lesson-font-scale').waitFor({state:'attached'});
        await page.waitForTimeout(200);
        assert.equal(await player.locator('#lesson-font-scale').inputValue(), '150', 'Font size survives reload');
        if (base.startsWith('http:')) await page.screenshot({path:path.join(require('node:os').tmpdir(), `fto-engine-${viewport.width}.png`)});
        assert.deepEqual(errors, []);
        console.log(`${base.startsWith('file:') ? 'file' : 'HTTP'} ${viewport.width}x${viewport.height}: editor, conversion, ALG sizing/font persistence and capture playback PASS`);
        await page.close();
      }
    }
  } finally { await browser?.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
