const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const http = require('node:http');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root,'vendor/fto/src/cube-engine.js'),'utf8').replace(/export /g,'') +
  ';globalThis.engine={identityState,solvedState,parseNotation,applyTokens};',context);
const e = context.engine;
const algorithm = "(r U R' U') M (U R U' R')";
const scramble = "R U R' U' M' U R U' r'";
assert.deepEqual(e.applyTokens(e.identityState(),e.parseNotation(scramble+' '+algorithm)),e.identityState());
const start = e.applyTokens(e.solvedState(),e.parseNotation(scramble));
assert.deepEqual(Array.from({length:9},(_,i)=>start['U'+i] === start.U4),[true,true,true,true,true,false,true,false,true]);

(async () => {
  const server = http.createServer((req,res) => {
    const file = path.join(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    fs.readFile(file,(error,body) => {
      if (error) {res.writeHead(404).end();return;}
      const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
      res.setHeader('Content-Type',types[path.extname(file)] || 'application/octet-stream');res.end(body);
    });
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const base of [pathToFileURL(path.join(root,'fto_1.beginner.html')).href,`http://127.0.0.1:${server.address().port}/fto_1.beginner.html`]) {
      for (const width of [1427,390]) {
        const page = await browser.newPage({viewport:{width,height:900}});
        page.setDefaultTimeout(10000);
        const errors = [];
        page.on('pageerror',error=>errors.push(error.message));
        await page.goto(base+'?stage=corner-permutation#triangle-permutation');
        const fto = page.frameLocator('.slide-player[data-case="beginner-triangleSwap"]');
        const cube = page.frameLocator('.oll-player');
        const waitIndex = async (ftoIndex,cubeIndex) => {
          await fto.locator('#sim-progress').filter({hasText:new RegExp(`^${ftoIndex} / 10 단계 · (?:CIF|EIF)$`)}).waitFor({state:'attached'});
          await cube.locator(`.player-root[data-index="${cubeIndex}"][data-fraction="0"]`).waitFor();
        };
        const command = async (player,id) => player.locator('#'+id).click();
        await waitIndex(0,0);
        assert.equal(await cube.locator('#notation-error').isVisible(),false);
        await command(fto,'sim-next'); await waitIndex(1,0); // FTO orientation only.
        await command(cube,'cube-sim-next');
        await cube.locator('.player-root').evaluate(el=>new Promise(resolve=>{
          const check=()=>{const fraction=Number(el.dataset.fraction);if(fraction>.05&&fraction<.95)resolve();else requestAnimationFrame(check);};check();
        }));
        await waitIndex(2,1);
        await cube.locator('#cube-sim-prev').press('ArrowLeft'); await waitIndex(1,0);
        await command(fto,'sim-end'); await waitIndex(10,9);
        await command(cube,'cube-sim-start'); await waitIndex(0,0);
        await fto.locator('.lbt-settings summary').click();
        await fto.locator('.player-speed select').selectOption('200');
        await fto.locator('.lbt-settings summary').click();
        await command(cube,'cube-sim-play');
        await fto.locator('#sim-progress').filter({hasText:/^[2-8] \/ 10/}).waitFor({state:'attached'});
        await command(fto,'sim-play');
        await fto.locator('#sim-play[data-playing="false"]').waitFor();
        await page.waitForTimeout(260); // The current turn finishes when paused.
        const paused = await cube.locator('.player-root').getAttribute('data-index');
        await page.waitForTimeout(260);
        assert.equal(await cube.locator('.player-root').getAttribute('data-index'),paused);
        await command(fto,'sim-play'); await waitIndex(10,9);
        // Replaying from the end and replacing the slide must reset both clocks.
        await command(cube,'cube-sim-play');
        await fto.locator('#sim-progress').filter({hasText:/^[0-8] \/ 10/}).waitFor({state:'attached'});
        await page.locator('#next').click();
        await page.locator('.oll-player').waitFor({state:'detached'});
        await page.locator('#prev').click();
        await waitIndex(0,0);
        const popup = page.waitForEvent('popup');
        await page.locator('#capture').click();
        const controls = await popup;
        await cube.locator('body.slide-capture').waitFor();
        assert.equal(await cube.locator('.sim-playback-controls').isVisible(),false);
        await controls.locator('#control-animations [data-action="end"]').click();
        await waitIndex(10,9);
        assert.equal(await cube.locator('#notation-error').isVisible(),false);
        const size = await cube.locator('html').evaluate(el=>({width:innerWidth,scroll:el.scrollWidth}));
        assert(size.scroll <= size.width,'OLL player horizontal overflow');
        assert.deepEqual(errors,[]);
        await page.screenshot({path:path.join(require('node:os').tmpdir(),`fto-oll-sync-${width}.png`),fullPage:true});
        await controls.close();await page.close();
        console.log(`${base.startsWith('file:')?'file':'http'} ${width}: forward/backward, animated turns, play/pause/restart, navigation, capture controls PASS`);
      }
    }
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
