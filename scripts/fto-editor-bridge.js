// Runs inside the copied standard FTO bundle so editing and playback use its state model.
var lessonFtoRefresh;
function initLessonFtoEditor() {
  const file = location.protocol === 'file:';
  const origin = file ? '*' : location.origin;
  const bar = document.createElement('section');
  bar.className = 'lesson-engine-bar';
  bar.innerHTML = `
    <label>종류 <select id="lesson-kind"><option value="image">이미지</option><option value="simulator">시뮬레이터</option></select></label>
    <label>보기 <select id="lesson-view"><option value="cif">CIF</option><option value="eif">EIF</option></select></label>
    <label id="lesson-setup-field" hidden>시작 setup <input id="lesson-setup" spellcheck="false"></label>
    <button id="lesson-apply" type="button">슬라이드에 적용</button>
    <p id="lesson-engine-status" role="status">슬라이드의 도해를 불러오는 중…</p>`;
  const marking = document.createElement('details');
  marking.className = 'lesson-marking';
  const summary = document.createElement('summary');
  summary.textContent = '스티커 마킹';
  marking.append(summary);
  for (const input of [els.stickerTextTarget, els.stickerTextInput]) {
    const label = input.closest('label');
    label.hidden = false;
    marking.append(label);
  }
  bar.insertBefore(marking, bar.querySelector('p'));
  document.body.prepend(bar);
  const view = simEl('lesson-view'), kind = simEl('lesson-kind'), setup = simEl('lesson-setup');
  const apply = simEl('lesson-apply'), status = simEl('lesson-engine-status');
  const notationLabel = els.notation.closest('label').querySelector('span');
  notationLabel.textContent = '시작 setup';
  els.mode.closest('label').hidden = true;
  let snapshot, algorithm = '', simulator = false, savedView, savedTokens, camera, onApply = false, planSignature;
  const viewport = () => JSON.stringify(state.viewpointTokens[view.value]);
  const notify = data => parent.postMessage(data, origin);
  const readCamera = () => ({yaw: simYaw, pitch: simPitch, zoom: simZoom, basis: simViewBasis.map(row => [...row])});
  const ready = value => { kind.disabled = apply.disabled = !value; };
  ready(false);
  view.onchange = () => {
    setViewMode('single', view.value);
    setCamera();
    updateAndRecord();
  };
  setup.oninput = () => updateAndRecord();

  function setCamera() {
    if (savedView !== view.value || savedTokens !== viewport() || !camera) {
      camera = lessonFtoCamera(view.value, state.viewpointTokens);
      savedView = view.value;
      savedTokens = viewport();
    }
    simYaw = camera.yaw; simPitch = camera.pitch; simZoom = camera.zoom;
    simViewBasis = camera.basis.map(row => [...row]);
  }

  function setKind(next) {
    if (!snapshot) return;
    simCameraMotion.cancel();
    if (simulator) {
      camera = readCamera();
      algorithm = els.notation.value;
    } else setup.value = els.notation.value;
    const settings = captureSettingsShare();
    simulator = next === 'simulator';
    kind.value = next;
    document.querySelector('.app-header h1').textContent = simulator ? 'FTO 시뮬레이터 편집' : 'FTO 이미지 편집';
    document.body.classList.toggle('lesson-fto-simulator', simulator);
    simEl('lesson-setup-field').hidden = !simulator;
    notationLabel.textContent = simulator ? '재생 ALG' : '시작 setup';
    simAnimation = null;
    simPlaying = false;
    simCaseSources = null;
    planSignature = null;
    restoreSettingsShare({...settings, tab: simulator ? 'simulator' : 'single',
      image: {...settings.image, notation: simulator ? algorithm : setup.value, mode: 'setup'},
      viewModes: {...settings.viewModes, single: view.value},
      simulator: {...settings.simulator, ...camera, index: 0}});
    setCamera();
    simDraw();
  }

  kind.onchange = () => { setKind(kind.value); status.textContent = ''; };
  lessonFtoRefresh = () => {
    if (!simulator) return false;
    try {
      const setupPlan = compileFtoSimulation(setup.value);
      const plan = compileFtoSimulation(els.notation.value);
      const signature = JSON.stringify([setup.value, els.notation.value]);
      if (signature !== planSignature) {
        simAnimation = null; simPlaying = false; simIndex = 0;
        planSignature = signature;
      }
      simCaseSources = ftoSimulationState(setupPlan, setupPlan.steps.length).values;
      simPlan = simNotationPlan = plan;
      simValid = true;
      els.notation.setAttribute('aria-invalid', 'false');
      simRestoreState();
    } catch (error) {
      simPlan = simNotationPlan = {steps: [], ranges: []};
      simValid = false;
      simAnimation = null; simPlaying = false;
      simEl('notation-error').textContent = error.message;
      simEl('notation-error').hidden = false;
      els.notation.setAttribute('aria-invalid', 'true');
    }
    simDraw();
    return true;
  };

  function renderStill() {
    simCameraMotion.cancel();
    const style = simCanvas.getAttribute('style');
    simCanvas.style.setProperty('width', '640px', 'important');
    simCanvas.style.setProperty('height', '640px', 'important');
    simCanvas.style.setProperty('max-height', 'none', 'important');
    try {
      simSeek(0);
      simDraw({showSelection: false});
      const {width, height} = simCanvas;
      const pixels = simContext.getImageData(0, 0, width, height).data;
      let left = width, top = height, right = 0, bottom = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        if (pixels[(y * width + x) * 4 + 3] < 32) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
      if (left >= right || top >= bottom) throw new Error('시작 도해를 생성할 수 없습니다.');
      const side = Math.min(width, height, Math.ceil(Math.max(right - left, bottom - top) * 1.12));
      const crop = document.createElement('canvas');
      crop.width = crop.height = side;
      crop.getContext('2d').drawImage(simCanvas, (side - left - right) / 2, (side - top - bottom) / 2);
      return new Promise((resolve, reject) => crop.toBlob(blob => blob ? resolve(blob) : reject(new Error('도해를 저장할 수 없습니다.'))));
    } finally {
      if (style === null) simCanvas.removeAttribute('style');
      else simCanvas.setAttribute('style', style);
      simDraw();
    }
  }

  apply.onclick = async () => {
    if (onApply) return;
    try {
      const settings = captureSettingsShare();
      const image = {...settings.image, notation: simulator ? setup.value : els.notation.value};
      if (simulator) {
        compileFtoSimulation(image.notation);
        compileFtoSimulation(els.notation.value);
      } else if (!state.valid) throw new Error('시작 setup을 확인하세요.');
      onApply = true;
      ready(false);
      const data = {scramble: image.notation, algorithm: simulator ? els.notation.value : algorithm,
        presentation: kind.value, initialView: view.value,
        imageState: {view: view.value, settings: {image, simulator: settings.simulator}},
        camera: simulator ? readCamera() : camera};
      const blob = simulator ? await renderStill() : await svgToPngBlob(currentSvg(view.value));
      notify({type: 'lesson-fto-apply', data, blob});
      status.textContent = '저장하는 중…';
    } catch (error) {
      status.textContent = error.message;
      onApply = false;
      ready(true);
    }
  };

  window.addEventListener('message', event => {
    if (event.source !== parent || event.origin !== (file ? 'null' : location.origin)) return;
    const {type, data, error} = event.data || {};
    if (type === 'lesson-fto-error') {
      status.textContent = error;
      onApply = false;
      ready(true);
    }
    if (type !== 'lesson-fto-load') return;
    try {
      const defaults = captureSettingsShare();
      const image = {...defaults.image, ...data.imageState.settings.image, notation: data.scramble, mode: 'setup'};
      if (data.colorRotation) image.baseColors = applyTokens(image.baseColors, parseNotation(data.colorRotation));
      view.value = savedView = data.initialView || 'cif';
      camera = data.camera || lessonFtoCamera(view.value, image.viewpointTokens);
      snapshot = {...defaults, image, tab: 'single', simulator: {...camera, index: 0,
        faceSymbolSize: data.imageState.settings.simulator?.faceSymbolSize ?? image.faceSymbolSize ?? 100},
        viewModes: {...defaults.viewModes, single: view.value}};
      algorithm = data.algorithm || '';
      restoreSettingsShare(snapshot);
      savedTokens = viewport();
      setKind(data.presentation === 'simulator' ? 'simulator' : 'image');
      ready(true);
      status.textContent = '';
    } catch (error) { status.textContent = error.message; }
  });
  notify({type: 'lesson-fto-ready'});
}

function lessonFtoCamera(view, viewpointTokens) {
  let basis = [[1,0,0], [0,1,0], [0,0,1]];
  for (const {move, suffix} of physicalViewpointTokens(view, viewpointTokens[view])) {
    const vertex = move === 'V';
    const turns = suffix === '2' ? 2 : suffix === "'" ? (vertex ? 3 : 2) : 1;
    const axis = vertex ? [0,0,1] : FACE_NORMALS[move];
    basis = basis.map(vector => rotateFtoPoint(vector, axis, -turns * (vertex ? Math.PI / 2 : Math.PI * 2 / 3)));
  }
  return {yaw: 0, pitch: view === 'eif' ? Math.atan(Math.sqrt(2)) : 0, zoom: 1, basis};
}
