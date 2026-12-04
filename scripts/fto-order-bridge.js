// Lecture-only transitions use the standard simulator's geometry and sticker state.
let lessonOrderRun = 0;
let lessonObserveUntil = 0;
window.addEventListener('lesson-observe-turn',event=>{
  if (performance.now() < lessonObserveUntil || simAnimation) return;
  lessonObserveUntil = performance.now() + 650;
  simCameraMotion.enqueue(()=>{
    const from = simYaw;
    return t=>{
      simYaw = from + event.detail * Math.PI / 6 * t;
      simDraw();
    };
  });
});
window.addEventListener('message', async event => {
  if (event.source !== parent || event.origin !== (location.protocol === 'file:' ? 'null' : location.origin)) return;
  if (event.data?.type === 'alg-note-player-load') { lessonOrderRun++; return; }
  if (event.data?.type === 'lesson-order-cancel') {
    lessonOrderRun++; simAnimation = null; simDraw(); return;
  }
  if (event.data?.type !== 'lesson-order-transition') return;
  const run = ++lessonOrderRun;
  const {data, tokens, requestId} = event.data;
  const target = data.imageState.settings.image;
  simPlaying = false;
  simCameraMotion.cancel();
  const animate = (duration, update) => new Promise(resolve => {
    const start = performance.now();
    const tick = now => {
      if (run !== lessonOrderRun) { resolve(false); return; }
      const t = Math.min(1,(now-start)/duration);
      update(t*t*(3-2*t)); simDraw();
      if (t < 1) requestAnimationFrame(tick); else resolve(true);
    };
    requestAnimationFrame(tick);
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const whole = token => token.move === 'T' || token.move.endsWith('o');
  const axisFor = token => token.move === 'T' ? [0,0,1] : FACE_NORMALS[token.move.replace(/o$/,'')];
  for (let i=0;i<tokens.length;) {
    const token = tokens[i++];
    const group = [token];
    let axis = axisFor(token), angle = simTokenAngle(token);
    if (whole(token)) {
      while (i<tokens.length && whole(tokens[i])) group.push(tokens[i++]);
      const identity = [[1,0,0],[0,1,0],[0,0,1]];
      const columns = group.reduce((basis,move)=>basis.map(v=>rotateFtoPoint(v,axisFor(move),simTokenAngle(move))),identity);
      const matrix = identity.map((_,row)=>columns.map(column=>column[row]));
      ({axis,angle} = ftoFrameRotation({matrix:identity},{matrix}));
    }
    const animation = {token, axis, whole:whole(token), angle:0, notationIndex:null};
    simAnimation = animation;
    if (!await animate(reduced ? 1 : 550,t=>{animation.angle=angle*t;})) return;
    simSources = applyTokens(simSources,group);
    simAnimation = null;
  }
  const from = Object.fromEntries(STICKERS.map(s=>[s.id,state.baseColors[simSources[s.id]]]));
  const oldOutlines = Object.fromEntries(STICKERS.filter(s=>state.outlines[simSources[s.id]])
    .map(s=>[s.id,state.outlines[simSources[s.id]]]));
  simSources = identityState();
  simCaseSources = identityState();
  const rgb = color => [1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  const channels = STICKERS.map(s=>[s.id,rgb(from[s.id]),rgb(target.baseColors[s.id])]);
  if (!await animate(reduced ? 1 : 650,t=>{
    state.baseColors = Object.fromEntries(channels.map(([id,a,b])=>[id,'#'+a.map((v,i)=>Math.round(v+(b[i]-v)*t).toString(16).padStart(2,'0')).join('')]));
    state.outlines = t < .5 ? oldOutlines : {...target.outlines};
  })) return;
  state.baseColors = {...target.baseColors};
  state.outlines = {...target.outlines};
  simDraw();
  parent.postMessage({type:'lesson-order-complete',requestId},location.protocol === 'file:' ? '*' : location.origin);
});
