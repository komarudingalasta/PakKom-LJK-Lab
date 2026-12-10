import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {loadOpenCV} from '../scanner/opencv-runtime.mjs';
import {warpDocument} from '../scanner/geometry.mjs';

test('official OpenCV WASM initializes once and processes an image', async () => {
  globalThis.cv = createRequire(import.meta.url)('../vendor/opencv.js');
  const first = loadOpenCV();
  assert.equal(loadOpenCV(), first);
  const cv = await first;
  const owned = [];
  const keep = mat => (owned.push(mat), mat);
  try {
    const source = keep(cv.Mat.zeros(120, 160, cv.CV_8UC1));
    const blur = keep(new cv.Mat());
    const edges = keep(new cv.Mat());
    const contours = keep(new cv.MatVector());
    const hierarchy = keep(new cv.Mat());
    cv.rectangle(source, new cv.Point(20, 20), new cv.Point(140, 100), new cv.Scalar(240), -1);
    cv.GaussianBlur(source, blur, new cv.Size(5, 5), 0);
    assert.ok(blur.ucharAt(20, 30) > 0 && blur.ucharAt(20, 30) < 240);
    cv.Canny(blur, edges, 40, 120);
    assert.ok(cv.countNonZero(edges) > 300);
    cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    assert.equal(contours.size(), 1);
    const warped = keep(warpDocument(cv, source, [[20, 20], [140, 20], [140, 100], [20, 100]]));
    assert.equal(warped.ucharAt(40, 60), 240);
  } finally {
    for (const obj of owned.reverse()) obj.delete();
    delete globalThis.cv;
  }
});
