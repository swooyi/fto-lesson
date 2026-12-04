const FTO_DEMOS = {};
const FTO_FIGURES = {};
const FTO_SLIDES = [
  { id: 'overview', title: '0. 용어와 기호, 맞추는 순서' },
  { id: 'first-center', title: '1. 첫 번째 센터 (First Center)' },
  { id: 'first-two-triples', title: '2. 처음 두 트리플 (First Two Triple)' },
  { id: 'second-center', title: '3. 두 번째 센터 (Second Center)' },
  { id: 'last-two-centers', title: '4. 마지막 두 센터 (Last Two Center)' },
  { id: 'last-bottom-triple', title: '5. 마지막 1층 트리플 (Last Bottom Triple, LBT)' },
  { id: 'pair-formation', title: '6. 페어 포메이션 만들기 (2Look PF)' },
  { id: 'corner-permutation', title: '7. 트라이앵글과 코너 정렬하기 (2Look TCP)' },
].map(slide => ({ ...slide, stageId: slide.id, html: '' }));

const FTO_PARTS = [
  {title: 'Part 1. First Block', stages: [1, 2]},
  {title: 'Part 2. E-Center', stages: [3, 4]},
  {title: 'Part 3. Last Bottom Triple (LBT)', stages: [5]},
  {title: 'Part 4. Last Three Triples (L3T)', stages: [6, 7]}
];

function renderFtoParts(renderStage) {
  return FTO_PARTS.map(({title, stages}, i) =>
    `<section class="lesson-part part-${i + 1}"><h3>${title}</h3><ol class="part-rows" start="${stages[0]}">${stages.map(stage => '<li>' + renderStage(stage) + '</li>').join('')}</ol></section>`
  ).join('');
}
