function createLessonEditor(stage, simulator, onChange, redraw) {
  const toggle = document.getElementById('edit-slide');
  const editor = document.getElementById('figure-editor');
  const frame = editor.querySelector('iframe');
  const status = document.getElementById('edit-status');
  const guide = document.getElementById('layout-guide');
  const snap = document.getElementById('snap-grid');
  const scaleOutput = document.getElementById('figure-scale');
  const file = location.protocol === 'file:';
  const origin = file ? '*' : location.origin;
  const edits = new Map();
  const layoutKey = 'fto-lesson-layout-v1';
  let layout = {}, slideId, selected, session, dbPromise;
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  try { layout = JSON.parse(localStorage.getItem(layoutKey)) || {}; } catch { /* Defaults work without storage. */ }
  snap.checked = layout.snap !== false;
  snap.onchange = () => {
    layout.snap = snap.checked;
    document.body.classList.toggle('snap-grid', snap.checked);
    saveLayout();
  };
  const defaultPosition = {x: 0, y: 0, scale: .8};
  const figureLayout = key => layout[slideId]?.[key] || defaultPosition;
  const active = () => document.body.classList.contains('editing-slide');

  function database() {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open('fto-lesson-figures', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('figures', {keyPath: 'id'});
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return dbPromise;
  }

  async function transact(mode, operation) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('figures', mode);
      const request = operation(tx.objectStore('figures'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  }

  function saveLayout() {
    try { localStorage.setItem(layoutKey, JSON.stringify(layout)); }
    catch { status.textContent = '이 브라우저에서 배치를 저장할 수 없습니다.'; }
  }

  async function writeMedia(key, record) {
    await transact('readwrite', store => record ? store.put(record) : store.delete(key));
    if (record) installEdit(record);
    else if (edits.has(key)) {
      URL.revokeObjectURL(edits.get(key).url);
      edits.delete(key);
    }
    document.getElementById('player-' + key)?.remove();
  }
  const content = createSlideContentPanel(stage, redraw, {
    get: key => edits.get(key)?.record,
    write: writeMedia
  }, select);

  function caseData(key) {
    const original = FTO_FIGURES[key] || FTO_DEMOS[key] || content.addedCase(key);
    const saved = edits.get(key);
    const data = saved ? {...original, ...saved.data, colorRotation: undefined} : original;
    if (original?.playback === false) {
      return {...data, presentation: 'simulator', playback: false, scramble: '', algorithm: '',
        imageState: {...data.imageState, settings: {...data.imageState.settings,
          image: {...data.imageState.settings.image, showBackFaces: false}}}};
    }
    return data && {...data, presentation: data.presentation || (FTO_DEMOS[key] || content.addedCase(key) ? 'simulator' : 'image')};
  }

  function displayEdit(figure) {
    const key = figure.dataset.figure;
    const edit = edits.get(key);
    if (!edit) return;
    const img = figure.querySelector('img');
    if (!img) return;
    img.src = edit.url;
    const button = img.closest('[data-open-case]');
    if (edit.data.presentation === 'image' && button) button.replaceWith(img);
    if (edit.data.presentation === 'simulator' && !button) {
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'lbt-preview';
      play.dataset.openCase = key;
      play.setAttribute('aria-label', (caseData(key).title || img.alt) + ' 시뮬레이터 열기');
      const icon = document.createElement('span');
      icon.textContent = '▶';
      img.replaceWith(play);
      play.append(img, icon);
    }
    const formula = figure.querySelector('.lbt-alg code');
    if (formula) formula.textContent = edit.data.algorithm;
  }

  function positionFigure(figure, position) {
    figure.style.setProperty('--figure-x', position.x);
    figure.style.setProperty('--figure-y', position.y);
    figure.style.setProperty('--figure-scale', position.scale);
    const percent = Math.round(position.scale * 100) + '%';
    const handle = figure.querySelector('.figure-resize');
    if (handle) handle.dataset.scale = percent;
    if (figure === selected?.closest('[data-figure]')) scaleOutput.value = percent;
  }

  function commitPosition(page, key, next) {
    const previous = layout[page]?.[key];
    const from = previous || defaultPosition, to = next || defaultPosition;
    if (from.x === to.x && from.y === to.y && from.scale === to.scale) return;
    return content.change({page, apply(forward) {
      const value = forward ? next : previous;
      const updated = {...layout, [page]:{...layout[page]}};
      if (value) updated[page][key] = value;
      else delete updated[page][key];
      localStorage.setItem(layoutKey, JSON.stringify(updated));
      layout = updated;
      if (page === slideId) {
        const figure = stage.querySelector('[data-figure="' + CSS.escape(key) + '"]');
        if (figure) positionFigure(figure, figureLayout(key));
      }
    }});
  }

  function select(node) {
    selected?.classList.remove('edit-selected');
    selected = node;
    selected?.classList.add('edit-selected');
    const figure = node?.closest('[data-figure]');
    scaleOutput.value = figure ? Math.round(figureLayout(figure.dataset.figure).scale * 100) + '%' : '';
  }

  function setActive(value) {
    document.body.classList.toggle('editing-slide', value);
    toggle.setAttribute('aria-pressed', String(value));
    toggle.textContent = value ? '편집 완료' : '슬라이드 편집';
    status.hidden = !value;
    guide.hidden = !value;
    document.body.classList.toggle('snap-grid', value && snap.checked);
  }

  function drag(event, move, finish) {
    if (event.button !== 0) return;
    event.preventDefault();
    const target = event.currentTarget;
    const id = event.pointerId;
    const {clientX: x, clientY: y} = event;
    let dragging = false;
    target.setPointerCapture(id);
    const update = next => {
      if (next.pointerId !== id) return;
      const dx = next.clientX - x, dy = next.clientY - y;
      if (!dragging && Math.hypot(dx, dy) < 5) return;
      dragging = true;
      move(dx, dy);
    };
    const done = next => {
      if (next.pointerId !== id) return;
      target.removeEventListener('pointermove', update);
      target.removeEventListener('lostpointercapture', done);
      if (dragging) finish();
    };
    target.addEventListener('pointermove', update);
    target.addEventListener('lostpointercapture', done);
  }

  function arrange(figure, event, resizing = false) {
    const page = slideId;
    const key = figure.dataset.figure;
    const original = {...figureLayout(key)};
    const slideElement = figure.closest('.slide');
    const slide = slideElement.getBoundingClientRect();
    const style = getComputedStyle(slideElement);
    const unitX = slide.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const box = figure.getBoundingClientRect();
    const centerX = box.left + box.width / 2;
    const centerY = box.top + box.height / 2;
    const unitY = unitX * .5625;
    const startWidth = figure.offsetWidth;
    let position = original;
    drag(event, (dx, dy) => {
      if (resizing) {
        const scale = original.scale + (dx + dy) / startWidth;
        position = {...original, scale: clamp(snap.checked ? Math.round(scale * 20) / 20 : scale, .35, 2.5)};
      } else {
        const cell = unitX / 40;
        const align = value => snap.checked ? Math.round(value / cell) * cell : value;
        const left = centerX - slide.left, top = centerY - slide.top;
        position = {...original,
          x: original.x + (clamp(align(left + dx), cell, slide.width - cell) - left) / unitX,
          y: original.y + (clamp(align(top + dy), cell, Math.floor(slide.height / cell - 1) * cell) - top) / unitY};
      }
      positionFigure(figure, position);
    }, () => {
      if (position === original) return;
      positionFigure(figure, figureLayout(key));
      commitPosition(page, key, position);
    });
  }

  function open(figure) {
    const key = figure.dataset.figure;
    content.selectNode(figure);
    document.getElementById('figure-editor-title').textContent = caseData(key).title;
    session = {key, page:slideId, sent: false};
    editor.showModal();
    frame.src = 'vendor/fto/image-gen-fto.html';
  }

  function render(id, note) {
    slideId = id;
    select(null);
    content.render(id, note);
    for (const figure of stage.querySelectorAll('[data-figure]')) {
      displayEdit(figure);
      const image = figure.querySelector('img');
      if (image) image.draggable = false;
      const actions = document.createElement('div');
      actions.className = 'figure-edit-actions';
      actions.innerHTML = '<button type="button" class="edit-content">FTO 편집</button><button type="button" class="reset-figure">배치 초기화</button>';
      const resize = document.createElement('button');
      resize.type = 'button';
      resize.className = 'figure-resize';
      resize.setAttribute('aria-label', '도해 크기 조절');
      resize.textContent = '↘';
      figure.append(actions, resize);
      positionFigure(figure, figureLayout(figure.dataset.figure));
      const editButton = actions.querySelector('.edit-content');
      if (FTO_FIGURES[figure.dataset.figure] || content.addedCase(figure.dataset.figure)) editButton.onclick = () => open(figure);
      else editButton.remove();
      const play = figure.querySelector('[data-open-case]');
      if (play) {
        const popup = document.createElement('button');
        popup.type = 'button';
        popup.textContent = '재생 창 배치';
        popup.onclick = () => play.click();
        actions.append(popup);
      }
      actions.querySelector('.reset-figure').onclick = () => {
        commitPosition(slideId, figure.dataset.figure, null);
      };
      resize.onpointerdown = event => { event.stopPropagation(); arrange(figure, event, true); };
      figure.onpointerdown = event => {
        if (active() && !event.target.closest('.figure-edit-actions')) arrange(figure, event);
      };
      resize.onkeydown = event => {
        if (!event.key.startsWith('Arrow')) return;
        event.preventDefault(); event.stopPropagation();
        const key = figure.dataset.figure;
        const position = {...figureLayout(key)};
        const change = ['ArrowUp', 'ArrowRight'].includes(event.key) ? .05 : -.05;
        const scale = position.scale + change;
        position.scale = clamp(snap.checked ? Math.round(scale * 20) / 20 : scale, .35, 2.5);
        commitPosition(slideId, key, position);
      };
    }
  }

  const closeEditor = () => editor.close();
  document.getElementById('close-figure-editor').onclick = closeEditor;
  editor.addEventListener('close', () => {
    session = null;
    frame.removeAttribute('src');
    if (selected?.isConnected) selected.querySelector('.edit-content')?.focus();
  });
  window.addEventListener('message', async event => {
    if (!session || event.source !== frame.contentWindow || event.origin !== (file ? 'null' : origin)) return;
    const current = session;
    const {key} = current;
    if (event.data?.type === 'lesson-fto-ready' && !current.sent) {
      current.sent = true;
      event.source.postMessage({type: 'lesson-fto-load', data: caseData(key)}, origin);
    }
    if (event.data?.type !== 'lesson-fto-apply' || !current.sent || current.saving) return;
    const {blob} = event.data;
    const data = {...event.data.data};
    if (!(blob instanceof Blob) || blob.type !== 'image/png') return;
    if (caseData(key).playback === false) {
      data.presentation = 'simulator';
      data.playback = false;
      data.scramble = data.algorithm = '';
      data.imageState.settings.image.showBackFaces = false;
    }
    current.saving = true;
    const previous = edits.get(key)?.record;
    const saved = await content.change({page:current.page, async apply(forward) {
      await writeMedia(key, forward ? {id:key, data, blob} : previous);
      if (current.page === slideId) redraw();
      onChange(key);
    }});
    if (saved) {
      if (session === current) closeEditor();
    } else {
      current.saving = false;
      if (session === current) event.source.postMessage({type: 'lesson-fto-error', error: '편집 결과를 저장할 수 없습니다.'}, origin);
    }
  });
  function installEdit(record) {
    const {id, data, blob} = record;
    if (edits.has(id)) URL.revokeObjectURL(edits.get(id).url);
    edits.set(id, {record, data, url: URL.createObjectURL(blob)});
  }
  transact('readonly', store => store.getAll()).then(records => {
    for (const record of records) installEdit(record);
    onChange();
  }).catch(() => { status.textContent = '이 브라우저에서 도해 편집 결과를 불러오거나 저장할 수 없습니다.'; });

  function positionSimulator() {
    const box = layout.simulator;
    if (!box) return;
    const w = clamp(box.w * innerWidth, Math.min(280, innerWidth), innerWidth);
    const h = clamp(box.h * innerHeight, Math.min(230, innerHeight), innerHeight);
    simulator.style.width = w + 'px';
    simulator.style.height = h + 'px';
    simulator.style.left = clamp(box.x * innerWidth, 0, innerWidth - w) + 'px';
    simulator.style.top = clamp(box.y * innerHeight, 0, innerHeight - h) + 'px';
    simulator.classList.add('positioned-simulator');
  }

  function arrangeSimulator(event, resizing) {
    if (!active()) return;
    const {left: x, top: y, width: w, height: h} = simulator.getBoundingClientRect();
    const {innerWidth: vw, innerHeight: vh} = window;
    const handle = document.getElementById('sim-resize');
    let reference;
    if (resizing) {
      const {width, height} = simulator.style;
      simulator.style.width = simulator.style.height = '';
      reference = simulator.getBoundingClientRect();
      Object.assign(simulator.style, {width, height});
    }
    function showScale(width, height) {
      const horizontal = Math.round(80 * width / reference.width);
      const vertical = Math.round(80 * height / reference.height);
      handle.dataset.scale = horizontal === vertical ? horizontal + '%' : horizontal + '% × ' + vertical + '%';
    }
    if (resizing) showScale(w, h);
    drag(event, (dx, dy) => {
      layout.simulator = resizing
        ? {x: x / vw, y: y / vh, w: clamp(w + dx, Math.min(280, vw - x), vw - x) / vw, h: clamp(h + dy, Math.min(230, vh - y), vh - y) / vh}
        : {x: clamp(x + dx, 0, vw - w) / vw, y: clamp(y + dy, 0, vh - h) / vh, w: w / vw, h: h / vh};
      positionSimulator();
      if (resizing) {
        const box = simulator.getBoundingClientRect();
        showScale(box.width, box.height);
      }
    }, saveLayout);
  }
  simulator.querySelector('header').onpointerdown = event => {
    if (!event.target.closest('button')) arrangeSimulator(event, false);
  };
  document.getElementById('sim-resize').onpointerdown = event => arrangeSimulator(event, true);
  document.getElementById('sim-layout-reset').onclick = () => {
    delete layout.simulator;
    for (const property of ['width', 'height', 'left', 'top']) simulator.style.removeProperty(property);
    simulator.classList.remove('positioned-simulator');
    saveLayout();
  };
  window.addEventListener('resize', positionSimulator);
  positionSimulator();
  return {render, setActive, mount:content.mount, caseData, active, slideNote:content.slideNote, refresh() {
    stage.querySelectorAll('[data-figure]').forEach(displayEdit);
  }};
}
