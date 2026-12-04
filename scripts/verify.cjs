const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const content=['lessons.js','roadmap-figures.js','beginner.js','lbt.js'].map(file=>fs.readFileSync(path.join(root,'assets/js',file),'utf8')).join('\n');
const context=vm.createContext({});
vm.runInContext(content+';globalThis.slides=FTO_SLIDES;globalThis.demos=FTO_DEMOS;',context);
assert.equal(new Set(context.slides.map(s=>s.id)).size,context.slides.length,'Duplicate slide ID');
for(const slide of context.slides){
  for(const match of slide.html.matchAll(/src="([^"]+)"/g))assert(fs.existsSync(path.join(root,match[1])),'Missing '+match[1]);
  for(const match of slide.html.matchAll(/data-(?:demo|open-case)="([^"]+)"/g))assert(context.demos[match[1]],'Missing demo');
}
const engine=fs.readFileSync(path.join(root,'vendor/fto/src/fto-engine.js'),'utf8').replace(/export /g,'');
vm.runInContext(engine+';globalThis.engine={identityState,applyTokens,parseNotation,FACE_NORMALS};',context);
const bundle=fs.readFileSync(path.join(root,'vendor/fto/src/app.bundle.js'),'utf8');
vm.runInContext(bundle.slice(bundle.indexOf('const eifDot'),bundle.indexOf('function ftoFrameRotation'))+
  ';globalThis.engine.parseNotation=parseFtoImageNotation;',context);
const e=context.engine,identity=e.identityState();
for(const face of Object.keys(e.FACE_NORMALS)){
  assert.deepEqual(e.applyTokens(identity,e.parseNotation(`${face} ${face} ${face}`)),identity);
  assert.deepEqual(e.applyTokens(identity,e.parseNotation(`${face} ${face}'`)),identity);
}
const intermediate = {
  'beginner-collectOrange': "L F L'"
};
const pairCases = ['beginner-pairOne', 'beginner-pairTwo', 'beginner-pairThree'];
for(const [name,demo] of Object.entries(context.demos)){
  const tokens = [...e.parseNotation(demo.scramble), ...e.parseNotation(demo.algorithm)];
  if (name.startsWith('lbt-')) continue; // LBT uses directly painted intermediate positions.
  if (pairCases.includes(name)) {
    const colors = demo.imageState.settings.image.baseColors;
    const result = e.applyTokens(colors,tokens);
    for (const [corner,triangle] of [['U0','U4'],['U2','U3'],['U8','U7']])
      assert.equal(result[corner],result[triangle],name+' did not form a pair');
    continue;
  }
  const target = e.applyTokens(identity,e.parseNotation(intermediate[name] || ''));
  assert.deepEqual(e.applyTokens(identity,tokens),target,name+' did not reach the target');
}
for (const [key, changed] of Object.entries({
  triangleSwap: ['F1','BR1'], triangleCycle: ['F1','BR1','BL3'], triangleReverse: ['F1','BR1','BL2']
})) {
  const demo = context.demos['beginner-'+key];
  const goal = demo.imageState.settings.image.baseColors;
  const start = e.applyTokens(goal,e.parseNotation(demo.scramble));
  assert.deepEqual(Object.keys(goal).filter(id=>goal[id]!==start[id]).sort(),changed.sort(),key);
  if (key !== 'triangleSwap') {
    assert.equal(demo.algorithm.split("(Rw U R' U') Rs' (U R U' R')").length - 1, 2, key+' must use two swaps');
    assert.equal(start.F1,goal[key === 'triangleCycle' ? 'BR1' : 'BL2'],key+' direction');
  }
}
console.log(`${context.slides.length} slides, ${Object.keys(context.demos).length} demos: PASS. Engine inverse/order checks: PASS.`);
