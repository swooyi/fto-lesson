(() => {
  const origin = location.protocol === 'file:' ? '*' : location.origin;
  const states = new WeakMap();
  const cube = () => document.querySelector('.oll-player');
  const fto = () => document.querySelector('.slide-player[data-case="beginner-triangleSwap"]');
  window.addEventListener('message', event => {
    if (event.origin !== (location.protocol === 'file:' ? 'null' : location.origin)) return;
    const target = cube(), source = fto();
    if (!target || !source) return;
    if (event.source === source.contentWindow && event.data?.type === 'lesson-oll-frame') {
      states.set(source, event.data);
      if (target.dataset.ready) target.contentWindow.postMessage(event.data, origin);
    }
    if (event.source !== target.contentWindow) return;
    if (event.data?.type === 'alg-note-player-ready') {
      target.dataset.ready = 'true';
      target.contentWindow.postMessage({type:'alg-note-player-load',
        algorithm:"(r U R' U') M (U R U' R')", scramble:"R U R' U' M' U R U' r'"}, origin);
      target.closest('figure').classList.add('oll-loaded');
      const caption = source.closest('figure')?.querySelector('.lbt-alg');
      target.contentWindow.postMessage({type:'lesson-oll-layout',capture:document.body.classList.contains('capture'),
        fontSize:caption ? parseFloat(getComputedStyle(caption).fontSize) : 20},origin);
      if (states.has(source)) target.contentWindow.postMessage(states.get(source), origin);
    }
    if (event.data?.type === 'lesson-oll-command' && ['start','prev','play','next','end'].includes(event.data.action)) {
      source.contentWindow.postMessage({type:'fto-slide-command', action:event.data.action}, origin);
    }
  });
})();
