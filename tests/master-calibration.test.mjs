import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {loadOpenCV} from '../scanner/opencv-runtime.mjs';
import {detectMasterPG} from '../scanner/master-calibration.mjs';
import {scanSheet} from '../scanner/engine.mjs';
import {readMarks} from '../scanner/omr.mjs';
import {enhanceImage} from '../scanner/enhancement.mjs';
import {validateTemplate, importTemplate} from '../lab/template-editor.mjs';

globalThis.cv = createRequire(import.meta.url)('../vendor/opencv.js');
const cv = await loadOpenCV();
const ink = new cv.Scalar(35);

function printedPG(wider = false) {
  const pg = new cv.Mat(275, 800, cv.CV_8UC1, new cv.Scalar(239));
  cv.rectangle(pg, new cv.Point(0, 0), new cv.Point(799, 274), ink, 2);
  for (let g = 0; g < 5; g++) for (let r = 0; r < 10; r++) {
    const y = 15 + r * 25 + (r >= 5 ? 8 : 0) + (g % 2);
    const first = wider ? 65 + 161 * g : 62 + 159 * g;
    cv.putText(pg, String(g * 10 + r + 1) + '.', new cv.Point(first - 28, y + 4),
      cv.FONT_HERSHEY_SIMPLEX, .34, ink, 1);
    for (let c = 0; c < 4; c++) {
      const x = first + c * (wider ? 22 : 20);
      cv.circle(pg, new cv.Point(x, y), 7, ink, 2);
      cv.putText(pg, 'ABCD'[c], new cv.Point(x - 3, y + 3), cv.FONT_HERSHEY_SIMPLEX, .27, ink, 1);
    }
  }
  return pg;
}

test('synthetic printed master measures 200 centers, keeps row spacing and excludes printed A–D', () => {
  const input = printedPG();
  try {
    const measurement = detectMasterPG(cv, input);
    assert.ok(measurement, 'automatic PG calibration');
    const {template} = measurement;
    validateTemplate(template);
    assert.equal(importTemplate(JSON.stringify(template)).calibration, 'provisional');
    const groups = template.groups.map(g => ({...g, confidence: 1}));
    const flattened = groups.flatMap(g => g.rows.flatMap(row => row.bubbles));
    assert.equal(flattened.length, 200);
    assert.ok(groups.every(g => g.rows[5].bubbles[0].y - g.rows[4].bubbles[0].y > 28));
    const before = JSON.stringify(groups);
    const image = enhanceImage(cv, input);
    for (let active = 1; active <= 50; active++) {
      const answers = readMarks(image, groups, active);
      assert.equal(answers.length, active);
      assert.equal(answers.filter(a => a.status !== 'blank').length, 0);
    }
    assert.equal(JSON.stringify(groups), before);
    for (const [row, choices, tone] of [[0, [1], 45], [1, [0, 3], 45], [2, [2], 203]]) {
      for (const index of choices) {
        const b = groups[0].rows[row].bubbles[index];
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          if (dx * dx + dy * dy > 16) continue;
          const pixel = (b.y + dy) * input.cols + b.x + dx;
          input.data[pixel] = Math.min(input.data[pixel], tone);
        }
      }
    }
    const answers = readMarks(enhanceImage(cv, input), groups, 50);
    assert.deepEqual(answers.slice(0, 3).map(a => a.status), ['single', 'multiple', 'uncertain']);
  } finally {
    input.delete();
  }
});

test('synthetic full-page PG boundary and four orientations use provisional template only in Lab', () => {
  const input = printedPG(), rotated = new cv.Mat();
  const full = new cv.Mat(1100, 900, cv.CV_8UC1, new cv.Scalar(239));
  const region = full.roi(new cv.Rect(50, 470, 800, 275));
  try {
    input.copyTo(region);
    cv.putText(full, 'PILIHAN GANDA', new cv.Point(50, 455), cv.FONT_HERSHEY_SIMPLEX, .75, ink, 2);
    const master = detectMasterPG(cv, full);
    assert.ok(master, 'PG border found on full sheet');
    const {template} = master;
    const whole = scanSheet(cv, full, {template, testMode: true});
    assert.equal(whole.status, 'ok');
    assert.equal(whole.answers.filter(a => a.status === 'blank').length, 50);
    assert.equal(scanSheet(cv, input, {template}).status, 'template-uncalibrated');
    for (const rotation of [null, cv.ROTATE_90_CLOCKWISE, cv.ROTATE_180, cv.ROTATE_90_COUNTERCLOCKWISE]) {
      if (rotation === null) input.copyTo(rotated);
      else cv.rotate(input, rotated, rotation);
      const result = scanSheet(cv, rotated, {template, testMode: true});
      assert.equal(result.status, 'ok', JSON.stringify(result));
      assert.equal(result.canSave, false);
      assert.equal(result.answers.filter(a => a.value !== '').length, 0);
    }
  } finally {
    region.delete(); full.delete(); rotated.delete(); input.delete();
  }
});

test('synthetic perspective and smooth shadow preserve blank classification', () => {
  const input = printedPG();
  const target = new cv.Mat();
  const src = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, 799, 0, 799, 274, 0, 274]);
  const dst = cv.matFromArray(4, 1, cv.CV_32FC2, [38, 57, 860, 39, 842, 330, 48, 344]);
  const transform = cv.getPerspectiveTransform(src, dst);
  try {
    const {template} = detectMasterPG(cv, input);
    cv.warpPerspective(input, target, transform, new cv.Size(900, 390), cv.INTER_LINEAR, cv.BORDER_CONSTANT,
      new cv.Scalar(237));
    for (let i = 0; i < target.data.length; i++) {
      const x = i % target.cols;
      target.data[i] = Math.round(target.data[i] * (.82 + .18 * x / target.cols));
    }
    const result = scanSheet(cv, target, {template, testMode: true});
    assert.equal(result.status, 'ok', JSON.stringify(result));
    assert.ok(result.answers.every(a => a.status === 'blank'));
  } finally {
    transform.delete(); dst.delete(); src.delete(); target.delete(); input.delete();
  }
});

test('the wider synthetic print variant still maps D of group five to its measured ring', () => {
  const input = printedPG(true);
  try {
    const result = detectMasterPG(cv, input);
    assert.ok(result);
    const last = result.template.groups[4].rows[9].bubbles[3];
    assert.equal(last.choice, 'D');
    assert.ok(Math.abs(last.x - 775) <= 1);
  } finally {
    input.delete();
  }
});
