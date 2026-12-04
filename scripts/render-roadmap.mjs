import path from 'node:path';
import {readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const engine = process.argv[2] || 'C:/dev/alg-note/image-simulator-engine';
const {STICKERS, identityState, applyOrientationTokens, applyTokens, parseNotation} = await import(pathToFileURL(path.join(engine, 'src/fto-engine.js')));
const {chromium} = createRequire(import.meta.url)('playwright');
const palette = JSON.parse(readFileSync(path.join(engine, 'src/assets/fto-colors.json'), 'utf8'));
const centerFaces = ['U', 'BR', 'F', 'BL'];
const abs = Math.abs;
function center(face) {
  return STICKERS.filter(s => {
    const max = Math.max(...s.position.map(abs));
    if (s.face === face) return max !== 7;
    if (max !== 4) return false;
    const adjacent = [...s.normal];
    const axis = s.position.findIndex(n => abs(n) === 1);
    adjacent[axis] *= -1;
    return STICKERS.some(t => t.face === face && t.normal.every((n,i) => n === adjacent[i]));
  });
}
function triple(axis, sign) {
  return STICKERS.filter(s => {
    const distance = sign * s.position[axis];
    return distance === 7 || (distance === 5 && !centerFaces.includes(s.face));
  });
}
const lastThree = [0,1,2].flatMap(axis => triple(axis,-1));
const stages = [
  {pieces:center('U'), view:'cif', faces:{L:'U', U:'B', F:'R'}},
  {pieces:[...triple(1,1), ...triple(2,1)], view:'cif', faces:{L:'U', U:'B', F:'R'}},
  {pieces:center('BR'), view:'cif', faces:{BL:'U', U:'BR'}},
  {pieces:[...center('F'), ...center('BL')], view:'cif', faces:{U:'F', R:'D', F:'BL'}, setup:'U'},
  {pieces:triple(0,1), view:'cif', faces:{U:'D', L:'BR', R:'F'}},
  {pieces:lastThree.filter(s=>s.face==='D'), view:'cif', faces:{U:'D', R:'F', L:'BR'}, rows: {
    U:'-y---yyyy', R:'-gg-ggggg', F:'--rrrrrrr', L:'-aaaa-aaa',
    B:'o--oooooo', BR:'yyppppppp', D:'wwwwwwwww', BL:'ybybbbbbb'
  }, marks:'U7 U8 BR0 BR1 BL0 BL2'},
  {pieces:lastThree.filter(s=>s.face!=='D' || s.position.some(n=>abs(n)===7)), view:'cif', faces:{U:'D', R:'BL', L:'F'}, rows: {
    U:'yyyyyyyyy', R:'ooooooooo', F:'ppppppppp', L:'ggggggggg',
    B:'aaaaaaaaa', BR:'bbbbbbbbb', D:'wwwwwwwww', BL:'rrrrrrrrr'
  }, marks:'U0 U2 U3 U4 U7 U8 L0 L5 R0 R3 F0 F1 B1 B2 BL0 BL2 BR0 BR1'}
];
// Enumerate physical viewpoints so a change of camera rotates the highlight with the puzzle.
const orientations = [identityState()];
const seen = new Set([Object.values(orientations[0]).join()]);
for (const pose of orientations) for (const move of ['U','V']) {
  const next = applyOrientationTokens(pose,[{move,suffix:''}]);
  const key = STICKERS.map(s=>next[s.id]).join();
  if (!seen.has(key)) {seen.add(key); orientations.push(next);}
}
const browser = await chromium.launch({channel:process.env.FTO_BROWSER_CHANNEL || 'chrome'});
const figures = {};
const sources = [];
function transitionTokens(from, to) {
  const key = values => STICKERS.map(s=>values[s.id]).join();
  const goal = key(to);
  const turns = [[], ...Object.keys(palette.faces).flatMap(move=>['',"'"].map(suffix=>[{move,suffix}]))];
  for (const turn of turns) {
    const queue = [{values:applyTokens(from,turn),tokens:turn}];
    const visited = new Set();
    for (const item of queue) {
      const signature = key(item.values);
      if (signature === goal) return item.tokens;
      if (visited.has(signature)) continue;
      visited.add(signature);
      for (const move of ['Uo','Ro','T']) {
        const token = {move,suffix:''};
        queue.push({values:applyTokens(item.values,[token]),tokens:[...item.tokens,token]});
      }
    }
  }
  throw Error('Cannot connect roadmap states');
}
try {
  const page = await browser.newPage({viewport:{width:960,height:900}});
  async function render(name, view, fills, marked = [], back = false) {
    await page.goto(pathToFileURL(path.join(engine,'case-player-fto.html')).href);
    await page.locator('.player-root').waitFor();
    await page.addStyleTag({content:'#sim-canvas {width:640px !important;height:640px !important;max-height:none !important;flex:none !important;}'});
    const data = {type:'alg-note-player-load',scramble:'',algorithm:'',initialView:view,
        imageState:{settings:{image:{baseColors:fills,colors:palette,stickerTexts:{},
          outlines:Object.fromEntries(marked.map(id=>[id,{color:'#ff4f8b',width:150}])),
          viewpointTokens:{cif:[],eif:[]},showLabels:false,showStickerText:true,
          showFaceSymbols:false,showBackFaces:back,backFaceDistance:54}}}};
    if (name.endsWith('-focus')) figures['roadmap-'+name.replace('-focus','')] = {
      ...data, title:name.replace('-focus','')+'단계 완성', presentation:'simulator', playback:false,
      playbackPreferences:{zoom:1.4}
    };
    const png = await page.evaluate(data => {
      window.dispatchEvent(new MessageEvent('message',{source:window,origin:'null',data}));
      const error = document.getElementById('notation-error');
      if (!error.hidden) throw Error(error.textContent);
      const canvas = document.getElementById('sim-canvas');
      if (!canvas.width || !canvas.height) throw Error('Simulator did not render');
      const crop = document.createElement('canvas');
      crop.width = crop.height = Math.ceil(Math.min(canvas.width,canvas.height)*(data.imageState.settings.image.showBackFaces ? .88 : .71));
      crop.getContext('2d').drawImage(canvas,(crop.width-canvas.width)/2,(crop.height-canvas.height)/2);
      return crop.toDataURL('image/png').split(',')[1];
    },data);
    writeFileSync(path.join(root,'assets/images/beginner/roadmap',name+'.png'),Buffer.from(png,'base64'));
  }
  await render('overview','cif',Object.fromEntries(STICKERS.map(s=>[s.id,palette.faces[s.face]])));
  const done = new Set();
  for (const [index,stage] of stages.entries()) {
    const view = stage.view || 'eif';
    const target = new Set(stage.pieces.map(s=>s.id));
    for (const id of target) done.add(id);
    const template = JSON.parse(readFileSync(path.join(engine,'src/assets/'+(view==='cif'?'fto-template':'fto-eif-template')+'.json'),'utf8'));
    const visible = template.stickers.filter(s=>!template.backPlate.rearFaces.includes(s.face));
    function score(pose) {
      if (stage.front && pose.U0.slice(0,-1)!==stage.front) return -Infinity;
      if (stage.faces && Object.entries(stage.faces).some(([face,source])=>pose[face+'4'].slice(0,-1)!==source)) return -Infinity;
      return visible.reduce((sum,s)=>sum+(target.has(pose[s.id]) ? 100 : done.has(pose[s.id]) ? 1 : 0),0);
    }
    const pose = orientations.reduce((best,next)=>score(next)>score(best)?next:best);
    if (!Number.isFinite(score(pose))) throw Error('No matching viewpoint for stage '+(index+1));
    const state = applyTokens(identityState(),parseNotation(stage.setup || ''));
    const source = id => state[pose[id]];
    sources.push(Object.fromEntries(STICKERS.map(s=>[s.id,source(s.id)])));
    const colorFaces = {y:'D', r:'R', b:'B', g:'F', o:'BL', p:'L', a:'BR', w:'U'};
    const fills = Object.fromEntries(STICKERS.map(s=>[s.id,stage.rows
      ? palette.faces[colorFaces[stage.rows[s.face][Number(s.id.slice(-1))]]] || palette.blank
      : done.has(source(s.id))?palette.faces[source(s.id).slice(0,-1)]:palette.blank]));
    const marked = stage.marks?.split(' ') || STICKERS.filter(s=>target.has(source(s.id))).map(s=>s.id);
    await render(String(index+1),view,fills);
    await render(String(index+1)+'-focus',view,fills,marked);
    if (index === 0) await render('0',view,Object.fromEntries(STICKERS.map(s=>[s.id,palette.blank])));
    console.log(index+1,target.size,done.size);
  }
  if(done.size!==72) throw Error('Roadmap does not reach solved state');
  for (let n=1;n<7;n++) {
    figures['roadmap-'+(n+1)].fromPrevious = transitionTokens(sources[n-1],sources[n]);
    figures['roadmap-'+n].fromNext = transitionTokens(sources[n],sources[n-1]);
  }
  writeFileSync(path.join(root,'assets/js/roadmap-figures.js'),
    '// Generated by scripts/render-roadmap.mjs; shares the thumbnail state.\nObject.assign(FTO_FIGURES, '+JSON.stringify(figures,null,2)+');\n');
} finally {await browser.close();}

