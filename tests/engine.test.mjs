import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {loadOpenCV} from '../scanner/opencv-runtime.mjs';
import {scanSheet} from '../scanner/engine.mjs';
import {documentCandidates} from '../scanner/document.mjs';
import {syntheticTemplate as template} from '../scanner/template.mjs';

globalThis.cv = createRequire(import.meta.url)('../vendor/opencv.js');
const cv = await loadOpenCV();

function fixture({page = false, anchors = true} = {}) {
  const image = new cv.Mat(page ? 1340 : 295, page ? 980 : 800, cv.CV_8UC1, new cv.Scalar(page ? 40 : 240));
  const rectangle = (x1, y1, x2, y2, gray, width = -1) =>
    cv.rectangle(image, new cv.Point(x1, y1), new cv.Point(x2, y2), new cv.Scalar(gray), width);
  if (page) rectangle(50, 50, 929, 1289, 240);
  const x = page ? template.pg.x + 50 : 0, y = page ? template.pg.y + 50 : 0;
  if (page) rectangle(x, y, x + 799, y + 294, 35, 2);
  if (anchors) for (const anchor of template.anchors) {
    rectangle(x + anchor.x - 3, y + anchor.y - 3, x + anchor.x + 3, y + anchor.y + 3, 30);
  }
  for (const group of template.groups) for (const row of group.rows) for (const bubble of row.bubbles) {
    const center = new cv.Point(x + bubble.x, y + bubble.y);
    cv.circle(image, center, bubble.radius, new cv.Scalar(35), 2);
    if (row.question === 1 && bubble.choice === 'B' ||
        row.question === 3 && ['A', 'D'].includes(bubble.choice)) {
      cv.circle(image, center, bubble.radius - 2, new cv.Scalar(65), -1);
    }
    if (row.question === 4 && bubble.choice === 'C') {
      cv.circle(image, center, bubble.radius - 2, new cv.Scalar(213), -1);
    }
  }
  return image;
}

test('direct PG at all four rotations preserves physical mapping and never saves synthetic grades', () => {
  const src = fixture(), rotated = new cv.Mat();
  try {
    for (const angle of [null, cv.ROTATE_90_CLOCKWISE, cv.ROTATE_180, cv.ROTATE_90_COUNTERCLOCKWISE]) {
      if (angle === null) src.copyTo(rotated);
      else cv.rotate(src, rotated, angle);
      const result = scanSheet(cv, rotated, {template, testMode: true, activeQuestions: 10});
      assert.equal(result.status, 'ok', JSON.stringify(result.timings));
      assert.equal(result.path, 'direct');
      assert.equal(result.canSave, false);
      assert.equal(result.answers.length, 10);
      assert.deepEqual(result.answers.slice(0, 4).map(a => [a.status, a.value]),
        [['single', 'B'], ['blank', ''], ['multiple', '?'], ['uncertain', '?']]);
    }
  } finally {
    rotated.delete();
    src.delete();
  }
});

test('full page projects PG back to source; uncalibrated and ambiguous inputs fail closed', () => {
  const full = fixture({page: true});
  const ambiguous = fixture({anchors: false});
  try {
    assert.equal(scanSheet(cv, full).status, 'template-uncalibrated');
    assert.ok(documentCandidates(cv, full).some(c => c.p[0][0] < 60));
    const result = scanSheet(cv, full, {template, testMode: true});
    assert.equal(result.status, 'ok');
    assert.equal(result.answers.length, 50);
    assert.ok(Math.hypot(result.points[0][0] - 90, result.points[0][1] - 770) < 10);
    assert.equal(scanSheet(cv, ambiguous, {template, testMode: true}).status, 'orientation-ambiguous');
  } finally {
    full.delete();
    ambiguous.delete();
  }
});

test('paper outlines on bright and dark backgrounds and rejected non-paper boundaries', () => {
  const fixtures = [
    {background: 18, points: [[95, 55], [475, 65], [460, 545], [90, 560]]},
    {background: 169, points: [[155, 40], [490, 135], [400, 560], [65, 465]]},
    {background: 50, points: [[215, 90], [410, 120], [487, 550], [89, 520]]},
    {background: 42, points: [[0, 48], [330, 48], [330, 550], [0, 550]], rejected: true},
    {background: 220, points: [[87, 95], [460, 95], [460, 455], [87, 455]], internal: true, rejected: true},
    {background: 63, points: null, rejected: true},
  ];
  for (const {background, points, internal, rejected} of fixtures) {
    const image = new cv.Mat(600, 560, cv.CV_8UC1, new cv.Scalar(background));
    try {
      if (points) {
        const contour = cv.matFromArray(4, 1, cv.CV_32SC2, points.flat());
        try {
          cv.fillConvexPoly(image, contour, new cv.Scalar(internal ? 220 : 246));
          if (internal) for (let i = 0; i < points.length; i++) {
            cv.line(image, new cv.Point(...points[i]), new cv.Point(...points[(i + 1) % 4]),
              new cv.Scalar(25), 3);
          }
        } finally {
          contour.delete();
        }
      }
      assert.equal(documentCandidates(cv, image).length === 0, Boolean(rejected), JSON.stringify(points));
    } finally {
      image.delete();
    }
  }
});

test('two sheets remain separate proposals', () => {
  const image = new cv.Mat(450, 720, cv.CV_8UC1, new cv.Scalar(32));
  try {
    for (const x of [20, 380]) {
      cv.rectangle(image, new cv.Point(x, 20), new cv.Point(x + 310, 410), new cv.Scalar(240), -1);
    }
    assert.equal(documentCandidates(cv, image).length, 2);
  } finally {
    image.delete();
  }
});

test('10, 20, 30, 40 and 50 active questions use the same physical grid', () => {
  const source = fixture();
  const samples = [];
  try {
    for (const activeQuestions of [10, 20, 30, 40, 50]) {
      const result = scanSheet(cv, source, {template, testMode: true, activeQuestions});
      assert.equal(result.status, 'ok');
      assert.equal(result.answers.length, activeQuestions);
      assert.equal(result.answers.at(-1).question, activeQuestions);
      samples.push(result.timings.total);
    }
  } finally {
    source.delete();
  }
  samples.sort((a, b) => a - b);
  console.log(JSON.stringify({case: 'direct PG', n: samples.length, medianMs: Math.round(samples[2]),
    p95Ms: Math.round(samples[4]), worstMs: Math.round(samples[4])}));
});

test('illumination gradient and deterministic sensor noise preserve clear marks', () => {
  const source = fixture();
  try {
    for (let y = 0; y < source.rows; y++) for (let x = 0; x < source.cols; x++) {
      const i = y * source.cols + x;
      const shadow = x > 250 && x < 460 ? .73 : 1;
      const noise = ((x * 17 + y * 31) % 11) - 5;
      source.data[i] = Math.min(255, Math.max(0,
        source.data[i] * shadow * (.7 + .3 * x / source.cols) + noise));
    }
    const result = scanSheet(cv, source, {template, testMode: true, activeQuestions: 10});
    assert.equal(result.status, 'ok');
    assert.equal(result.answers[0].value, 'B');
    assert.equal(result.answers[1].status, 'blank');
    assert.equal(result.answers[2].status, 'multiple');
  } finally {
    source.delete();
  }
});
