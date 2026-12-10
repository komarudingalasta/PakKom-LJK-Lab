import test from 'node:test';
import assert from 'node:assert/strict';
import {syntheticTemplate} from '../scanner/template.mjs';
import {importTemplate, validateTemplate} from '../lab/template-editor.mjs';
import {frameQuality} from '../lab/live.mjs';

test('template round-trip validates 200 bubbles and treats imported calibration as draft', () => {
  assert.equal(syntheticTemplate.groups.flatMap(g => g.rows).flatMap(r => r.bubbles).length, 200);
  assert.deepEqual(importTemplate(JSON.stringify(syntheticTemplate)), syntheticTemplate);
  assert.equal(importTemplate(JSON.stringify({...syntheticTemplate, calibration: 'calibrated'})).calibration, 'draft');
});

for (const [name, modify] of [
  ['duplicate question', t => { t.groups[0].rows[1].question = 1; }],
  ['invalid choice', t => { t.groups[0].rows[1].bubbles[0].choice = 'D'; }],
  ['outside image', t => { t.groups[0].rows[1].bubbles[0].x = -2; }],
  ['invalid radius', t => { t.groups[0].rows[1].bubbles[0].radius = 0; }],
  ['missing group', t => { t.groups.pop(); }],
  ['duplicate anchor', t => { t.anchors[1] = t.anchors[0]; }],
]) test('rejects ' + name, () => {
  const template = structuredClone(syntheticTemplate);
  modify(template);
  assert.throws(() => validateTemplate(template));
});

test('live quality distinguishes flat dark frames from high contrast images', () => {
  const dark = new Uint8ClampedArray(20 * 20 * 4).fill(15);
  assert.deepEqual(frameQuality(dark, 20), {light: 15, sharpness: 0});
  const edges = Uint8ClampedArray.from(dark, (_, i) => (i >> 2) % 2 ? 230 : 40);
  assert.ok(frameQuality(edges, 20).sharpness > 4);
});
