import {syntheticTemplate} from '../scanner/template.mjs';
import {previewScan} from '../scanner/preview.mjs';
import {scanLegacy} from '../scanner/legacy.mjs';
import {loadOpenCV} from '../scanner/opencv-runtime.mjs';
import {projectPoint, warpRegion} from '../scanner/geometry.mjs';
import {readSetting, saveSetting, listSamples, saveSample, resetLab} from './storage.mjs';
import {canvasFor, fileCanvas, openPDF, renderFixture, rotate, download} from './media.mjs';
import {$, button, node, number, picker, select} from './ui.mjs';
import {calibrationView} from './calibration-view.mjs';
import {createLiveScanner} from './live.mjs';

const controls = $('controls'), output = $('output');
const report = text => { $('status').textContent = text; };
const template = () => readSetting('template', syntheticTemplate);
const active = number(readSetting('active', 50), 1, 50, 'Jumlah soal aktif');
active.onchange = () => {
  const value = Math.max(1, Math.min(50, Math.round(+active.value || 1)));
  active.value = value;
  saveSetting('active', value);
};
let section, generation = 0, current, rotation = 0, cameraDimensions, busy = false;
let history = readSetting('diagnostics', []);
let batchReport = [];
const views = [
  ['live', 'Live Scanner', 'Kamera fullscreen', 'camera'],
  ['gallery', 'Galeri', 'Uji satu atau beberapa foto', 'images'],
  ['pdf', 'PDF Scanner', 'Pilih halaman atau uji semua', 'file-text'],
  ['template', 'Template Lab', 'Kalibrasi bulatan dan anchor', 'grid-3x3'],
  ['compare', 'Compare Engine', 'Legacy dan Reconstruction', 'columns-2'],
  ['diagnostics', 'Diagnostics', 'Dataset, performa, dan export', 'activity'],
];

for (const [id, title, desc, icon] of views) {
  const item = button(title, () => navigate(id), 'menu-item');
  const glyph = node('img');
  glyph.src = new URL('./icons/' + icon + '.svg', import.meta.url);
  glyph.alt = '';
  glyph.width = glyph.height = 23;
  item.prepend(glyph);
  item.append(node('small', desc));
  $('menu').append(item);
}

const live = createLiveScanner(template, async (canvas, capture, dimensions) => {
  cameraDimensions = dimensions;
  await setSource(canvas, {capture});
});

