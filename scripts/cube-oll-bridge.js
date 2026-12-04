function initLessonOllPlayer() {
  const origin = location.protocol === 'file:' ? '*' : location.origin;
  const root = document.querySelector('.player-root');
  const notation = root.querySelector('.player-notation');
  const playback = root.querySelector('.sim-playback-controls');
  const hidden = document.createElement('div');
  hidden.hidden = true;
  hidden.append(...root.children);
  root.replaceChildren(cubeCanvas, notation, playback, hidden);
  const request = action => parent.postMessage({type:'lesson-oll-command', action}, origin);
  // Capture controls before the standalone player can start its own animation.
  document.addEventListener('click', event => {
    const button = event.target.closest('.sim-playback-controls button');
    if (!button) return;
    event.preventDefault(); event.stopImmediatePropagation();
    request(button.id.replace('cube-sim-', ''));
  }, true);
  document.addEventListener('keydown', event => {
    if (event.target.closest('input,textarea,select') || event.ctrlKey || event.metaKey || event.altKey) return;
    const action = {Space:'play',ArrowLeft:'prev',ArrowRight:'next',Home:'start',End:'end'}[event.code];
    if (!action) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (!event.repeat) request(action);
  }, true);
  let current, baseFontSize = 20, fontScale = 100;
  const font = () => document.body.style.setProperty('--oll-font-size', baseFontSize * fontScale / 100 + 'px');
  const draw = () => {
    if (!current) return;
    cubeIndex = Math.max(0, Math.min(cubeSteps.length, current.index - 1));
    cubeSources = cubeStateAt(cubeIndex);
    cubePlaying = current.playing;
    cubeAnimation = null;
    const animation = current.animation;
    const index = animation ? animation.index - 1 : cubeIndex - 1;
    if (animation && index >= 0 && index < cubeSteps.length) {
      const token = animation.backward ? invertTokens([cubeSteps[index]])[0] : cubeSteps[index];
      cubeAnimation = {token, axis:cubeTurnAxis(token.move), angle:cubeTurnAngle(token)*animation.fraction};
    }
    cubeDraw();
    [...document.querySelectorAll('#player-algorithm span')].forEach((span, i) => span.classList.toggle('notation-current', i === index));
    for (const action of ['start','prev','play','next','end']) $('cube-sim-'+action).disabled = current.disabled[action];
    root.dataset.index = String(cubeIndex);
    root.dataset.fraction = String(animation?.fraction || 0);
  };
  window.addEventListener('message', event => {
    if (event.source !== parent || event.origin !== (location.protocol === 'file:' ? 'null' : location.origin)) return;
    if (event.data?.type === 'alg-note-player-load') {
      const colors = {...FACE_COLORS, U:'#fff100', D:'#ffffff'};
      state.base = Object.fromEntries(cubeGeometry(3).map(({id,position}) =>
        [id, position[1] === 1 && id[0] !== 'U' ? '#424242' : colors[id[0]]]));
      state.showBackFaces = false;
      cubeDraw();
    }
    if (event.data?.type === 'lesson-oll-frame') { current = event.data.state; draw(); }
    if (event.data?.type === 'lesson-oll-layout') {
      document.body.classList.toggle('slide-capture', Boolean(event.data.capture));
      baseFontSize = event.data.fontSize;
      font();
    }
    if (event.data?.type === 'fto-settings-apply' && event.data.settings.fontScale !== undefined) {
      fontScale = event.data.settings.fontScale;
      font();
    }
  });
  parent.postMessage({type:'fto-settings-request'},origin);
}
