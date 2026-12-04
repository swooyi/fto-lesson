const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({});
vm.runInContext(['lessons', 'roadmap-figures', 'beginner', 'lbt'].map(name => fs.readFileSync(path.join(root, 'assets/js', name + '.js'), 'utf8')).join('\n') + ';globalThis.slides=FTO_SLIDES;', context);
const slide = context.slides.find(s => s.title.includes('코너 먼저 맞추기'));
(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const viewport of [{width:1427,height:763}, {width:1920,height:1080}, {width:390,height:844}]) {
      const page = await browser.newPage({viewport, deviceScaleFactor:1.25});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(pathToFileURL(path.join(root, 'fto_1.beginner.html')).href + '?stage=' + slide.stageId + '#' + slide.id);
      const popupPromise = page.waitForEvent('popup');
      await page.locator('#capture').click();
      const controls = await popupPromise;
      const players = page.locator('.slide-player:not(.observe-player)');
      for (let index = 0; index < await players.count(); index++) {
        const player = page.frameLocator('.slide-player:not(.observe-player)').nth(index);
        await player.locator('body.slide-capture').waitFor();
        await page.waitForTimeout(300);
        const metrics = await player.locator('.player-root').evaluate(el => ({
          viewport:[innerWidth, innerHeight], root:[el.offsetWidth, el.offsetHeight],
          scroll:[document.documentElement.scrollWidth, document.documentElement.scrollHeight],
          overflowing:[...document.querySelectorAll('.player-root *')].filter(n => n.getBoundingClientRect().right > innerWidth + 1).map(n => [n.id,n.className,n.getBoundingClientRect().right])
        }));
        assert(metrics.scroll[0] <= metrics.viewport[0], 'Horizontal scrollbar');
        assert(metrics.scroll[1] <= metrics.viewport[1], 'Vertical scrollbar');
        assert(metrics.root[1] <= metrics.viewport[1], 'Player content must fit without clipping');
        assert.deepEqual(metrics.overflowing, [], 'Player content must fit the width');
        const notation = await player.locator('#notation').evaluate(el => ({height:el.clientHeight, content:el.scrollHeight}));
        assert(notation.content <= notation.height, 'ALG content must fit without clipping');
      }
      assert.equal(await controls.locator('#control-animations button svg').count(), 18);
      assert.equal(await controls.locator('#control-animations .player-speed').count(), 3);
      if (viewport.width === 1427) {
        const row = controls.locator('#control-animations > li').first();
        const player = page.frameLocator('.slide-player:not(.observe-player)').first();
        const highlighted = () => player.locator('.notation-current').evaluate(el => getComputedStyle(el).boxShadow !== 'none');
        await row.locator('[data-action="end"]').click();
        await row.locator('output').filter({hasText:/^4\s*\/\s*4/}).waitFor();
        await row.locator('[data-action="prev"]').click();
        await row.locator('output').filter({hasText:/^3\s*\/\s*4.*CIF$/}).waitFor();
        await row.locator('[data-action="next"]').click();
        await row.locator('output').filter({hasText:/^4\s*\/\s*4.*CIF$/}).waitFor();
        await page.waitForTimeout(450);
        assert.equal(await highlighted(), true, 'Keep the last turn highlighted briefly');
        await page.waitForTimeout(700);
        assert.equal(await highlighted(), false, 'Clear the final highlight after one second');
        await row.locator('[data-action="prev"]').click();
        await row.locator('output').filter({hasText:/^3\s*\/\s*4.*CIF$/}).waitFor();
        assert.equal(await highlighted(), true, 'Restore highlighting when stepping back');
        await page.waitForTimeout(1100);
        assert.equal(await highlighted(), true, 'Keep intermediate-turn highlighting');
        await row.locator('[data-action="start"]').click();
        await row.locator('output').filter({hasText:/^0\s*\//}).waitFor();
        await row.locator('select').selectOption('200');
        await row.locator('[data-action="play"]').click();
        await row.locator('output').filter({hasText:/^4\s*\/\s*4.*CIF$/}).waitFor();
        await page.waitForTimeout(1150);
        assert.equal(await highlighted(), false, 'Autoplay completion also clears highlighting');
        await row.locator('[data-action="start"]').click();
        await row.locator('output').filter({hasText:/^0\s*\//}).waitFor();
        console.log('Final highlight: manual/autoplay completion clears after 1 second; stepping back restores highlighting PASS');
      }
      await page.screenshot({path:path.join(require('node:os').tmpdir(), `fto-tcp-capture-${viewport.width}.png`)});
      await controls.screenshot({path:path.join(require('node:os').tmpdir(), `fto-capture-controls-${viewport.width}.png`)});
      assert.deepEqual(errors, []);
      console.log(`TCP capture ${viewport.width}x${viewport.height}, 125% pixel density: no scroll/clipping, original control icons and speed menu PASS`);
      await controls.close();
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
