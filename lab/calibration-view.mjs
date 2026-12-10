import {syntheticTemplate} from '../scanner/template.mjs';
import {fileCanvas, canvasFor, renderFixture, rotate, download} from './media.mjs';
import {calibrateASAS, importTemplate, newDraft, rectify, validateTemplate, verifyMaster} from './template-editor.mjs';
import {button, node, number, picker} from './ui.mjs';
import {loadOpenCV} from '../scanner/opencv-runtime.mjs';
import {enhanceImage} from '../scanner/enhancement.mjs';
import {alignTemplate} from '../scanner/template.mjs';

export function calibrationView(controls, output, {load, save, scan, report}) {
  let draft = structuredClone(load());
  let source = draft.calibration === 'synthetic' ? renderFixture(syntheticTemplate, false) : null;
  let canonical = source;
  let mode = 'inspect';
  let corners = [];
  const display = canvasFor(1, 1);
  const preview = node('div', undefined, 'scroll editor');
  preview.append(display);
  output.append(preview);
  const zoom = node('input');
  Object.assign(zoom, {type: 'range', min: 35, max: 250, value: 80});
  zoom.setAttribute('aria-label', 'Zoom kalibrasi');
  const info = node('p');
  const fields = node('div', undefined, 'fields');
  const question = number(1, 1, 50, 'Nomor soal');
  const choice = node('select');
  choice.setAttribute('aria-label', 'Pilihan');
  for (const key of 'ABCD') choice.add(new Option(key));
  const x = number(0, 0, 1600, 'X bulatan'), y = number(0, 0, 1200, 'Y bulatan'), radius = number(7, 3, 30, 'Radius');
  const dx = number(0, -100, 100, 'Geser kelompok X'), dy = number(0, -100, 100, 'Geser kelompok Y');
  const item = () => draft.groups[Math.floor((question.value - 1) / 10)]?.rows[(question.value - 1) % 10]
    ?.bubbles['ABCD'.indexOf(choice.value)];
  const sync = () => {
    const b = item();
    if (b) [x.value, y.value, radius.value] = [b.x, b.y, b.radius];
  };
  function draw() {
    const image = mode === 'corners' ? source : canonical;
    preview.hidden = !image;
    info.textContent = `${draft.name} · ${draft.calibration} · 200 posisi · ${mode === 'corners' ? corners.length + '/4 sudut PG' : draft.anchors.length + ' anchor'}`;
    if (!image) return;
    display.width = image.width;
    display.height = image.height;
    display.style.width = Math.round(image.width * zoom.value / 100) + 'px';
    const ctx = display.getContext('2d');
    ctx.drawImage(image, 0, 0);
    ctx.lineWidth = 2;
    ctx.font = '11px system-ui';
    if (mode === 'corners') {
      ctx.fillStyle = '#d94814';
      corners.forEach(([a, b], i) => ctx.fillText(i + 1, a + 4, b - 4));
      return;
    }
    for (const group of draft.groups) for (const row of group.rows) for (const b of row.bubbles) {
      ctx.strokeStyle = b === item() ? '#e55220' : '#006c51';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.stroke();
      if (b.choice === 'A') ctx.fillText(row.question, b.x - 22, b.y + 4);
    }
    ctx.fillStyle = '#8c1557';
    for (const a of draft.anchors) ctx.fillRect(a.x - 2, a.y - 2, 5, 5);
  }
  function edit() {
    if (draft.calibration === 'provisional') {
      delete draft.orientationModel;
      for (const group of draft.groups) for (const row of group.rows) for (const bubble of row.bubbles)
        delete bubble.empty;
    }
    if (draft.calibration !== 'synthetic') draft.calibration = 'draft';
  }
  display.onclick = event => {
    const bounds = display.getBoundingClientRect();
    const px = Math.round((event.clientX - bounds.left) / bounds.width * display.width);
    const py = Math.round((event.clientY - bounds.top) / bounds.height * display.height);
    if (mode === 'corners') {
      if (corners.length === 4) corners = [];
      corners.push([px, py]);
    } else if (mode === 'anchors') {
      if (draft.anchors.length < 12) draft.anchors.push({x: px, y: py});
      edit();
    } else if (item()) {
      Object.assign(item(), {x: px, y: py});
      edit();
      sync();
    }
    draw();
  };
  zoom.oninput = draw;
  question.oninput = choice.onchange = () => { sync(); draw(); };
  for (const field of [x, y, radius]) field.onchange = () => {
    if (item()) Object.assign(item(), {x: +x.value, y: +y.value, radius: +radius.value});
    edit();
    draw();
  };
  const page = number(1, 1, 9999, 'Halaman master PDF');
  const verificationFile = picker('image/*,application/pdf', false, async ([file]) => {
    source = await fileCanvas(file, +page.value);
    canonical = null; corners = []; mode = 'corners'; draw();
  });
  verificationFile.setAttribute('aria-label', 'Muat gambar verifikasi');
  fields.append(node('span', 'Soal'), question, choice, node('span', 'X/Y/radius'), x, y, radius,
    node('span', 'Geser grup'), dx, dy, button('Terapkan', () => {
      const group = draft.groups[Math.floor((question.value - 1) / 10)];
      if (!group) return;
      for (const row of group.rows) for (const b of row.bubbles) { b.x += +dx.value; b.y += +dy.value; }
      edit(); sync(); draw();
    }));
  const actions = node('div', undefined, 'actions');
  actions.append(
    button('Kalibrasi otomatis ASAS 2026/2027', async () => {
      if (!source) throw new Error('Unggah master kosong terlebih dahulu.');
      const input = corners.length === 4 ? await rectify(source, corners, {width:800,height:275}) : source;
      const result = await calibrateASAS(input);
      canonical = await rectify(input, result.corners, result.template.pg);
      draft = result.template; corners = []; mode = 'inspect'; sync(); draw();
      report('200 bulatan terukur. Periksa overlay sebelum menyimpan template provisional. Jika otomatis gagal, pilih 4 sudut PG lalu ulangi kalibrasi otomatis.');
    }, 'primary'),
    button('Rotasi master', () => {
      if (!source) throw new Error('Buka master terlebih dahulu.');
      source = rotate(source); mode = 'corners'; corners = []; canonical = null; draw();
    }),
    button('Pilih 4 sudut PG', () => {
      if (!source) throw new Error('Buka master terlebih dahulu.');
      corners = []; mode = 'corners'; draw();
      report('Sentuh sudut kiri atas, kanan atas, kanan bawah, lalu kiri bawah.');
    }),
    button('Koreksi perspektif', async () => {
      if (!source || corners.length !== 4) throw new Error('Pilih keempat sudut area PG.');
      canonical = await rectify(source, corners, draft.pg); mode = 'inspect'; edit(); draw();
    }),
    button('Cari kandidat bulatan', async () => {
      if (!canonical) throw new Error('Siapkan area PG terlebih dahulu.');
      const cv = await loadOpenCV();
      const mat = cv.matFromImageData(canonical.getContext('2d').getImageData(0, 0, canonical.width, canonical.height));
      try {
        const groups = alignTemplate(enhanceImage(cv, mat), draft);
        draft.groups = groups.map(({id, rows}) => ({id, rows}));
        edit(); sync(); draw();
        report('Cakupan kandidat tiap grup: ' + groups.map(group => Math.round(group.confidence * 100) + '%').join(', '));
      } finally { mat.delete(); }
    }),
    button('Atur anchor', () => { mode = 'anchors'; report('Sentuh minimal tiga penanda gelap asimetris pada PG.'); }),
    button('Hapus anchor', () => { draft.anchors = []; mode = 'anchors'; edit(); draw(); }),
    button('Geser bulatan', () => { mode = 'inspect'; report('Pilih soal dan opsi, lalu sentuh pusat bulatan pada gambar.'); }),
    button('Simpan draft', () => { save(draft); report('Draft disimpan di perangkat.'); }),
    button('Validasi & simpan', async () => {
      if (!canonical) throw new Error('Buka dan luruskan master PG.');
      if (draft.calibration !== 'synthetic') {
        await verifyMaster(canonical, draft);
        if (draft.calibration !== 'provisional') draft.calibration = 'calibrated';
      } else validateTemplate(draft);
      save(draft); draw(); report('Template tersimpan dan siap diuji di Lab.');
    }, 'primary'),
    button('Unduh overlay PNG', async () => {
      if (!canonical || mode === 'corners') throw new Error('Siapkan overlay PG terlebih dahulu.');
      const blob = await new Promise(resolve => display.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Overlay tidak dapat disimpan.');
      download('overlay-kalibrasi-lab.png', blob, 'image/png');
    }),
    button('Export JSON', () => download('template-lab.json', JSON.stringify(draft, null, 2))),
    button('Uji template', () => {
      if (!canonical) throw new Error('Siapkan area PG terlebih dahulu.');
      if (!['synthetic', 'calibrated', 'provisional'].includes(draft.calibration)) throw new Error('Validasi master terlebih dahulu.');
      return scan(canonical, draft);
    }),
    button('Reset kalibrasi', () => {
      if (!confirm('Reset template lokal ke fixture sintetis?')) return;
      draft = structuredClone(syntheticTemplate); source = renderFixture(draft, false);
      canonical = source; mode = 'inspect'; save(draft); sync(); draw();
    }));
  controls.append(info, node('p', 'Master PDF memakai nomor halaman di bawah ini. Zoom lalu geser area gambar untuk detail.'),
    page, picker('image/*,application/pdf', false, async ([file]) => {
      source = await fileCanvas(file, +page.value);
      canonical = null; draft = newDraft(); corners = []; mode = 'corners'; sync(); draw();
    }),
    picker('application/json,.json', false, async ([file]) => {
      draft = importTemplate(await file.text());
      source = canonical = draft.calibration === 'synthetic' ? renderFixture(draft, false) : null;
      mode = 'inspect'; sync(); draw();
    }), node('p', 'Muat gambar verifikasi untuk menggunakan mapping yang sedang dibuka.'),
    verificationFile, zoom, fields, actions);
  sync(); draw();
}
