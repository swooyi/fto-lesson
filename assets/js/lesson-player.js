(() => {
  const file = location.protocol === 'file:';
  const origin = file ? '*' : location.origin;
  const byId = id => document.getElementById(id);
  document.body.classList.toggle('on-slide', new URLSearchParams(location.search).has('slide'));
  document.body.classList.toggle('observe-only', new URLSearchParams(location.search).has('observe'));
  const onSlide = document.body.classList.contains('on-slide');
  let shortcutActive = false, shortcutMode = document.body.classList.contains('observe-only') ? 'observe' : 'playback';
  const indicator = document.createElement('span');
  indicator.className = 'sim-shortcut-indicator';
  indicator.setAttribute('role','img');
  document.body.append(indicator);
  function setShortcutActive(active) {
    shortcutActive = active;
    document.body.classList.toggle('sim-shortcuts-active',active);
    indicator.setAttribute('aria-label',active ? '시뮬레이터 단축키 활성' : '시뮬레이터');
    indicator.title = active ? '시뮬레이터 단축키 활성' : '클릭하여 시뮬레이터 단축키 활성화';
  }
  setShortcutActive(false);
  document.addEventListener('pointerdown',event=>{
    if (!event.target.closest('.player-root')) return;
    setShortcutActive(true);
    parent.postMessage({type:'fto-shortcut-activate'},origin);
  });
  window.addEventListener('blur',()=>setShortcutActive(false));
  window.addEventListener('keydown',event=>{
    if (!['ArrowLeft','ArrowRight','Home','End','Space','KeyR','Escape'].includes(event.code)) return;
    if (event.target.closest('input,select,textarea,[contenteditable="true"]') || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (!shortcutActive || event.repeat) return;
    if (event.code === 'Escape') {
      setShortcutActive(false);
      parent.postMessage({type:'fto-shortcut-release'},origin);
      return;
    }
    if (event.code === 'KeyR') { byId('sim-camera').click(); return; }
    if (shortcutMode === 'sequence') {
      parent.postMessage({type:'fto-order-key',code:event.code},origin);
    } else if (shortcutMode === 'observe') {
      if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
        window.dispatchEvent(new CustomEvent('lesson-observe-turn',{detail:event.code === 'ArrowLeft' ? -1 : 1}));
      }
    } else {
      const action = {ArrowLeft:'prev',ArrowRight:'next',Home:'start',End:'end',Space:'play'}[event.code];
      if (action) {
        const control = byId('sim-'+action);
        if (control && !control.disabled) control.click();
      }
    }
  },true);
  let baseFontSize = 20, fontScale = 100, layoutFrame, lastExtra, lastState;
  let highlightTimer, completed = false;
  function resetFinalHighlight() {
    clearTimeout(highlightTimer);
    completed = false;
    document.body.classList.remove('lesson-highlight-finished');
  }
  const share = (key, value) => parent.postMessage({type: 'fto-setting-change', key, value}, origin);
  function reportState() {
    if (!onSlide || !byId('sim-play')) return;
    const buttons = Object.fromEntries(['start', 'prev', 'play', 'next', 'end'].map(action => [action, byId('sim-' + action).disabled]));
    const state = {progress: byId('sim-progress').textContent, playing: byId('sim-play').dataset.playing === 'true',
      speed: Number(byId('sim-speed').value), disabled: buttons};
    const progress = state.progress.match(/^(\d+)\s*\/\s*(\d+)/);
    const atEnd = progress && Number(progress[1]) > 0 && progress[1] === progress[2] && !state.playing && !buttons.prev;
    if (!atEnd) resetFinalHighlight();
    else if (!completed) {
      completed = true;
      highlightTimer = setTimeout(() => document.body.classList.add('lesson-highlight-finished'), 1000);
    }
    const signature = JSON.stringify(state);
    if (signature === lastState) return;
    lastState = signature;
    parent.postMessage({type: 'fto-slide-state', state}, origin);
  }
  function layout() {
    cancelAnimationFrame(layoutFrame);
    layoutFrame = requestAnimationFrame(() => {
      const root = document.querySelector('.player-root');
      if (!onSlide || !root || document.body.classList.contains('observe-only')) return;
      const notation = byId('notation');
      root.style.setProperty('--lesson-alg-font-size', baseFontSize * fontScale / 100 + 'px');
      notation.style.height = '0px';
      const style = getComputedStyle(notation);
      notation.style.height = Math.ceil(notation.scrollHeight + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)) + 'px';
      const extra = Math.ceil(root.getBoundingClientRect().height - byId('sim-canvas').getBoundingClientRect().height) + 2;
      if (extra !== lastExtra) {
        lastExtra = extra;
        parent.postMessage({type: 'fto-slide-size', extra}, origin);
      }
    });
  }
  document.addEventListener('input', event => {
    if (event.target.id === 'sim-speed-range') share('speed', Number(event.target.value));
    if (event.target.id === 'lesson-font-scale') share('fontScale', Number(event.target.value));
  });
  document.addEventListener('change', event => {
    const {id, value, checked} = event.target;
    if (event.target.matches('.player-speed select')) share('speed', Number(value));
    if (id === 'sim-speed') share('speed', Number(value));
    if (id === 'player-markings') share('markings', checked);
    if (id === 'player-symbols') share('symbols', checked);
    reportState();
  });
  window.addEventListener('message', event => {
    if (event.source !== parent || event.origin !== (file ? 'null' : origin)) return;
    if (event.data?.type === 'fto-shortcut-deactivate') setShortcutActive(false);
    if (event.data?.type === 'alg-note-player-load') {
      shortcutMode = event.data.shortcutMode || (document.body.classList.contains('observe-only') ? 'observe' : 'playback');
      resetFinalHighlight();
      const root = document.querySelector('.player-root');
      if (location.hash === '#lbt-inline' && !root.querySelector('.lbt-settings')) {
        const settings = document.createElement('details');
        settings.classList.add('lbt-settings');
        const summary = document.createElement('summary');
        summary.textContent = '세부 설정';
        settings.append(summary, root.querySelector('.player-speed'), root.querySelector('.player-settings'));
        const font = document.createElement('label');
        font.className = 'lesson-font-setting';
        font.innerHTML = 'ALG 글자 크기 <input id="lesson-font-scale" type="range" min="50" max="200" step="10" value="100"><output id="lesson-font-value">100%</output>';
        settings.append(font);
        const puzzle = root.querySelector('.player-puzzle');
        const info = root.querySelector('.player-info');
        root.append(byId('sim-canvas'), root.querySelector('.sim-playback-controls'), root.querySelector('.player-notation'), settings);
        puzzle.remove();
        info.remove();
        new ResizeObserver(layout).observe(root);
        new MutationObserver(reportState).observe(root.querySelector('.sim-playback-controls'), {subtree:true, childList:true, attributes:true, attributeFilter:['disabled', 'data-playing']});
      }
      parent.postMessage({type: 'fto-settings-request'}, origin);
      layout();
      reportState();
    }
    if (event.data?.type === 'fto-slide-layout' && onSlide) {
      const {puzzleHeight, fontSize, capture} = event.data;
      document.body.classList.toggle('slide-capture', Boolean(capture));
      if (capture) document.querySelector('.lbt-settings')?.removeAttribute('open');
      document.body.style.setProperty('--lesson-puzzle-height', puzzleHeight + 'px');
      baseFontSize = fontSize;
      layout();
    }
    if (event.data?.type === 'fto-slide-command' && onSlide) {
      const {action, speed} = event.data;
      if (['start', 'prev', 'play', 'next', 'end'].includes(action)) byId('sim-' + action).click();
      if (action === 'speed' && [200, 400, 600, 800].includes(speed)) {
        byId('sim-speed').value = speed;
        document.querySelector('.player-speed select').value = speed;
      }
      reportState();
    }
    if (event.data?.type !== 'fto-settings-apply') return;
    const {speed, markings, symbols, fontScale: scale} = event.data.settings;
    if (scale !== undefined) {
      fontScale = scale;
      if (byId('lesson-font-scale')) {
        byId('lesson-font-scale').value = scale;
        byId('lesson-font-value').textContent = scale + '%';
      }
      layout();
    }
    if (speed !== undefined) {
      byId('sim-speed').value = speed;
      byId('sim-speed-range').value = speed;
      document.querySelector('.player-speed select').value = speed;
    }
    for (const [id, checked] of [['player-markings', markings], ['player-symbols', symbols]]) {
      const input = byId(id);
      if (!input.disabled && checked !== undefined && input.checked !== checked) {
        input.checked = checked;
        input.onchange();
      }
    }
    reportState();
  });
  document.fonts.ready.then(layout);
})();
