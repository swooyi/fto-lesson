// Sticker IDs use the simulator's physical CIF coordinates.
const BEGINNER_FIGURES = (() => {
  const big = 'U1 B0 U4 U5 R2';
  const small = 'U3 U6 L1 U7';
  const center = big + ' ' + small;
  const corner = 'U2 L0 B2 BL0';
  const pair = corner + ' L2';
  const triple = pair + ' B3';
  const first = center + ' ' + triple;
  const two = first + ' U8 R3 F0 L5 R5 L3';
  const grayBig = 'BR2 B5 BR1 BR4 R4';
  const graySmall = 'BR6 BR7 D2 BR5';
  const lastLayer = {U:'D', R:'BL', F:'L', L:'F', B:'BR', BR:'B', D:'U', BL:'R'};
  const lastCenterView = {U:'BL', R:'L', F:'F', L:'D', B:'B', BR:'U', D:'R', BL:'BR'};
  const lastCenters = 'U1 U3 U4 U5 U6 U7 B0 R2 L1 F1 F2 F3 F4 F5 F7 R7 L6 D8';
  const forward = "{Uo'}";
  return {
    white: {view: 'eif'},
    yellow: {view: 'eif', camera: "T {Uo'} T T"},
    vertex: {stickers: 'U8 L5 R3 F0'},
    edge: {stickers: 'U5 R2'},
    triangle: {stickers: 'U7'},
    allCorners: {stickers: 'U0 U2 U8 R0 R3 R8 F0 F6 F8 L0 L5 L8 B1 B2 B8 BR0 BR3 BR8 D0 D6 D7 BL0 BL5 BL8', observe: true},
    allEdges: {stickers: 'U1 U5 U6 R2 R4 R7 F2 F3 F7 L1 L4 L6 B0 B5 B6 BR2 BR4 BR7 D2 D3 D8 BL1 BL4 BL6', observe: true},
    allTriangles: {stickers: 'U3 U4 U7 R1 R5 R6 F1 F4 F5 L2 L3 L7 B3 B4 B7 BR1 BR5 BR6 D1 D4 D5 BL2 BL3 BL7', observe: true},
    center: {stickers: center, view: 'eif'},
    triple: {stickers: triple, camera: forward},
    allCenters: {stickers: 'U1 U5 U6 R2 R4 R7 F2 F3 F7 L1 L4 L6 B0 B5 B6 BR2 BR4 BR7 D2 D3 D8 BL1 BL4 BL6 U3 U4 U7 F1 F4 F5 BR1 BR5 BR6 BL2 BL3 BL7', view: 'eif', observe: true},
    allTriples: {stickers: 'U0 U2 U8 R0 R3 R8 F0 F6 F8 L0 L5 L8 B1 B2 B8 BR0 BR3 BR8 D0 D6 D7 BL0 BL5 BL8 R1 R5 R6 L2 L3 L7 B3 B4 B7 D1 D4 D5', camera: forward, observe: true},
    cif: {},
    eif: {view: 'eif'},
    big: {stickers: big, view: 'eif'},
    purpleLT: {stickers: 'U5 R2 U7 U6 L1', view: 'eif'},
    small: {stickers: small, view: 'eif'},
    right: {stickers: big, setup: "R U' R'", algorithm: "R U R'", label: '오른쪽 삽입'},
    left: {stickers: 'U1 B0 U3 U6 L1', setup: "L' U L", algorithm: "L' U' L", label: '왼쪽 삽입'},
    whiteCorner: {stickers: corner, camera: forward},
    purplePair: {stickers: pair, camera: forward},
    oneTriple: {stickers: first, view: 'eif'},
    twoSlots: {stickers: two, view: 'eif'},
    grayBig: {stickers: grayBig, camera: '{Uo} T T', view: 'eif'},
    graySmall: {stickers: graySmall, camera: '{Uo} T T', view: 'eif'},
    grayInsert: {
      stickers: 'F7 F4 F3 F8 L3 L6 L1 L2 L7 L8 L4 U6 BR7 BR5 BR3 D5 D2 D0 D8 D1 D4 D3 D7 BL5 BL3 BL6 BL7 BL8 BL4 B8',
      palette: {U:'D', R:'F', F:'R', L:'BR', B:'BL', BR:'L', D:'U', BL:'B'},
      setup: "U'", algorithm: 'U', label: '회색 ST 합치기'
    },
    grayDone: {sameAs: 'grayInsert', setup: ''},
    // Each row follows the standard template's sticker IDs 0–8. A dash masks a sticker.
    pairOne: {back: true, algorithm: 'U S / U', rows: {
      U:'yyy-yyyyy', R:'-oo-goggg', F:'--rrrrrrr', L:'-ggga-aaa',
      B:'a--aaoooo', BR:'--ppppppp', D:'wwwwwwwww', BL:'-bybbbbbb'}},
    pairTwo: {back: true, algorithm: 'U S / U S / U', rows: {
      U:'yyy-yyy-y', R:'-oo-ooooo', F:'-yppppppp', L:'-gggg-ggg',
      B:'a--aa-aaa', BR:'--bbbbbbb', D:'wwwwwwwww', BL:'-ryrrrrrr'}},
    pairThree: {back: true, algorithm: "S U / S U / S' U'", rows: {
      U:'yyy--yy-y', R:'-aa-oaooo', F:'-yppppppp', L:'-ooog-ggg',
      B:'g--ggaaaa', BR:'-ybbbbbbb', D:'wwwwwwwww', BL:'-ryrrrrrr'}},
    orientCorners: {sameAs: 'pairOne', setup: "S'", algorithm: 'S'},
    upperCorners: {palette: lastLayer, stickers: 'U0 U2 U8', back: false},
    sledge: {palette: lastLayer, setup: "S'", algorithm: "R' L R L'", marks: {B2:'○', R1:'╱'}},
    hedge: {palette: lastLayer, setup: "H'", algorithm: "R B' R' B", marks: {L0:'○', R1:'╱'}},
    hedgeSledgeTurn: {palette: lastLayer, setup: "S' H' {Uo}", algorithm: "{Uo'} H S", marks: {L0:'○', R0:'○', B3:'╱'}},
    triangleSwap: {palette: lastLayer, back: true, setup: "{R,F} R U R' U' Rs U R U' R' Rs'", algorithm: "{R,F} (Rw U R' U') Rs' (U R U' R')"},
    triangleCycle: {palette: lastLayer, back: true, setup: "{R,F} L R L' R' Ls R L R' L' Ls' R U R' U' Rs U R U' R' Rs'", algorithm: "{R,F} (Rw U R' U') Rs' (U R U' R') / {R,F} (Rw U R' U') Rs' (U R U' R')"},
    triangleReverse: {palette: lastLayer, back: true, setup: "{R,F} R B R' B' Rs B R B' R' Rs' R U R' U' Rs U R U' R' Rs'", algorithm: "{R,F} (Rw U R' U') Rs' (U R U' R') / {B,BR} (Rw U R' U') Rs' (U R U' R')"},
    triggerS: {palette: lastLayer, setup: "S'", algorithm: "R' L R L'"},
    triggerInverse: {palette: lastLayer, setup: 'S', algorithm: "L R' L' R"},
    orangeLT: {stickers: big, palette: lastCenterView, view: 'eif'},
    collectOrange: {stickers: lastCenters, palette: lastCenterView, setup: "L F L' F L F L'", algorithm: "L F' L' F'"},
    orangePair: {stickers: lastCenters, palette: lastCenterView, setup: "L F L'"},
    l2FrontRight: {stickers: lastCenters, palette: lastCenterView, setup: "L F L'", algorithm: "L F' L'"},
    l2LeftRight: {stickers: lastCenters, palette: lastCenterView, setup: "L F' L'", algorithm: "L F L'"},
    l2FrontLeft: {stickers: lastCenters, palette: lastCenterView, setup: "L F L' F", algorithm: "F' L F' L'"},
    l2FrontTop: {stickers: lastCenters, palette: lastCenterView, setup: "L F L' F'", algorithm: "F L F' L'"}
  };
})();

