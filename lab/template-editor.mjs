import {syntheticTemplate, alignTemplate, orientationEvidence} from '../scanner/template.mjs';
import {enhanceImage} from '../scanner/enhancement.mjs';
import {warpRegion, validateQuad} from '../scanner/geometry.mjs';
import {loadOpenCV} from '../scanner/opencv-runtime.mjs';

const bounded = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

export function validateTemplate(template) {
  const {page, pg, groups, anchors} = template ?? {};
  if (!page || !pg || ![page.width, page.height, pg.width, pg.height, pg.x, pg.y].every(Number.isInteger) ||
      !bounded(page.width, 100, 3000) || !bounded(page.height, 100, 3000) ||
      !bounded(pg.width, 100, 1600) || !bounded(pg.height, 100, 1200) ||
      pg.x < 0 || pg.y < 0 || pg.x + pg.width > page.width || pg.y + pg.height > page.height)
    throw new Error('Ukuran halaman atau batas PG tidak valid.');
  if (!Array.isArray(groups) || groups.length !== 5 ||
      !Array.isArray(anchors) || anchors.length < 3 || anchors.length > 12 ||
      anchors.some(a => !a || !bounded(a.x, 6, pg.width - 7) || !bounded(a.y, 6, pg.height - 7)) ||
      anchors.some((a, i) => anchors.slice(0, i).some(b => Math.hypot(a.x - b.x, a.y - b.y) < 8)) ||
      anchors.every(a => anchors.some(b => Math.hypot(pg.width - 1 - a.x - b.x, pg.height - 1 - a.y - b.y) < 8)))
    throw new Error('Diperlukan lima kelompok dan minimal tiga anchor asimetris yang berbeda.');
  let priorGroupRight = -Infinity;
  const all = [];
  for (const [gi, group] of groups.entries()) {
    if (group.id !== gi + 1 || group.rows?.length !== 10) throw new Error('Urutan kelompok tidak valid.');
    let priorRowY = -Infinity;
    const groupBubbles = [];
    for (const [ri, row] of group.rows.entries()) {
      if (row.question !== gi * 10 + ri + 1 || row.bubbles?.length !== 4)
        throw new Error('Nomor soal atau jumlah pilihan tidak valid.');
      let priorX = priorGroupRight;
      for (const [bi, b] of row.bubbles.entries()) {
        if (!b || b.choice !== 'ABCD'[bi] || !bounded(b.radius, 3, 30) ||
            !bounded(b.x, b.radius + 6, pg.width - b.radius - 7) ||
            !bounded(b.y, b.radius + 6, pg.height - b.radius - 7) || b.x <= priorX)
          throw new Error('Urutan A–D, radius, atau posisi bulatan tidak valid.');
        if (all.some(a => Math.hypot(b.x - a.x, b.y - a.y) <= b.radius + a.radius))
          throw new Error('Posisi bulatan bertumpuk.');
        priorX = b.x;
        all.push(b);
        groupBubbles.push(b);
      }
      const averageY = row.bubbles.reduce((sum, b) => sum + b.y, 0) / 4;
      if (averageY <= priorRowY) throw new Error('Urutan baris soal tidak valid.');
      priorRowY = averageY;
    }
    priorGroupRight = Math.max(...groupBubbles.map(b => b.x));
  }
  return template;
}

export function newDraft() {
  return {...structuredClone(syntheticTemplate), id: 'tangerang-lab', name: 'LJK Ujian Kota Tangerang',
    calibration: 'draft', anchors: []};
}

export function importTemplate(text) {
  const template = validateTemplate(JSON.parse(text));
  // A portable file can supply geometry, but a fresh master check is needed to trust its anchors.
  return {...template, calibration: template.calibration === 'synthetic' ? 'synthetic' : 'draft'};
}

export async function rectify(source, corners, pg) {
  if (!validateQuad(corners, source.width, source.height, {minArea: .01, maxArea: 1}))
    throw new Error('Pilih sudut PG berurutan: kiri atas, kanan atas, kanan bawah, kiri bawah.');
  const cv = await loadOpenCV();
  const input = cv.matFromImageData(source.getContext('2d').getImageData(0, 0, source.width, source.height));
  let output;
  try {
    output = warpRegion(cv, input, corners, pg.width, pg.height);
    const canvas = document.createElement('canvas');
    canvas.width = pg.width;
    canvas.height = pg.height;
    cv.imshow(canvas, output);
    return canvas;
  } finally {
    output?.delete();
    input.delete();
  }
}

export async function verifyMaster(canvas, template) {
  validateTemplate(template);
  const cv = await loadOpenCV();
  const mat = cv.matFromImageData(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height));
  try {
    const image = enhanceImage(cv, mat);
    if (orientationEvidence(image, template) < .99 ||
        alignTemplate(image, template).some(group => group.confidence < .95))
      throw new Error('Master belum mengonfirmasi anchor dan pola semua kelompok. Periksa overlay.');
  } finally {
    mat.delete();
  }
}