function displayGray(image, data) {
  const canvas = canvasFor(image.width, image.height);
  const context = canvas.getContext('2d');
  const pixels = context.createImageData(image.width, image.height);
  for (let i = 0; i < data.length; i++) {
    const offset = i * 4;
    pixels.data[offset] = pixels.data[offset + 1] = pixels.data[offset + 2] = data[i];
    pixels.data[offset + 3] = 255;
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

async function makeOverlay(source, result) {
  const canvas = canvasFor(source.width, source.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0);
  ctx.strokeStyle = result.status === 'ok' ? '#007a52' : '#d08719';
  ctx.lineWidth = Math.max(2, source.width / 550);
  if (!result.points?.length) return canvas;
  ctx.beginPath();
  result.points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.stroke();
  if (result.status !== 'ok') return canvas;
  let bubbles = result.bubbles;
  if (result.groups && result.image) {
    const cv = await loadOpenCV();
    const transform = warpRegion(cv, null, result.points, result.image.width, result.image.height, true);
    bubbles = result.groups.flatMap(group => group.rows).map(row => row.bubbles.map(b => projectPoint(transform, [b.x, b.y])));
  }
  ctx.strokeStyle = '#0067d1';
  for (const point of bubbles?.flat() ?? []) {
    ctx.beginPath();
    ctx.arc(...point, Math.max(2, source.width / 400), 0, Math.PI * 2);
    ctx.stroke();
  }
  return canvas;
}

const resultStatus = {
  ok: 'PG ditemukan', 'pattern-mismatch': 'Pola PG belum cocok',
  'orientation-ambiguous': 'Orientasi ambigu', 'template-uncalibrated': 'Template belum tervalidasi',
  'invalid-geometry': 'Geometri tidak valid', 'engine-error': 'Mesin gagal',
};
const compact = result => {
  const {image, groups, bubbles, answers, ...summary} = result;
  return {...summary, groupConfidence: groups?.map(group => group.confidence),
    answers: answers?.map(({question, status, value, confidence}) => ({question, status, value, confidence}))};
};

async function evaluate(source, calibration, compare, extras = {}) {
  const started = performance.now();
  const options = {template: calibration, testMode: true, diagnostics: true, activeQuestions: +active.value};
  const result = await previewScan(source, options).catch(error => ({
    status: 'engine-error', reason: error.message, timings: {total: performance.now() - started},
  }));
  let legacy;
  if (compare) {
    const legacyStart = performance.now();
    try { legacy = scanLegacy(source, options.activeQuestions); }
    catch (error) {
      legacy = {status: 'engine-error', reason: error.message, timings: {total: performance.now() - legacyStart}};
    }
  }
  return {result, legacy, summary: {resolution: [source.width, source.height], rotation,
    template: calibration.id, calibration: calibration.calibration, activeQuestions: options.activeQuestions,
    ...extras, reconstruction: compact(result), legacy: legacy && compact(legacy)}};
}

function resultPanel(title, scan, image, className) {
  const panel = node('div', undefined, 'result ' + className);
  panel.append(node('h2', title), node('p', `${resultStatus[scan.status] ?? scan.status} · ${Math.round(scan.timings?.total ?? 0)} ms`));
  if (scan.reason) panel.append(node('p', scan.reason));
  if (scan.rotation !== undefined) panel.append(node('p', 'Orientasi: ' + scan.rotation * 90 + '°'));
  if (scan.confidence !== undefined) panel.append(node('p', 'Confidence: ' + scan.confidence.toFixed(2)));
  if (image) panel.append(image);
  if (!scan.answers?.length) return panel;
  const rows = node('div', undefined, 'rows');
  rows.setAttribute('aria-label', 'OMR Inspector');
  for (const answer of scan.answers) {
    const row = node('details');
    const head = node('summary', `${answer.question}. ${answer.value || '–'} · ${answer.status}`);
    row.append(head, node('p', answer.reason ?? ''), node('pre', JSON.stringify({
      positions: scan.groups?.flatMap(group => group.rows)[answer.question - 1]?.bubbles ?? scan.bubbles?.[answer.question - 1],
      contrast: answer.measurements, legacyScores: answer.scores, confidence: answer.confidence,
    }, null, 2)));
    if (className === 'reconstruction') {
      const truth = select([['', 'Belum dilabel'], ['blank', 'Kosong'], ...[...'ABCD'].map(c => [c, c]),
        ['multiple', 'Ganda'], ['uncertain', 'Meragukan']], 'Ground truth soal ' + answer.question);
      truth.value = current?.truth?.[answer.question] ?? '';
      truth.onchange = () => {
        current.truth ??= {};
        if (truth.value) current.truth[answer.question] = truth.value;
        else delete current.truth[answer.question];
      };
      row.append(truth);
      const bubbles = scan.groups?.flatMap(group => group.rows)[answer.question - 1]?.bubbles;
      if (bubbles && scan.image) row.append(button('Zoom soal', () => {
        const source = displayGray(scan.image, scan.image.original);
        const left = Math.max(0, Math.floor(Math.min(...bubbles.map(b => b.x)) - 15));
        const top = Math.max(0, Math.floor(Math.min(...bubbles.map(b => b.y)) - 15));
        const width = Math.min(source.width - left, Math.ceil(Math.max(...bubbles.map(b => b.x)) + 16 - left));
        const height = Math.min(source.height - top, Math.ceil(Math.max(...bubbles.map(b => b.y)) + 16 - top));
        let zoom = row.querySelector('canvas');
        if (!zoom) { zoom = canvasFor(width * 3, height * 3); row.append(zoom); }
        zoom.getContext('2d').drawImage(source, left, top, width, height, 0, 0, zoom.width, zoom.height);
      }));
    }
    rows.append(row);
  }
  panel.append(rows);
  return panel;
}

async function render(source, run) {
  const started = performance.now();
  output.replaceChildren();
  const originals = node('details');
  const untouched = canvasFor(source.width, source.height);
  untouched.getContext('2d').drawImage(source, 0, 0);
  originals.append(node('summary', 'Gambar sumber tanpa overlay'), untouched);
  output.append(originals);
  const layout = node('div', undefined, run.legacy ? 'comparison' : '');
  layout.dataset.tab = 'reconstruction';
  if (run.legacy) {
    const tabs = node('div', undefined, 'tabs actions');
    tabs.append(button('Reconstruction', () => { layout.dataset.tab = 'reconstruction'; }),
      button('Legacy', () => { layout.dataset.tab = 'legacy'; }));
    output.append(tabs);
  }
  layout.append(resultPanel('Reconstruction V2.2', run.result, await makeOverlay(source, run.result), 'reconstruction'));
  if (run.legacy) {
    layout.append(resultPanel('Legacy V2.1.1', run.legacy, await makeOverlay(source, run.legacy), 'legacy'));
    if (run.result.answers?.length && run.legacy.answers?.length) {
      const differences = run.result.answers.filter((a, i) => a.value !== run.legacy.answers[i]?.value ||
        a.status !== run.legacy.answers[i]?.status).map(a => a.question);
      output.append(node('p', differences.length ? 'Hasil berbeda pada soal ' + differences.join(', ') :
        'Kedua mesin menghasilkan klasifikasi yang sama.'));
    }
  }
  output.append(layout);
  if (run.result.image) {
    const previews = node('details');
    previews.append(node('summary', 'Perspektif dan enhancement'), node('h3', 'PG terkoreksi'),
      displayGray(run.result.image, run.result.image.original), node('h3', 'Grayscale enhanced'),
      displayGray(run.result.image, run.result.image.enhanced));
    output.append(previews);
  }
  const diagnostics = node('details');
  run.summary.rendering = Math.round(performance.now() - started);
  run.summary.totalWithRendering = (run.summary.capture ?? 0) + (run.summary.reconstruction.timings?.total ?? 0) + run.summary.rendering;
  diagnostics.append(node('summary', 'Detail diagnostik'), node('pre', JSON.stringify({
    ...run.summary, reconstruction: {...run.summary.reconstruction, answers: undefined},
    legacy: run.summary.legacy && {...run.summary.legacy, answers: undefined},
  }, null, 2)));
  output.append(diagnostics);
}

async function runBatch(inputs, compare = section === 'compare', calibration = template()) {
  if (busy) throw new Error('Pemindaian sedang berjalan.');
  busy = true;
  const id = generation;
  const summaries = [];
  try {
    let final;
    for (const [index, input] of inputs.entries()) {
      if (id !== generation) break;
      report(`Memproses ${index + 1}/${inputs.length}…`);
      try {
        const source = input.canvas ?? await fileCanvas(input.file, input.page);
        const run = await evaluate(source, calibration, compare, input.details);
        if (id !== generation) break;
        summaries.push(run.summary);
        final = {source, run, truth: input.truth ?? {}};
      } catch (error) {
        summaries.push({reconstruction: {status: 'input-error', reason: error.message}});
      }
    }
    if (id !== generation) return;
    batchReport = summaries;
    if (final) {
      current = final;
      await render(final.source, final.run);
    }
    const list = node('ol');
    for (const [i, summary] of summaries.entries()) {
      const item = node('li', `${resultStatus[summary.reconstruction.status] ?? summary.reconstruction.status} · ${Math.round(summary.reconstruction.timings?.total ?? 0)} ms`);
      if (inputs.length > 1 && summary.resolution) item.append(button('Periksa sampel ' + (i + 1), () => runBatch([inputs[i]], compare, calibration)));
      list.append(item);
    }
    if (summaries.length > 1) output.prepend(list);
    history = [...history, ...summaries].slice(-50);
    saveSetting('diagnostics', history);
    report(`${summaries.length} sampel · ${summaries.filter(s => s.reconstruction.status !== 'ok').length} gagal validasi`);
  } finally {
    busy = false;
  }
}

async function setSource(canvas, details) {
  rotation = 0;
  await runBatch([{canvas, details}]);
}

function scannerControls() {
  const pdf = section === 'pdf';
  const compare = section === 'compare';
  const action = node('div', undefined, 'actions');
  const page = number(1, 1, 9999, 'Halaman PDF');
  let documentFile;
  const use = (files, pageNo) => {
    rotation = 0;
    return runBatch(files.map(file => ({file, page: pageNo})), compare);
  };
  if (pdf) {
    controls.append(picker('application/pdf,.pdf', false, async ([file]) => {
      const doc = await openPDF(file);
      documentFile = file;
      page.max = doc.numPages;
      page.value = 1;
      await doc.destroy();
      report('PDF memiliki ' + page.max + ' halaman. Pilih halaman atau uji semuanya.');
    }));
    action.append(page, button('Uji halaman', () => {
      if (!documentFile) throw new Error('Pilih PDF terlebih dahulu.');
      return use([documentFile], +page.value);
    }), button('Uji semua halaman', () => {
      if (!documentFile) throw new Error('Pilih PDF terlebih dahulu.');
      return runBatch(Array.from({length: +page.max}, (_, i) => ({file: documentFile, page: i + 1})));
    }));
  } else {
    controls.append(picker('image/*,application/pdf', true, files => use(files, 1)));
  }
  action.append(button('Contoh sintetis', () => runBatch([{canvas: renderFixture(syntheticTemplate),
    truth: {1: 'B', 2: 'blank', 3: 'multiple'}}], compare, syntheticTemplate)),
  button('Rotasi 90°', () => {
    if (!current?.source) throw new Error('Pilih atau ambil gambar terlebih dahulu.');
    rotation = (rotation + 90) % 360;
    return runBatch([{canvas: rotate(current.source), truth: current.truth}], compare);
  }), button('Pindai ulang', () => {
    if (!current?.source) throw new Error('Pilih atau ambil gambar terlebih dahulu.');
    return runBatch([{canvas: current.source, truth: current.truth}], compare);
  }), button('Simpan sampel lokal', saveCurrent));
  if (section === 'live') action.prepend(button('Buka kamera', live.open, 'primary'));
  controls.append(action, node('span', 'Soal aktif'), active);
}

const conditions = ['Normal', 'Cahaya redup', 'Bayangan', 'Pantulan cahaya', 'Pensil tipis',
  'Arsiran ganda', 'Bekas penghapus', 'Kertas miring', 'Kertas terlipat', 'Dokumen terpotong', 'Area PG saja'];

async function saveCurrent() {
  if (!current?.source) throw new Error('Pindai gambar terlebih dahulu.');
  const {source, truth} = current;
  const file = await new Promise(resolve => source.toBlob(resolve, 'image/png'));
  if (!file) throw new Error('Gambar tidak dapat disimpan.');
  await saveSample({id: crypto.randomUUID(), file, page: 1, truth,
    condition: 'Normal', orientation: null, group: 'Umum'});
  report('Sampel tersimpan di dataset lokal.');
}

function exportResults(format) {
  const list = batchReport.length ? batchReport : history;
  if (format === 'json') return download('diagnostics-lab.json', JSON.stringify(list, null, 2));
  const lines = ['sampel,mesin,status,total_ms,orientasi,cakupan'];
  for (const [i, entry] of list.entries()) for (const engine of ['reconstruction', 'legacy']) {
    const scan = entry[engine];
    if (scan) lines.push([i + 1, engine, scan.status, scan.timings?.total ?? '', scan.rotation ?? '', scan.coverage ?? ''].join(','));
  }
  download('diagnostics-lab.csv', lines.join('\n'), 'text/csv');
}

async function diagnosticsControls() {
  const details = node('pre', 'Memeriksa runtime…');
  controls.append(details);
  loadOpenCV({timeout: 8000}).then(cv => {
    details.textContent = JSON.stringify({app: 'V1.0 Alpha', openCV: cv.getBuildInformation().match(/OpenCV\s+([\d.]+)/)?.[1] ?? '4.10.0',
      runtime: 'siap', worker: history.at(-1)?.reconstruction?.execution ?? 'belum diuji pada pemindaian',
      online: navigator.onLine, serviceWorker: navigator.serviceWorker?.controller?.state ?? 'belum mengontrol',
      browser: navigator.userAgent, camera: cameraDimensions, image: history.at(-1)?.resolution}, null, 2);
  }).catch(error => { details.textContent = error.message; });
  const entries = await listSamples();
  const rows = node('div', undefined, 'rows');
  const clause = node('div', undefined, 'actions');
  clause.append(button('Export JSON', () => exportResults('json')), button('Export CSV', () => exportResults('csv')),
    button('Uji seluruh dataset', async () => {
      const samples = await listSamples();
      if (!samples.length) throw new Error('Dataset masih kosong.');
      await runBatch(samples.map(sample => ({...sample, details: {condition: sample.condition,
        orientationLabel: sample.orientation, group: sample.group}})), true);
      const metrics = measure(samples, batchReport);
      output.prepend(node('pre', JSON.stringify(metrics, null, 2)));
    }), button('Reset data Lab', async () => {
      if (!confirm('Hapus pengaturan dan dataset lokal PakKom LJK Lab?')) return;
      await resetLab(); history = []; batchReport = []; current = null; active.value = 50;
      await navigate('diagnostics');
    }));
  const addFiles = picker('image/*,application/pdf', true, async files => {
    for (const file of files) await saveSample({id: crypto.randomUUID(), file, page: 1, truth: {},
      condition: 'Normal', orientation: null, group: 'Umum'});
    await navigate('diagnostics');
  });
  const importSamples = picker('application/json,.json', false, async ([file]) => {
    const samples = JSON.parse(await file.text());
    if (!Array.isArray(samples) || samples.length > 100) throw new Error('Dataset maksimal 100 sampel per impor.');
    const validated = samples.map(sample => {
      if (!sample || !/^data:(image\/(png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(sample.data) ||
          sample.data.length > 20_000_000) throw new Error('Format gambar/PDF dataset tidak didukung.');
      const [header, encoded] = sample.data.split(',');
      const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
      const blob = new Blob([bytes], {type: header.split(/[:;]/)[1]});
      const truth = Object.fromEntries(Object.entries(sample.truth ?? {}).filter(([key, value]) =>
        /^([1-9]|[1-4][0-9]|50)$/.test(key) && ['A','B','C','D','blank','multiple','uncertain'].includes(value)));
      return {id: crypto.randomUUID(), file: blob, page: Math.max(1, Math.trunc(+sample.page || 1)), truth,
        condition: conditions.includes(sample.condition) ? sample.condition : 'Normal',
        orientation: [0, 90, 180, 270].includes(sample.orientation) ? sample.orientation : null,
        group: String(sample.group ?? 'Umum').slice(0, 80)};
    });
    for (const sample of validated) await saveSample(sample);
    await navigate('diagnostics');
  });
  for (const [i, item] of entries.entries()) {
    const condition = select(conditions.map(c => [c, c]), 'Kondisi sampel');
    condition.value = item.condition;
    const orientation = select([['', 'Orientasi belum diberi label'], ...[0, 90, 180, 270].map(v => [v, v + '°'])], 'Orientasi');
    orientation.value = item.orientation ?? '';
    const group = node('input');
    Object.assign(group, {type: 'text', maxLength: 80, value: item.group});
    group.setAttribute('aria-label', 'Kelompok dataset');
    const labels = node('input');
    Object.assign(labels, {type: 'text', placeholder: '1:B, 2:blank, 3:multiple',
      value: Object.entries(item.truth).map(entry => entry.join(':')).join(', ')});
    labels.setAttribute('aria-label', 'Ground truth jawaban');
    const save = button('Simpan label', async () => {
      const values = labels.value.split(',').map(pair => pair.trim()).filter(Boolean);
      const truth = {};
      for (const value of values) {
        const match = /^([1-9]|[1-4][0-9]|50):(A|B|C|D|blank|multiple|uncertain)$/.exec(value);
        if (!match || match[1] in truth) throw new Error('Label tidak valid, contoh 1:B, 2:blank.');
        truth[match[1]] = match[2];
      }
      await saveSample({...item, condition: condition.value, orientation: orientation.value === '' ? null : +orientation.value,
        group: group.value, truth});
      report('Label disimpan.');
    });
    const row = node('div', undefined, 'fields');
    row.append(node('span', 'Sampel ' + (i + 1)), condition, orientation, group, labels, save);
    rows.append(row);
  }
  controls.append(clause, node('p', `Dataset lokal · ${entries.length} sampel`), addFiles, importSamples, rows);
  if (history.length) output.append(node('pre', JSON.stringify(history.at(-1), null, 2)));
}

function measure(samples, results) {
  const metrics = {};
  for (const engine of ['legacy', 'reconstruction']) {
    let correct = 0, labeled = 0, failures = 0, correctOrientation = 0, labeledOrientation = 0;
    const latency = [];
    for (const [i, sample] of samples.entries()) {
      const result = results[i]?.[engine];
      if (result?.status !== 'ok') failures++;
      if (Number.isFinite(result?.timings?.total)) latency.push(result.timings.total);
      if (Number.isInteger(sample.orientation)) {
        labeledOrientation++;
        if (result?.status === 'ok' && result.rotation * 90 === sample.orientation) correctOrientation++;
      }
      for (const [question, truth] of Object.entries(sample.truth)) {
        if (+question > +active.value) continue;
        labeled++;
        const answer = result?.answers?.find(item => item.question === +question);
        if (result?.status === 'ok' && answer && (answer.status === 'single' ? answer.value : answer.status) === truth) correct++;
      }
    }
    latency.sort((a, b) => a - b);
    const percentile = p => latency.length ? Math.round(latency[Math.ceil(p * latency.length) - 1]) : null;
    metrics[engine] = {samples: samples.length, failures, correct, labeled, correctOrientation, labeledOrientation,
      accuracy: labeled ? correct / labeled : null, medianMs: percentile(.5), p95Ms: percentile(.95)};
  }
  return metrics;
}

async function navigate(next) {
  generation++;
  await live.close();
  section = next;
  $('dashboard').hidden = Boolean(next);
  $('workspace').hidden = !next;
  controls.replaceChildren();
  output.replaceChildren();
  report('');
  if (!next) return;
  $('section-title').textContent = views.find(([id]) => id === next)[1];
  if (next === 'template') {
    calibrationView(controls, output, {
      load: template, save: value => saveSetting('template', value),
      scan: (canvas, draft) => runBatch([{canvas}], true, draft), report,
    });
  } else if (next === 'diagnostics') await diagnosticsControls();
  else scannerControls();
}
$('home').onclick = $('back').onclick = () => navigate();
if ('serviceWorker' in navigator && isSecureContext) {
  navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), {scope: new URL('../', import.meta.url).href}).catch(error => {
    console.warn('Cache offline Lab:', error.message);
  });
}