(() => {
  // Use the same masked target for the exported still and the playable case.
  const colors = {faces: {U:'#ffffff', R:'#ff0d00', F:'#67e000', L:'#643d94', B:'#1265ff', BR:'#898888', D:'#fff100', BL:'#ff981c'}, blank:'#424242', line:'#211f20'};
  colors.version = 2;
  colors.palette = Object.entries(colors.faces).map(([face, color]) => ({name: face, face, color}));
  colors.palette.push({name: 'Blank dark', face: null, color: colors.blank});
  const colorFaces = {y:'D', r:'R', b:'B', g:'F', o:'BL', p:'L', a:'BR', w:'U'};
  for (const [key, entry] of Object.entries(BEGINNER_FIGURES)) {
    const spec = {...BEGINNER_FIGURES[entry.sameAs], ...entry};
    const selected = spec.stickers && new Set(spec.stickers.split(' '));
    const baseColors = {};
    for (const face of Object.keys(colors.faces)) {
      for (let i = 0; i < 9; i++) {
        const id = face + i;
        const colorFace = spec.rows ? colorFaces[spec.rows[face][i]] : spec.palette?.[face] || face;
        baseColors[id] = (!selected || selected.has(id)) && colorFace ? colors.faces[colorFace] : colors.blank;
      }
    }
    const caseId = 'beginner-' + key;
    const figure = FTO_FIGURES[caseId] = {
      title: spec.label, scramble: spec.setup || '', algorithm: entry.algorithm || '', initialView: spec.view || 'cif',
      ...(spec.observe ? {presentation: 'simulator', playback: false} : {}),
      colorRotation: spec.camera,
      imageState: {settings: {image: {baseColors, colors, stickerTexts: spec.marks || {}, markScale: spec.marks ? 200 : 100,
        viewpointTokens: {cif: [], eif: []}, showLabels: false, showStickerText: Boolean(spec.marks), showFaceSymbols: Boolean(spec.symbols), showBackFaces: Boolean(spec.back), backFaceDistance: 180}}}
    };
    if (entry.algorithm) FTO_DEMOS[caseId] = figure;
  }

  function figure(key, label, caption = '', contentKey = '') {
    const demo = FTO_DEMOS['beginner-' + key];
    let image = '<img class="lbt-still" src="assets/images/beginner/' + key + '.png" alt="' + label + '">';
    if (demo) image = '<button type="button" class="lbt-preview" data-open-case="beginner-' + key + '" aria-haspopup="dialog" aria-label="' + label + ' 시뮬레이터 열기">' + image + '<span aria-hidden="true">▶</span></button>';
    FTO_FIGURES['beginner-' + key].title ??= label;
    const observe = BEGINNER_FIGURES[key].observe ? ' data-observe-case="beginner-' + key + '"' : '';
    const contentId = suffix => contentKey ? ' data-content-key="' + contentKey + suffix + '"' : '';
    return '<figure data-figure="beginner-' + key + '"' + observe + contentId('') + '><h3' + contentId('-title') + '>' + label + '</h3>' + (observe ? '' : image) +
      (caption || demo ? '<p class="lbt-alg">' + (caption || '<code' + contentId('-algorithm') + '>' + demo.algorithm + '</code>') + '</p>' : '') + '</figure>';
  }
  const chapters = FTO_SLIDES.slice();
  function page(chapter, suffix, step, note, figures, extra = '') {
    const {id, title} = chapters[chapter];
    return {
      id: suffix ? id + '-' + suffix : id,
      stageId: id,
      title: title.split('.')[0] + '. ' + step, heading: title, className: 'lbt-slide beginner-slide', note,
      html: '<section class="lbt-body"><h2>' + step + '</h2><div class="lbt-figures">' +
        figures.map(args => typeof args === 'string' ? args : figure(...args)).join('') + '</div>' + extra + '</section>'
    };
  }
  const roadmap = '<div class="stage-roadmap">' + renderFtoParts(stage => {
    return '<h4>' + chapters[stage].title.split(' (')[0] + '</h4><div class="stage-diagrams" data-figure="roadmap-' + stage + '" data-observe-case="roadmap-' + stage + '"></div>';
  }) + '</div>';
  const orderPresentation = '<div class="order-sequence"><h3 class="order-sequence-title" aria-live="polite">' + chapters[1].title + '</h3>' +
    '<div class="order-sequence-figure" data-observe-case="roadmap-1"></div>' +
    '<div class="order-step-controls"><button type="button" data-order-target="1" aria-label="맨 앞 단계" title="맨 앞 단계 (Home)" disabled>⏮</button>' +
    '<button type="button" data-order-step="-1" aria-label="이전 단계" disabled>◀</button>' +
    '<button type="button" data-order-step="1" aria-label="다음 단계" disabled>▶</button>' +
    '<button type="button" data-order-target="7" aria-label="맨 뒤 단계" title="맨 뒤 단계 (End)" disabled>⏭</button></div></div>' +
    '<div class="order-all" hidden>' + roadmap + '</div>' +
    '<button type="button" class="order-view-toggle" aria-label="전체 단계 도해 보기" title="전체 단계 도해 보기">⇄</button>';
  FTO_SLIDES.splice(0, 5,
    {...page(0, '', '단일 조각', '꼭짓점의 코너에는 네 색, 모서리 한가운데의 엣지에는 두 색, 면 안쪽 트라이앵글에는 한 색이 있습니다. 퍼즐 전체에서 각각 6개, 12개, 24개입니다. 코너를 돌려 잡아 한 조각의 네 스티커를 차례로 보여 주세요.',
      [['vertex', '코너(corner)'], ['edge', '엣지(edge)'], ['triangle', '트라이앵글(triangle)'],
        ['allCorners', '코너 6개'], ['allEdges', '엣지 12개'], ['allTriangles', '트라이앵글 24개']]),
      className: 'lbt-slide beginner-slide beginner-pieces'},
    {...page(0, 'groups', '센터와 트리플', '센터는 엣지 3개와 트라이앵글 3개, 트리플은 코너 1개와 트라이앵글 2개로 이루어집니다. 위쪽 단일 도해에서 센터의 흰 엣지와 트라이앵글을 번갈아 짚어 육각형을 따라갑니다. 트리플에서는 코너의 보라색과 파란색 옆에 같은 색 트라이앵글이 하나씩 붙어 있습니다. 아래쪽 시뮬레이터를 돌려 전체에서 센터 네 개와 트리플 여섯 개를 확인합니다. White Group 네 면만 돌리면 이 묶음들이 유지됩니다. 피라밍크스에 비유하면 센터는 코너, 트리플은 엣지처럼 움직입니다.',
      [['center', '센터(Center)'], ['triple', '트리플(Triple)'],
        ['allCenters', '센터 4개'], ['allTriples', '트리플 6개']]),
      className: 'lbt-slide beginner-slide beginner-groups'},
    page(0, 'order', '맞추는 순서', '첫 센터에 트리플 두 개를 붙이는 데서 시작합니다. 이어 나머지 센터 세 개를 맞춘 뒤 마지막 1층 트리플을 넣습니다. 남은 트리플 세 개는 페어 포메이션, 코너 퍼뮤테이션, 트라이앵글 퍼뮤테이션으로 나누어 마무리합니다.', [], orderPresentation),
    page(0, 'notation', '시점과 회전 기호', 'CIF는 꼭짓점을, EIF는 모서리를 앞으로 두는 방식입니다. 시점을 바꾸면 같은 글자가 가리키는 면도 달라집니다. 별도 표시가 없으면 CIF를 사용합니다. 돌릴 면을 정면에서 봤을 때 R은 시계방향 120도, R′는 반시계방향 120도입니다. 같은 방향으로 두 번 돌리면 반대로 한 번 돌린 위치에 도착합니다.',
      [['cif', 'CIF', '코너가 정면 / 흰 면 U'], ['eif', 'EIF', '엣지가 정면 / 흰 면 F']], '<p class="beginner-turns"><code>R</code> 시계 120°　 <code>R′</code> 반시계 120°　 <code>R2 = R′</code></p>'),
    page(1, 'colors', '색 배치', '흰 면을 정면으로 보고 옆면을 반시계방향으로 짚으면 빨강, 파랑, 보라 순서입니다. 노란 면에서는 초록, 주황, 회색 순서입니다. 반대색은 흰색과 노랑, 빨강과 주황, 파랑과 초록, 보라와 회색입니다. 꼭짓점만 맞닿는 네 면은 한 그룹입니다. White Group은 흰색, 회색, 주황, 초록이고 Yellow Group은 노랑, 빨강, 파랑, 보라입니다. 한 면을 돌리며 트라이앵글이 같은 그룹 안에서 이동하는 모습을 보여 주세요.',
      [['white', '흰 면 둘레', '빨강 → 파랑 → 보라'], ['yellow', '노란 면 둘레', '초록 → 주황 → 회색']]),
    page(1, '', 'Step 1-1. 큰 사다리꼴 (LT)', '흰색과 빨강이 있는 엣지에 흰 트라이앵글을 하나 붙입니다. 흰 면을 정면으로 봤을 때 트라이앵글이 빨강 엣지의 시계방향에 붙으면 흰색/보라 엣지, 반시계방향에 붙으면 흰색/파랑 엣지가 필요합니다.',
      [['purpleLT', '시계방향 → 흰색/보라 엣지'], ['big', '반시계방향 → 흰색/파랑 엣지']]),
    page(1, 'small', 'Step 1-2. 작은 사다리꼴 (ST)과 첫 센터', 'LT를 BL면에 두고 White Group에서 남은 흰 엣지를 찾습니다. 그 양쪽에 흰 트라이앵글을 붙여 ST를 만들고 두 덩어리를 합칩니다. 흰 면 둘레의 옆면색이 반시계방향으로 빨강, 파랑, 보라인지 확인합니다.',
      [['small', '작은 사다리꼴'], ['center', '첫 번째 센터']]),
    page(1, 'insert', '응용. 큰 사다리꼴에 엣지 넣기', 'CIF 예시입니다. U면에서 이미 붙은 흰 엣지와 트라이앵글을 먼저 찾은 뒤 떨어져 있는 흰 엣지를 짚습니다. 오른쪽 예시는 R로 자리를 열고 U로 엣지를 보내고 R′로 닫습니다. 왼쪽 예시는 손과 회전 방향이 반대입니다. 마지막에 두 엣지가 트라이앵글 양옆에 있는지 확인하세요.',
      [['right', 'Case 1. 오른쪽 삽입'], ['left', 'Case 2. 왼쪽 삽입']]),
    page(2, '', 'Step 2-1. 흰색 코너 찾기', '흰 센터를 BL면에 두고 3층에서 흰 코너를 찾습니다. 3층에 없으면 흰 센터를 보존하며 1층의 코너를 올립니다. 이번 코너의 옆면색은 보라와 파랑입니다.',
      [['whiteCorner', '흰색 코너']]),
    page(2, 'build', 'Step 2-2. 트리플 만들기', ' 2층의 보라 트라이앵글을 코너의 보라 스티커에 붙입니다. 보라 조각이 1층 옆면이나 3층 윗면에 있으면 U 또는 U′로 2층에 보냅니다. 코너를 뒤집어 붙인 보라색을 3층 윗면에 보관한 뒤 파란 트라이앵글을 같은 방법으로 붙입니다. 그림에서는 완성 모양을 비교할 수 있도록 같은 시점에서 조각을 하나씩 표시했습니다.',
      [['whiteCorner', '흰색 코너'], ['purplePair', '보라색 짝'], ['triple', '첫 번째 트리플']]),
    page(2, 'attach', 'Step 2-3. 트리플 두 개 삽입하기', '첫 트리플의 흰 스티커를 흰 센터 쪽으로 향하게 하고, 보라와 파랑이 같은 색 엣지와 만나는 슬롯에 넣습니다. 다음 흰 코너에는 보라와 빨강 트라이앵글을 붙입니다. 두 번째 트리플을 작업할 때는 BL면을 돌려 빈 슬롯이 작업 위치에 오게 합니다. 흰 면을 정면에서 보고 두 코너와 센터가 큰 사다리꼴을 이루는지, 첫 트리플의 옆면색도 여전히 맞는지 확인합니다.',
      [['oneTriple', '첫 번째 슬롯'], ['twoSlots', '두 번째 슬롯']]),
    page(3, '', 'Step 3-1. 회색 큰 사다리꼴 (LT)', '첫 블록을 먼저 짚고 회색 면을 찾습니다. 회색 트라이앵글 양쪽에 회색/파랑, 회색/빨강 엣지를 붙입니다.',
      [['grayBig', '회색 큰 사다리꼴']]),
    page(3, 'join', 'Step 3-2. 회색 작은 사다리꼴 (ST) 합치기', '남은 회색/노랑 엣지 양옆에 회색 트라이앵글을 붙입니다. 삽입 예시는 흰 면을 D, 회색 LT를 왼쪽에 두고 U로 합칩니다. 첫 블록의 두 트리플과 회색 센터의 옆면색을 확인합니다.',
      [['graySmall', '회색 작은 사다리꼴'], ['grayInsert', '회색 ST 합치기'], ['grayDone', '회색 센터 완성']]),
    page(4, '', 'Step 4-1. 주황 큰 사다리꼴 (LT)', '흰색과 회색 센터를 보존하면서 남은 주황과 초록 센터를 맞춥니다. 주황 엣지 두 개와 트라이앵글 하나로 LT를 만듭니다.',
      [['orangeLT', '주황 LT']]),
    page(4, 'collect', 'Step 4-2. U면에 주황 트라이앵글 두 개 모으기', '주황 센터를 만들 U면에서 안쪽 트라이앵글을 셉니다. 왼쪽 예시를 재생해 한 개에서 두 개로 바뀌는 모습을 보여줍니다. 오른쪽처럼 이미 두 개가 있으면 Step 4-3으로 넘어갑니다.',
      [['collectOrange', '한 개에서 두 개로'], ['orangePair', '두 개가 모인 상태']]),
    page(4, 'finish', 'Step 4-3. 마지막 두 센터 완성하기', '다음 네 그림은 조작을 확인할 수 있는 예시입니다. U면의 초록 한 조각과 F면의 주황 한 조각을 찾고 위치를 비교합니다. 마지막에 두 센터의 옆면색을 확인합니다.',
      [['l2FrontRight', 'Case 1. U 앞 / F 오른쪽'], ['l2LeftRight', 'Case 2. U 왼쪽 / F 오른쪽']]),
    page(4, 'align', 'Step 4-3. F면을 정렬한 뒤 완성하기', 'U 앞의 초록 조각은 같습니다. F면의 주황 조각이 왼쪽이면 F′, 위면 F로 먼저 정렬한 뒤 Case 1을 적용합니다.',
      [['l2FrontLeft', 'Case 3. U 앞 / F 왼쪽'], ['l2FrontTop', 'Case 4. U 앞 / F 위']])
  );
  const lastBottom = FTO_SLIDES.findIndex(slide => slide.id === 'last-bottom-triple');
  FTO_SLIDES.splice(lastBottom + 1, 0,
    page(5, 'triggers', '트리거 S와 S′', 'S의 네 동작을 한 번에 연결하고 S′에서는 순서와 방향을 되짚어 봅니다. 다음 케이스에서 이 약자를 사용합니다.',
      [['triggerS', '슬렛지 (S)'], ['triggerInverse', '역슬렛지 (S′)']]));
  const pairIndex = FTO_SLIDES.findIndex(slide => slide.id === 'pair-formation');
  FTO_SLIDES.splice(pairIndex, 2,
    page(6, '', 'Step 6-1. U면에 노란 코너 모으기', '노란 면을 U로 잡고 코너 방향을 확인합니다. 왼쪽 예시에서 S로 코너를 맞추면 6-2의 첫 번째 시작 상태가 됩니다. 이미 세 코너가 위를 향하면 6-2로 넘어갑니다.',
      [['orientCorners', '코너 방향 맞추기'], ['upperCorners', 'U면의 세 코너']]),
    page(6, 'cases', 'Step 6-2. 페어 포메이션', 'U면 안쪽의 어두운 트라이앵글이 한 개, 두 개, 세 개인 순서입니다. 뒷면까지 보이는 그림과 퍼즐 방향을 맞춘 뒤 슬래시에서 동작을 끊어 시연합니다.',
      [['pairOne', 'Case 1. 한 개'], ['pairTwo', 'Case 2. 두 개'], ['pairThree', 'Case 3. 세 개']]),
    page(7, '', 'Step 7-1. 코너 먼저 맞추기', 'Case 1과 2는 노랑을 U, 초록을 L, 주황을 R, 보라를 F로 잡습니다. 표시된 코너의 옆면색을 비교해 슬렛지 또는 헷지를 적용합니다. Case 3은 주황이 왼쪽, 회색이 오른쪽인 상태에서 시작합니다. U면은 위에 둔 채 퍼즐 전체를 돌려 초록이 왼쪽, 주황이 오른쪽이 되게 한 뒤 H 다음 S를 실행합니다.',
      [['sledge', 'Case 1. 슬렛지 (S)'], ['hedge', 'Case 2. 헷지 (H)'], ['hedgeSledgeTurn', 'Case 3. 헷지 + 슬렛지 (H S)', '', 'corner-case-3']]),
    {...page(7, 'triangles', 'Step 7-2. 트라이앵글 퍼뮤테이션', '코너를 먼저 맞춘 상태에서 F와 BR의 트라이앵글 두 개를 교환합니다. {R,F}로 잡은 뒤 공식을 실행합니다. 3×3×3에서 코너 방향을 모두 맞춘 채 엣지 방향을 바꾸는 OLL의 (r U R′ U′) M (U R U′ R′)과 같은 알고리즘입니다. FTO에서는 Rs R을 Rw로 합쳐 (Rw U R′ U′) Rs′ (U R U′ R′)로 실행합니다.',
      [['triangleSwap', 'Case 1. 트라이앵글 2개 교환'],
        '<figure class="oll-reference"><h3>3×3×3 OLL</h3><img class="lbt-still" src="assets/images/beginner/oll-edge-orientation.svg" alt="코너 방향은 모두 맞고 오른쪽과 앞쪽 엣지가 뒤집힌 OLL"><iframe class="oll-player" src="vendor/fto/case-player-3x3.html" title="FTO와 함께 재생하는 3×3×3 OLL"></iframe><p class="lbt-alg"><code>(r U R′ U′) M (U R U′ R′)</code></p></figure>']), id: 'triangle-permutation'},
    page(7, 'triangle-cycles', 'Step 7-2. 트라이앵글 퍼뮤테이션', 'Case 1의 2개 교환 공식을 두 번 사용합니다. 시계방향은 F → BR → BL, 반시계방향은 F → BL → BR입니다. 첫 교환 뒤 슬래시에서 끊고 다음 시점변환에 맞춰 다시 잡은 뒤 같은 교환 공식을 한 번 더 실행합니다. 두 방향은 교환할 트라이앵글의 위치가 다르므로 도해의 시작 상태와 퍼즐을 맞춰 주세요.',
      [['triangleCycle', 'Case 2. 트라이앵글 3개 사이클 (시계방향)'], ['triangleReverse', 'Case 2. 트라이앵글 3개 사이클 (반시계방향)']])
  );
})();
