// Publish the FTO animation clock; the OLL player never runs a separate timer.
let lessonOllEnabled = false;
function lessonOllFrame() {
  if (!lessonOllEnabled || !simPlan) return;
  const animation = simAnimation;
  parent.postMessage({type:'lesson-oll-frame', state:{
    index:simIndex, total:simLength(), playing:simPlaying,
    animation:animation && !animation.frameTurn ? {
      index:animation.notationIndex,
      backward:animation.notationIndex < simIndex,
      fraction:Math.min(1, Math.abs(animation.angle) / (Math.PI * 2 / 3))
    } : null,
    disabled:Object.fromEntries(['start','prev','play','next','end'].map(action => [action, simEl('sim-'+action).disabled]))
  }}, location.protocol === 'file:' ? '*' : location.origin);
}
window.addEventListener('message', event => {
  if (event.source !== parent || event.origin !== (location.protocol === 'file:' ? 'null' : location.origin)) return;
  if (event.data?.type === 'alg-note-player-load') lessonOllEnabled = event.data.syncOll === true;
});
