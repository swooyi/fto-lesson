function createSlideContentPanel(stage, redraw, mediaStore, onSelection) {
  let panel, page, model, items = [], selection = '';
  let originalNote = '';
  const slideNote = () => model?.note ?? originalNote;
  const storageKey = id => 'fto-slide-content-v1:' + id;
  const blank = () => ({added: [], changed: {}, removed: []});
  const field = id => panel.document.getElementById(id);
  const histories = new Map();
  let busy = false;
  function history(id) {
    if (!histories.has(id)) histories.set(id, {undo: [], redo: []});
    return histories.get(id);
  }
  function updateButtons() {
    if (!panel || panel.closed) return;
    for (const direction of ['undo', 'redo'])
      field(direction).disabled = busy || !history(page)[direction].length;
  }
  async function change(entry, direction = 'new') {
    if (busy || !entry) return false;
    const stacks = history(entry.page);
    busy = true;
    updateButtons();
    try {
      await entry.apply(direction !== 'undo');
      if (direction === 'new') stacks.redo.length = 0;
      else stacks[direction].pop();
      stacks[direction === 'undo' ? 'redo' : 'undo'].push(entry);
      if (panel && !panel.closed) field('feedback').textContent = '';
      return true;
    } catch {
      if (panel && !panel.closed) field('feedback').textContent = '변경을 저장할 수 없습니다.';
      return false;
    } finally {
      busy = false;
      updateButtons();
    }
  }
  function commit(next, nextSelection = selection, media) {
    const id = page, before = model, oldSelection = selection;
    if (JSON.stringify(before) === JSON.stringify(next)) return;
    return change({page:id, async apply(forward) {
      if (media) await mediaStore.write(media.id, forward ? media.after : media.before);
      try { localStorage.setItem(storageKey(id), JSON.stringify(forward ? next : before)); }
      catch (error) {
        if (media) await mediaStore.write(media.id, forward ? media.before : media.after);
        throw error;
      }
      if (page === id) {
        selection = forward ? nextSelection : oldSelection;
        redraw();
      }
    }});
  }
  function addedCase(key) {
    const item = model?.added.find(entry => entry.id === key && entry.type === 'sim');
    if (!item) return null;
    return {...FTO_FIGURES['beginner-cif'], title:item.title, algorithm:item.algorithm};
  }
  function render(id, note = '') {
    if (page !== id) selection = '';
    page = id;
    originalNote = note;
    try { model = JSON.parse(localStorage.getItem(storageKey(id))) || blank(); }
    catch { model = blank(); }
    const slide = stage.querySelector('.slide');
    items = [];
    function register(node, key, type, label) {
      key = node.dataset.contentKey || key;
      if (model.removed.includes(key)) { node.remove(); return; }
      const patch = model.changed[key] || {};
      if (type === 'text') {
        if (patch.text !== undefined) node.textContent = patch.text;
        if (patch.font) node.style.fontFamily = patch.font;
        if (patch.size) node.style.fontSize = patch.size + 'px';
        if (patch.text !== undefined) node.style.whiteSpace = 'pre-wrap';
      }
      items.push({key, node, type, label:type === 'text' ? node.textContent : label});
    }
    // Identify original objects before inserting or removing siblings.
    const texts = [...slide.querySelectorAll('h1,h2,h3,h4,p,code')].filter(n=>!n.querySelector('code') && n.textContent.trim());
    const media = [...slide.querySelectorAll('[data-figure], img')].filter(node =>
      node.matches('[data-figure]') || !node.closest('[data-figure]'));
    media.forEach((obj,i)=>{
      const img = obj.matches('img') ? obj : obj.querySelector('img');
      const playable = obj.querySelector('[data-open-case],[data-demo]');
      const presentation = obj.matches('[data-observe-case]') ? 'simulator' : mediaStore.get(obj.dataset.figure)?.data.presentation;
      register(obj,'media-'+i,presentation === 'simulator' ? 'sim' : presentation === 'image' ? 'image' : playable?'sim':'image',img?.alt || obj.querySelector('h3')?.textContent || '이미지');
    });
    texts.forEach((n,i)=>{if(n.isConnected) register(n,'text-'+i,'text');});
    for (const item of model.added) {
      if (item.type === 'text') {
        const p = document.createElement('p');
        p.textContent = item.text;
        (slide.querySelector('.lbt-body') || slide).append(p);
        register(p,item.id,'text');
        continue;
      }
      const figure = document.createElement('figure');
      figure.dataset.figure = item.id;
      const img = document.createElement('img');
      img.className = 'lbt-still'; img.alt = item.title;
      if (item.type === 'sim') {
        img.src = 'assets/images/beginner/cif.png';
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'lbt-preview'; button.dataset.openCase = item.id;
        const play = document.createElement('span'); play.textContent = '▶';
        button.append(img,play); figure.append(button);
      } else figure.append(img);
      const label = document.createElement('h3'); label.textContent = item.title;
      figure.prepend(label);
      (slide.querySelector('.lbt-figures') || slide).append(figure);
      const presentation = mediaStore.get(item.id)?.data.presentation;
      register(figure,item.id,presentation === 'image' ? 'image' : presentation === 'simulator' ? 'sim' : item.type,item.title);
      register(label,item.id+'-label','text');
    }
    refresh();
  }
  function current() { return items.find(item => item.key === selection); }
  function showSelection() {
    const item = current();
    onSelection(item?.node);
    field('text-edit').hidden = item?.type !== 'text';
    field('remove').disabled = !item;
    if (item?.type !== 'text') return;
    const patch = model.changed[selection] || {};
    field('text').value = item.node.textContent;
    field('font').value = patch.font || '';
    field('size').value = patch.size || '';
  }
  function selectNode(node) {
    if (!panel || panel.closed) return;
    while (node && node !== stage) {
      const item = items.find(entry => entry.node === node);
      if (item) {
        if (selection !== item.key) {
          selection = item.key;
          field('objects').value = selection;
          showSelection();
        }
        return;
      }
      node = node.parentElement;
    }
  }
  stage.addEventListener('pointerdown', event => {
    if (event.button === 0 && document.body.classList.contains('editing-slide')) selectNode(event.target);
  }, true);
  function refresh() {
    if (!panel || panel.closed) return;
    field('page').textContent = document.getElementById('slide-select').selectedOptions[0]?.textContent || '';
    const note = field('slide-note');
    const saved = slideNote();
    if (note.dataset.page !== page || note.defaultValue !== saved) {
      note.dataset.page = page;
      note.defaultValue = saved;
      note.value = saved;
    }
    field('save-note').disabled = note.value === saved;
    const list = field('objects');
    list.replaceChildren();
    for (const item of items) {
      const option = panel.document.createElement('option');
      option.value = item.key;
      option.textContent = ({text:'텍스트',image:'이미지',sim:'시뮬레이터'})[item.type] + ' — ' + item.label;
      list.append(option);
    }
    if (!current()) selection = items[0]?.key || '';
    list.value = selection;
    showSelection();
    updateButtons();
  }
  function mount(controlWindow) {
    panel = controlWindow;
    const doc = panel.document;
    field('edit-panel').innerHTML = `<div class="panel-column"><header><div><h1>슬라이드 편집</h1><p id="page"></p></div>
      <button id="help" aria-controls="help-content" aria-expanded="false">도움말</button></header>
      <section id="help-content" aria-label="편집 도움말" hidden><ul>
        <li>요소 추가에서 종류를 고르세요. 이미지는 파일을 선택하면 바로 추가됩니다.</li>
        <li>목록에서 요소를 선택하면 슬라이드에 파란 테두리가 표시됩니다. 글을 고친 뒤에는 ‘텍스트 적용’을 누르세요.</li>
        <li>도해는 드래그해 옮기고 오른쪽 아래 핸들로 크기를 바꿉니다. ‘배치 초기화’는 기본 위치와 80% 크기로 복원합니다.</li>
        <li>실행 취소는 Ctrl+Z, 다시 실행은 Ctrl+Shift+Z입니다. 입력칸에서는 작성 중인 글에 적용됩니다.</li>
      </ul></section>
      <fieldset><legend>요소 추가</legend><div class="insert-tools">
        <button id="choose-text" aria-controls="text-form" aria-expanded="false">텍스트 작성</button>
        <button id="choose-image">이미지 선택</button><input type="file" id="upload" accept="image/*" hidden>
        <button id="choose-sim" aria-controls="sim-form" aria-expanded="false">시뮬레이터 구성</button></div>
        <form id="text-form" hidden><label>추가할 내용<textarea id="draft" rows="2" required></textarea></label><button class="primary">텍스트 추가</button></form>
        <form id="sim-form" hidden><label>시뮬레이터 이름<input id="name" placeholder="FTO 시뮬레이터"></label>
        <label>재생 공식<input id="alg" placeholder="예: R U R'" spellcheck="false" required></label><button class="primary">시뮬레이터 추가</button></form>
      </fieldset>
      <fieldset><legend>슬라이드 요소</legend><select id="objects" aria-label="슬라이드 요소" size="5"></select>
        <button id="remove">선택 요소 삭제</button></fieldset>
      <fieldset id="text-edit"><legend>텍스트 수정</legend><label>내용<textarea id="text" rows="3"></textarea></label>
      <label>글꼴<select id="font"><option value="">기본 글꼴</option><option value="Maple">메이플</option><option value="sans-serif">고딕</option><option value="serif">명조</option></select></label>
      <label>크기 (px)<input id="size" type="number" min="8" max="240" placeholder="기본 크기"></label><button id="apply">텍스트 적용</button></fieldset>
      <p id="feedback" role="status"></p><footer><button id="undo">실행 취소</button><button id="redo">다시 실행</button>
      <button id="finish" class="primary">편집 완료</button></footer></div>
      <aside class="panel-column"><fieldset><legend><label for="slide-note">슬라이드 설명 메모</label></legend>
        <textarea id="slide-note" rows="8" placeholder="촬영할 때 참고할 내용을 입력하세요"></textarea>
        <button id="save-note">메모 저장</button></fieldset></aside>`;
    field('slide-note').oninput = event => {
      field('save-note').disabled = event.target.value === slideNote();
    };
    field('save-note').onclick = () => {
      const next = {...model};
      const value = field('slide-note').value;
      if (value === originalNote) delete next.note;
      else next.note = value;
      return commit(next);
    };
    field('help').onclick = () => {
      const help = field('help-content');
      help.hidden = !help.hidden;
      field('help').setAttribute('aria-expanded', String(!help.hidden));
    };
    function showInsert(type) {
      for (const kind of ['text', 'sim']) {
        field(kind+'-form').hidden = type !== kind;
        field('choose-'+kind).setAttribute('aria-expanded', String(type === kind));
      }
      if (type) field(type === 'text' ? 'draft' : 'name').focus();
    }
    for (const kind of ['text', 'sim'])
      field('choose-'+kind).onclick = () => showInsert(field(kind+'-form').hidden ? kind : null);
    field('choose-image').onclick = () => field('upload').click();
    field('objects').onchange = e => {selection=e.target.value;showSelection();};
    for (const direction of ['undo', 'redo'])
      field(direction).onclick = () => change(history(page)[direction].at(-1), direction);
    doc.addEventListener('keydown', event => {
      if (field('edit-panel').hidden) return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.target.matches('input,textarea,[contenteditable="true"]')) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      event.preventDefault();
      field(key === 'y' || event.shiftKey ? 'redo' : 'undo').click();
    });
    field('apply').onclick = () => {
      if (!current() || !field('size').reportValidity()) return;
      const next = structuredClone(model);
      next.changed[selection] = {text:field('text').value,font:field('font').value,size:Number(field('size').value)};
      commit(next);
    };
    field('remove').onclick = async () => {
      const key = selection;
      const media = model.added.find(item=>item.id===key && item.type!=='text');
      const next = structuredClone(model);
      if (next.added.some(i=>i.id===selection)) next.added = next.added.filter(i=>i.id!==selection);
      else next.removed.push(selection);
      delete next.changed[selection];
      if (media) {
        delete next.changed[key+'-label'];
        next.removed = next.removed.filter(id=>id!==key+'-label');
      }
      const record = media && mediaStore.get(key);
      commit(next, selection, record && {id:key, before:record, after:null});
    };
    function insert(item, media) {
      const next = structuredClone(model); next.added.push(item); return commit(next, item.id, media);
    }
    const uid = () => 'insert-' + crypto.randomUUID();
    for (const kind of ['text', 'sim']) {
      const form = field(kind+'-form');
      form.onsubmit = async event => {
        event.preventDefault();
        const input = field(kind === 'text' ? 'draft' : 'alg');
        if (!input.value.trim()) {input.focus();return;}
        const item = kind === 'text' ? {type:'text', text:input.value}
          : {type:'sim', title:field('name').value.trim() || 'FTO 시뮬레이터', algorithm:input.value.trim()};
        if (await insert({id:uid(), ...item}) && panel && !panel.closed) {
          form.reset();
          showInsert(null);
          field('objects').focus();
        }
      };
    }
    field('upload').onchange = async event => {
      const file = event.target.files[0], target = page, id = uid();
      if (!file) return;
      try {
        const url = URL.createObjectURL(file);
        try {const img = new Image();img.src=url;await img.decode();} finally {URL.revokeObjectURL(url);}
        if (page!==target || !panel || panel.closed) return;
        await insert({id,type:'image',title:file.name}, {id,before:null,after:{id,data:{},blob:file}});
      } catch {if(panel && !panel.closed) field('feedback').textContent='이미지를 불러오거나 저장할 수 없습니다.';}
      event.target.value='';
    };
    field('finish').onclick=()=>panel.close();
    refresh();
  }
  return {render,mount,addedCase,selectNode,change,slideNote};
}

