// Refresh the lecture's FTO runtime from the standard ALG note engine.
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = process.argv[2] || 'C:/dev/alg-note/image-simulator-engine';
const target = path.join(root, 'vendor/fto');
const read = file => readFile(path.join(source, file), 'utf8');
const write = (file, contents) => writeFile(path.join(target, file), contents);
const replace = (text, original, replacement) => {
  if (text.split(original).length !== 2) throw new Error('Standard FTO engine integration point changed: ' + original);
  return text.replace(original, () => replacement);
};
const files = [
  'custom-palette.html', 'src/custom-palette.js', 'src/fto-engine.js', 'src/styles.css', 'src/generator-ui.css',
  'src/simulator-fto.css', 'src/simulator-controls.css', 'src/case-player-fto.css',
  'src/cube-3x3.css', 'src/case-player-3x3.css', 'src/cube-engine.js',
  'src/assets/fto-colors.json', 'src/assets/fto-template.json', 'src/assets/fto-eif-template.json'
];
const bridge = await readFile(new URL('./fto-editor-bridge.js', import.meta.url), 'utf8');
const orderBridge = await readFile(new URL('./fto-order-bridge.js', import.meta.url), 'utf8');
const ollBridge = await readFile(new URL('./fto-oll-bridge.js', import.meta.url), 'utf8');
let bundle = await read('src/app.bundle.js');
const init = "init().then(() => { if (document.body.classList.contains('case-player')) initFtoCasePlayer(); }).catch";
bundle = replace(bundle, init, bridge + "\n" + orderBridge + "\n" + ollBridge + "\n" +
  "init().then(() => { if (document.body.classList.contains('case-player')) initFtoCasePlayer(); else if (document.body.classList.contains('lesson-fto-editor')) initLessonFtoEditor(); }).catch");
bundle = replace(bundle, 'const parsed = parseFtoImageNotation(els.notation.value);',
  "const parsed = parseFtoImageNotation(document.body.classList.contains('lesson-fto-simulator') ? document.getElementById('lesson-setup').value : els.notation.value);");
bundle = replace(bundle, 'function simulatorRefresh() {',
  'function simulatorRefresh() {\n  if (typeof lessonFtoRefresh === "function" && lessonFtoRefresh()) return;');
bundle = replace(bundle, '\n}\nfunction simDuration(', '\n  lessonOllFrame();\n}\nfunction simDuration(');
const camera = '      initialView = {yaw:simYaw, pitch:simPitch, zoom:1, basis:simViewBasis.map(row => [...row])};';
bundle = replace(bundle, camera, `      if (data.camera) {
        simYaw = data.camera.yaw; simPitch = data.camera.pitch; simZoom = data.camera.zoom;
        simViewBasis = data.camera.basis.map(row => [...row]);
      }
      state.markSizes = {...image.markSizes};
      els.markScale.value = String(markingSize(image.markScale));
${camera.replace('zoom:1', 'zoom:data.camera?.zoom ?? 1')}`);
const player = (await read('case-player-fto.html'))
  .replace('class="generator-ui case-player"', 'class="generator-ui case-player" id="lbt-inline"')
  .replace('</head>', '<link rel="stylesheet" href="../../assets/css/lbt.css">\n</head>')
  .replace('</body>', '<script defer src="../../assets/js/lesson-player.js"></script>\n</body>');
const editor = (await read('image-gen-fto.html'))
  .replace('class="generator-ui"', 'class="generator-ui lesson-fto-editor"')
  .replace(/\s*<link rel="stylesheet" href="\.\/bridge\.css"\s*\/>/, '\n    <link rel="stylesheet" href="../../assets/css/lesson-editor.css">')
  .replace(/\s*<a class="home-link"[^>]+>[^<]+<\/a>/, '')
  .replace(/\s*<script defer src="(?:\.\.\/app\/js\/[^"]+|\.\/(?:home-bridge|bridge)\.js)"><\/script>/g, '');
for (const file of files) await copyFile(path.join(source, file), path.join(target, file));
await write('case-player-fto.html', player);
await write('image-gen-fto.html', editor);
await write('src/app.bundle.js', bundle);
const cubeBridge = await readFile(new URL('./cube-oll-bridge.js', import.meta.url), 'utf8');
const cubeBundle = replace(await read('src/cube-3x3.bundle.js'),
  "if (document.body.classList.contains('case-player')) initCubeCasePlayer();",
  cubeBridge + "\nif (document.body.classList.contains('case-player')) { initCubeCasePlayer(); initLessonOllPlayer(); }");
await write('src/cube-3x3.bundle.js', cubeBundle);
await write('case-player-3x3.html', (await read('case-player-3x3.html'))
  .replace('</head>', '<link rel="stylesheet" href="../../assets/css/lesson-oll-player.css"></head>'));
