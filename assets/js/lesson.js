(() => {
  const $ = id => document.getElementById(id);
  const select = $('slide-select'), dialog = $('simulator'), frame = $('player');
  const stage = $('stage');
  let page = 0, ready = false, pending = null, opener = null;
  let orderRequest = 0;
  function orderButtons(sequence, number, busy = false) {
    sequence.querySelector('[data-order-step="-1"]').disabled = busy || number === 1;
    sequence.querySelector('[data-order-step="1"]').disabled = busy || number === 7;
    sequence.querySelector('[data-order-target="1"]').disabled = busy || number === 1;
    sequence.querySelector('[data-order-target="7"]').disabled = busy || number === 7;
  }
  function playOrderSequence(player, number = 1, animate = false) {
    const sequence = stage.querySelector('.order-sequence');
    if (!sequence || sequence.hidden || !player.isConnected) return;
    const previous = Number(player.dataset.case.replace('roadmap-',''));
    player.dataset.case = 'roadmap-' + number;
    const entry = FTO_SLIDES.find(s=>s.heading?.startsWith(number+'. '));
    const badge = sequence.querySelector('.order-sequence-title');
    badge.textContent = entry.heading;
    badge.dataset.stage = entry.stageId;
    player.title = entry.heading + ' 3D 관찰';
    const data = editor.caseData(player.dataset.case);
    if (animate) {
      sequence.dataset.busy = 'true';
      orderButtons(sequence,number,true);
      const requestId = ++orderRequest;
      player.dataset.orderRequest = String(requestId);
      player.contentWindow.postMessage({type:'lesson-order-transition',data,
        tokens:number > previous ? data.fromPrevious : data.fromNext,requestId},origin);
    } else {
      delete sequence.dataset.busy;
      orderButtons(sequence,number);
      loadCase(player);
    }
  }
  let controls = null;
  const origin = location.protocol === 'file:' ? '*' : location.origin;
  const requestedStage = new URLSearchParams(location.search).get('stage');
  const linkedSlide = FTO_SLIDES.find(slide => slide.id === location.hash.slice(1));
  const stageId = FTO_SLIDES.find(slide => slide.stageId === requestedStage || slide.id === requestedStage)?.stageId
    ?? linkedSlide?.stageId ?? FTO_SLIDES[0]?.stageId;
  const slides = FTO_SLIDES.filter(slide => slide.stageId === stageId);
  const playbackStates = new WeakMap();
  const playbackIcons = {
    start:'<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d="M5 7h4v34H5zM10 24 27 7v34zm17 0L44 7v34z" /></svg>',
    prev:'<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d="M20 5 4 21l16 15v-9c14-2 22 6 22 17 5-15-2-29-22-30z" /></svg>',
    play:'<svg viewBox="0 0 48 48" class="play-icon" aria-hidden="true"><path fill="currentColor" d="M9 5v38l34-19z" /></svg><svg viewBox="0 0 48 48" class="pause-icon" aria-hidden="true"><path fill="currentColor" d="M9 6h11v36H9zm19 0h11v36H28z" /></svg>',
    next:'<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d="m28 5 16 16-16 15v-9C14 25 6 33 6 44 1 29 8 15 28 14z" /></svg>',
    end:'<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d="M39 7h4v34h-4zM38 24 21 7v34zm-17 0L4 7v34z" /></svg>'
  };
  const playerObserver = new ResizeObserver(entries => entries.forEach(({target}) => syncSlidePlayer(target)));
  function syncSlidePlayer(player) {
    if (!player.dataset.ready || player.classList.contains('observe-player')) return;
    const style = getComputedStyle(player);
    const caption = player.closest('[data-figure]')?.querySelector('.lbt-alg');
    player.contentWindow.postMessage({type:'fto-slide-layout',
      puzzleHeight: Math.max(1, player.clientHeight - (parseFloat(style.getPropertyValue('--player-extra-height')) || 94)),
      fontSize: caption ? parseFloat(getComputedStyle(caption).fontSize) : 20,
      capture: document.body.classList.contains('capture')}, origin);
    if (player.dataset.case === 'beginner-triangleSwap') {
      const oll = stage.querySelector('.oll-player');
      if (oll) {
        oll.style.height = player.clientHeight + 'px';
        oll.contentWindow.postMessage({type:'lesson-oll-layout', capture:document.body.classList.contains('capture'),
          fontSize:caption ? parseFloat(getComputedStyle(caption).fontSize) : 20}, origin);
      }
    }
  }
  const syncSlidePlayers = () => stage.querySelectorAll('.slide-player').forEach(syncSlidePlayer);
  const editor = createLessonEditor(stage, dialog, changedKey => {
    if (!changedKey) { render(); return; }
    if (changedKey) document.getElementById('player-' + changedKey)?.remove();
    editor.refresh();
    for (const player of stage.querySelectorAll('.slide-player[data-ready]')) {
      if (!changedKey || changedKey === player.dataset.case) loadCase(player);
    }
    updateControls();
  }, render);
  select.innerHTML = slides.map((s,i)=>`<option value="${i}">${s.title}</option>`).join('');
  function render() {
    if (!slides.length) {
      $('stage').innerHTML = '<article class="slide" aria-label="빈 슬라이드"></article>';
      select.disabled = true;
      $('prev').disabled = true;
      $('next').disabled = true;
      $('page-count').textContent = '0 / 0';
      document.title = 'FTO Beginner';
      updateControls();
      return;
    }
    const target = location.hash.slice(1) || (requestedStage !== stageId ? requestedStage : null);
    const found = slides.findIndex(s=>s.id === target);
    page = found < 0 ? 0 : found;
    const slide = slides[page];
    playerObserver.disconnect();
    select.value = page;
    stage.innerHTML = `<article class="slide ${slide.className || ''}" aria-labelledby="slide-title">
      <header><h1 id="slide-title" data-stage="${slide.stageId}">${slide.heading ?? slide.title}</h1></header>
      ${slide.html}
    </article>`;
    editor.render(slide.id, slide.note);
    for (const preview of stage.querySelectorAll('[data-open-case], [data-observe-case]')) {
      const observe = Boolean(preview.dataset.observeCase);
      const player = document.createElement('iframe');
      player.className = 'lbt-player slide-player' + (observe ? ' observe-player' : '');
      player.dataset.case = preview.dataset.observeCase || preview.dataset.openCase;
      player.title = editor.caseData(player.dataset.case).title + (observe ? ' 3D 관찰' : ' 재생');
      player.src = 'vendor/fto/case-player-fto.html?slide' + (observe ? '&observe' : '') + '#lbt-inline';
      if (observe) preview.append(player);
      else {
        preview.after(player);
        preview.hidden = true;
        player.closest('[data-figure]')?.classList.add('has-slide-player');
        playerObserver.observe(player);
      }
    }
    select.value = page;
    $('page-count').textContent = `${page+1} / ${slides.length}`;
    $('prev').disabled = page === 0;
    $('next').disabled = page === slides.length-1;
    document.title = `${slide.title} · FTO Beginner`;
    updateControls();
  }
  let fade;
  async function transition() {
    const previous = fade;
    const opacity = previous ? Number(getComputedStyle(previous.overlay).opacity) : 0;
    previous?.animation.cancel();
    const slide = stage.querySelector('.slide');
    if (!slide || editor.active() || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      previous?.overlay.remove();
      fade = null;
      render();
      return;
    }
    const overlay = previous?.overlay || document.createElement('div');
    overlay.className = 'slide-fade';
    overlay.setAttribute('aria-hidden', 'true');
    slide.append(overlay);
    let animation = overlay.animate([{opacity}, {opacity: 1}], {duration: 125, easing: 'ease-in', fill: 'forwards'});
    const current = fade = {overlay, animation};
    try { await animation.finished; } catch { return; }
    render();
    stage.querySelector('.slide').append(overlay);
    animation.cancel();
    animation = overlay.animate([{opacity: 1}, {opacity: 0}], {duration: 175, easing: 'ease-out', fill: 'forwards'});
    current.animation = animation;
    try { await animation.finished; } catch { return; }
    overlay.remove();
    fade = null;
  }
  function go(index) {
    const target = slides[index];
    if (target && index !== page) location.hash = target.id;
  }
  function send(data) { frame.contentWindow.postMessage(data,origin); }
  function loadCase(player) {
    const data = editor.caseData(player.dataset.case);
    player.contentWindow.postMessage({type:'alg-note-player-load', ...data,
      syncOll:player.dataset.case === 'beginner-triangleSwap' && data.algorithm === FTO_DEMOS['beginner-triangleSwap'].algorithm && Boolean(stage.querySelector('.oll-player')),
      shortcutMode:player.closest('.order-sequence') ? 'sequence' : player.classList.contains('observe-player') ? 'observe' : 'playback'}, origin);
    syncSlidePlayer(player);
  }
  function updatePlaybackControl(player) {
    if (!controls || controls.closed) return;
    const row = [...controls.document.querySelectorAll('#control-animations [data-case]')].find(item => item.dataset.case === player.dataset.case);
    const state = playbackStates.get(player);
    if (!row || !state) return;
    row.querySelector('output').textContent = state.progress;
    row.querySelector('select').value = state.speed;
    row.querySelector('.player-speed span').textContent = '배속 ' + state.speed + ' ms ▾';
    for (const button of row.querySelectorAll('[data-action]')) {
      button.disabled = state.disabled[button.dataset.action];
      if (button.dataset.action === 'play') {
        button.dataset.playing = String(state.playing);
        button.title = state.playing ? '일시정지' : '자동 재생';
        button.setAttribute('aria-label', button.title);
      }
    }
  }
  let activeCase = null;
  function close() {
    if (activeCase) {
      activeCase.contentWindow.postMessage({type:'alg-note-player-stop'}, origin);
      activeCase.hidden = true;
      activeCase = null;
    } else send({type:'alg-note-player-stop'});
    pending = null;
    dialog.close();
    opener?.focus();
  }
  function updateControls() {
    if (!controls || controls.closed) return;
    const panel = controls.document;
    panel.getElementById('control-current').textContent = slides[page]?.title ?? '페이지 없음';
    panel.getElementById('control-next-page').textContent = slides[page+1]?.title ?? '다음 페이지 없음';
    panel.getElementById('control-prev').disabled = page === 0;
    panel.getElementById('control-next').disabled = page >= slides.length-1;
    const capturing = document.body.classList.contains('capture');
    panel.getElementById('control-exit').disabled = !capturing;
    const note = editor.slideNote();
    panel.getElementById('control-note-section').hidden = !capturing || !note;
    panel.getElementById('control-note').textContent = note;
    panel.getElementById('control-toc').querySelectorAll('button').forEach((button, index) => {
      if (index === page) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });

    const list = panel.getElementById('control-animations');
    list.replaceChildren();
    for (const player of stage.querySelectorAll('.slide-player:not(.observe-player)')) {
      const demo = editor.caseData(player.dataset.case);
      const item = panel.createElement('li');
      item.dataset.case = player.dataset.case;
      const title = panel.createElement('h3');
      title.textContent = demo.title;
      const algorithm = panel.createElement('p');
      algorithm.textContent = demo.algorithm;
      const buttons = panel.createElement('div');
      buttons.className = 'capture-actions sim-playback-controls';
      for (const [action, label] of Object.entries({start:'처음', prev:'이전 수', play:'자동 재생', next:'다음 수', end:'마지막'})) {
        const button = panel.createElement('button');
        button.type = 'button'; button.dataset.action = action;
        button.title = label; button.setAttribute('aria-label', label);
        button.innerHTML = playbackIcons[action];
        button.disabled = !player.dataset.ready;
        button.onclick = () => player.contentWindow.postMessage({type:'fto-slide-command', action}, origin);
        buttons.append(button);
      }
      const speedLabel = panel.createElement('label');
      speedLabel.className = 'player-speed';
      const speedValue = panel.createElement('span');
      const speed = panel.createElement('select');
      speed.setAttribute('aria-label', demo.title + ' 재생 속도');
      for (const ms of [200, 400, 600, 800]) speed.add(new Option(ms + ' ms', ms));
      speed.value = String(playbackStates.get(player)?.speed || sharedSettings.speed || 400);
      speedValue.textContent = '배속 ' + speed.value + ' ms ▾';
      speed.onchange = () => player.contentWindow.postMessage({type:'fto-slide-command', action:'speed', speed:Number(speed.value)}, origin);
      speedLabel.append(speedValue, speed);
      const progress = panel.createElement('output');
      progress.setAttribute('aria-live', 'polite');
      item.append(title, algorithm, buttons, speedLabel, progress);
      list.append(item);
      updatePlaybackControl(player);
    }
    list.hidden = !list.childElementCount;
    panel.getElementById('control-empty').hidden = !list.hidden;
  }
  function mountControls() {
    const panel = controls.document;
    panel.documentElement.lang = 'ko';
    panel.title = 'FTO 슬라이드 조작';
    for (const file of ['assets/css/capture.css','assets/css/lesson-editor.css','vendor/fto/src/simulator-controls.css']) {
      const stylesheet = panel.createElement('link');
      stylesheet.rel = 'stylesheet';
      stylesheet.href = new URL(file, location.href).href;
      panel.head.append(stylesheet);
    }
    panel.body.className = 'content-panel';
    panel.body.append(panel.importNode($('capture-controls').content, true));
    editor.mount(controls);
    for (const mode of ['edit','capture']) {
      const tab = panel.getElementById(mode + '-tab');
      tab.onclick = () => openControls(mode);
      tab.onkeydown = event => {
        const next = {ArrowLeft:mode === 'edit' ? 'capture' : 'edit', ArrowRight:mode === 'edit' ? 'capture' : 'edit', Home:'edit', End:'capture'}[event.key];
        if (!next) return;
        event.preventDefault();
        event.stopPropagation();
        panel.getElementById(next + '-tab').click();
        panel.getElementById(next + '-tab').focus();
      };
    }
    const toc = panel.getElementById('control-toc');
    slides.forEach((slide, index) => {
      const item = panel.createElement('li');
      const button = panel.createElement('button');
      button.textContent = slide.title;
      button.onclick = () => go(index);
      item.append(button);
      toc.append(item);
    });
    panel.getElementById('control-prev').onclick = () => go(page-1);
    panel.getElementById('control-next').onclick = () => go(page+1);
    panel.getElementById('control-exit').onclick = () => capture(false);
    panel.addEventListener('keydown', event => {
      if (document.body.classList.contains('capture')) handleShortcuts(event);
    });
    const owner = controls;
    owner.addEventListener('pagehide', () => {
      if (controls !== owner) return;
      controls = null;
      editor.setActive(false);
      document.body.classList.remove('capture');
      syncSlidePlayers();
    }, {once:true});
  }
  function openControls(mode) {
    const notice = $('capture-notice');
    notice.hidden = true;
    if (!controls || controls.closed) {
      controls = window.open('', '_blank', 'popup,width=860,height=700');
      if (!controls) {
        notice.textContent = '조작 창을 열 수 없습니다. 브라우저에서 팝업을 허용해 주세요.';
        notice.hidden = false;
        return;
      }
      mountControls();
    }
    for (const name of ['edit','capture']) {
      const active = name === mode;
      const tab = controls.document.getElementById(name + '-tab');
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      controls.document.getElementById(name + '-panel').hidden = !active;
    }
    editor.setActive(mode === 'edit');
    document.body.classList.toggle('capture', mode === 'capture');
    syncSlidePlayers();
    updateControls();
    controls.focus();
  }
  function capture(value) {
    if (value) openControls('capture');
    else if (document.body.classList.contains('capture')) controls?.close();
  }
  async function fullscreen() {
    try { if(document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { $('shortcuts').hidden=false; $('shortcuts').textContent='브라우저의 전체 화면 단축키(F11)를 사용합니다.'; }
  }
  $('prev').onclick=()=>go(page-1); $('next').onclick=()=>go(page+1);
  select.onchange=()=>go(Number(select.value));
  $('edit-slide').onclick = () => editor.active() ? controls?.close() : openControls('edit');
  $('capture').onclick=()=>capture(true); $('fullscreen').onclick=fullscreen;
  $('help').onclick=()=>{const hidden=!$('shortcuts').hidden;$('shortcuts').hidden=hidden;$('help').setAttribute('aria-expanded',String(!hidden));};
  $('close-sim').onclick=close;
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  $('stage').addEventListener('click',event=>{
    const step = event.target.closest('[data-order-step], [data-order-target]');
    if (step) {
      const sequence = stage.querySelector('.order-sequence');
      const player = sequence.querySelector('iframe');
      if (!sequence.dataset.busy && player?.dataset.ready) {
        const current = Number(player.dataset.case.replace('roadmap-',''));
        const number = step.dataset.orderTarget ? Number(step.dataset.orderTarget) : current + Number(step.dataset.orderStep);
        if (number >= 1 && number <= 7) playOrderSequence(player,number,!step.dataset.orderTarget);
      }
      return;
    }
    const toggle = event.target.closest('.order-view-toggle');
    if (toggle) {
      const sequence = stage.querySelector('.order-sequence');
      const all = stage.querySelector('.order-all');
      sequence.querySelector('iframe')?.contentWindow.postMessage({type:'lesson-order-cancel'},origin);
      sequence.hidden = !sequence.hidden;
      all.hidden = !sequence.hidden;
      toggle.title = sequence.hidden ? '순서대로 보기' : '전체 단계 도해 보기';
      toggle.setAttribute('aria-label', toggle.title);
      const player = sequence.querySelector('.slide-player');
      if (!sequence.hidden && player?.dataset.ready) playOrderSequence(player);
      return;
    }
    const preview = event.target.closest('[data-open-case]');
    if (preview) {
      opener = preview;
      const key = preview.dataset.openCase, demo = editor.caseData(key);
      activeCase = document.getElementById('player-' + key);
      if (!activeCase) {
        activeCase = document.createElement('iframe');
        activeCase.className = 'lbt-player';
        activeCase.id = 'player-' + key;
        activeCase.dataset.case = key;
        activeCase.title = demo.title;
        activeCase.src = 'vendor/fto/case-player-fto.html#lbt-inline';
        dialog.append(activeCase);
      }
      frame.hidden = true;
      activeCase.hidden = false;
      if (activeCase.dataset.ready) activeCase.contentWindow.postMessage({type:'alg-note-player-load', ...demo}, origin);
      $('sim-title').textContent = demo.title;
      dialog.showModal();
      return;
    }
    const button=event.target.closest('[data-demo]'); if(!button)return;
    frame.hidden = false;
    opener=button; pending=editor.caseData(button.dataset.demo);
    $('sim-title').textContent=pending.title; dialog.showModal();
    if(ready) send({type:'alg-note-player-load',...pending});
  });
  const fontStorageKey = 'fto-lesson-alg-font-scale-v1';
  const sharedSettings = {fontScale:100};
  try {
    const scale = Number(localStorage.getItem(fontStorageKey));
    if (scale >= 50 && scale <= 200) sharedSettings.fontScale = scale;
  } catch { /* Use the default when storage is unavailable. */ }
  window.addEventListener('message', event => {
    if (event.origin !== (location.protocol === 'file:' ? 'null' : location.origin)) return;
    const player = [...stage.querySelectorAll('.slide-player')].find(item => item.contentWindow === event.source);
    if (!player) return;
    if (event.data?.type === 'lesson-order-complete' && player.dataset.orderRequest === String(event.data.requestId)) {
      const sequence = player.closest('.order-sequence');
      if (sequence && !sequence.hidden) {
        delete sequence.dataset.busy;
        orderButtons(sequence,Number(player.dataset.case.replace('roadmap-','')));
      }
    }
    if (event.data?.type === 'fto-slide-size' && !player.classList.contains('observe-player')) {
      const extra = event.data.extra;
      if (Number.isFinite(extra) && extra >= 0) player.style.setProperty('--player-extra-height', extra + 'px');
    }
    if (event.data?.type === 'fto-slide-state') {
      playbackStates.set(player, event.data.state);
      updatePlaybackControl(player);
    }
  });
  window.addEventListener('message', event => {
    const data = event.data;
    if (event.origin !== (location.protocol === 'file:' ? 'null' : location.origin) ||
        !['fto-settings-request', 'fto-setting-change'].includes(data?.type)) return;
    const players = [frame, ...document.querySelectorAll('iframe.lbt-player, iframe.oll-player')];
    if (!players.some(player => player.contentWindow === event.source)) return;
    if (data.type === 'fto-settings-request') {
      event.source.postMessage({type: 'fto-settings-apply', settings: sharedSettings}, origin);
      return;
    }
    const {key, value} = data;
    const valid = key === 'speed' ? Number.isFinite(value) && value >= 50 && value <= 1000
      : key === 'fontScale' ? Number.isFinite(value) && value >= 50 && value <= 200
      : ['markings', 'symbols'].includes(key) && typeof value === 'boolean';
    if (!valid) return;
    sharedSettings[key] = value;
    if (key === 'fontScale') {
      try { localStorage.setItem(fontStorageKey, String(value)); } catch { /* Keep the setting for this session. */ }
    }
    for (const player of players) {
      player.contentWindow.postMessage({type: 'fto-settings-apply', settings: {[key]: value}}, origin);
    }
  });
  window.addEventListener('message',event=>{
    if (event.origin !== (location.protocol === 'file:' ? 'null' : location.origin)) return;
    if (event.data?.type === 'alg-note-player-ready') {
      const player = [...document.querySelectorAll('.lbt-player')].find(item => item.contentWindow === event.source);
      if (player) {
        player.dataset.ready = 'true';
        if (player === activeCase || stage.contains(player)) loadCase(player);
        if (player.closest('.order-sequence') && !player.dataset.orderInitialized) {
          player.dataset.orderInitialized = 'true'; playOrderSequence(player);
        }
        return;
      }
    }
    if (activeCase && event.source === activeCase.contentWindow && event.origin === (location.protocol === 'file:' ? 'null' : location.origin) &&
        event.data?.type === 'alg-note-player-close') { close(); return; }
    if(event.source!==frame.contentWindow || event.origin!==(location.protocol==='file:'?'null':location.origin))return;
    if(event.data?.type==='alg-note-player-ready') { ready=true; if(pending && dialog.open)send({type:'alg-note-player-load',...pending}); }
    if(event.data?.type==='alg-note-player-close' && dialog.open)close();
  });
  frame.addEventListener('load',()=>send({type:'alg-note-player-check-ready'}));
  window.addEventListener('hashchange',transition);
  const deactivateSimulators = except => {
    for (const player of document.querySelectorAll('.lbt-player, #player')) {
      if (player.contentWindow !== except) player.contentWindow.postMessage({type:'fto-shortcut-deactivate'},origin);
    }
  };
  document.addEventListener('pointerdown',()=>deactivateSimulators());
  window.addEventListener('message',event=>{
    if (event.origin !== (location.protocol === 'file:' ? 'null' : location.origin)) return;
    const player = [...document.querySelectorAll('.lbt-player, #player')].find(p=>p.contentWindow===event.source);
    if (!player) return;
    if (event.data?.type === 'fto-shortcut-activate') deactivateSimulators(event.source);
    if (event.data?.type === 'fto-shortcut-release') { deactivateSimulators(); window.focus(); }
    if (event.data?.type === 'fto-order-key') {
      const sequence = player.closest('.order-sequence');
      if (!sequence || sequence.hidden || sequence.dataset.busy) return;
      const current = Number(player.dataset.case.replace('roadmap-',''));
      const code = event.data.code;
      const next = code === 'Home' ? 1 : code === 'End' ? 7 : code === 'ArrowLeft' ? current-1 : code === 'ArrowRight' ? current+1 : current;
      if (next >= 1 && next <= 7 && next !== current) playOrderSequence(player,next,Math.abs(next-current) === 1);
    }
  });
  function handleShortcuts(event) {
    if(dialog.open || $('figure-editor').open || event.target.matches('input,select,textarea') || event.ctrlKey || event.metaKey || event.altKey)return;
    if(event.key==='ArrowRight' || event.key==='PageDown'){event.preventDefault();go(page+1);}
    else if(event.key==='ArrowLeft' || event.key==='PageUp'){event.preventDefault();go(page-1);}
    else if(event.key==='Home'){event.preventDefault();go(0);}
    else if(event.key==='End'){event.preventDefault();go(slides.length-1);}
    else if(event.key.toLowerCase()==='h' && !event.repeat)capture(!document.body.classList.contains('capture'));
    else if(event.key.toLowerCase()==='f' && event.currentTarget === document && !event.repeat)fullscreen();
    else if(event.key==='Escape')capture(false);
  }
  document.addEventListener('keydown',handleShortcuts);
  window.addEventListener('pagehide',()=>{
    controls?.close();
    controls = null;
  });
  render();
})();
