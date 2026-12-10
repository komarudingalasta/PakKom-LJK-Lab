import {documentCandidates} from './document.mjs';
import {enhanceImage} from './enhancement.mjs';
import {warpRegion} from './geometry.mjs';
import {captureEmptyReference} from './omr.mjs';

const width = 800, height = 275;
const rays = Array.from({length: 16}, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);

function sample(image, x, y) {
  const px = Math.round(x), py = Math.round(y);
  if (px < 0 || px >= image.width || py < 0 || py >= image.height) return 255;
  return image.original[py * image.width + px];
}

function ring(image, x, y, radius) {
  const contrast = rays.map(([dx, dy]) =>
    sample(image, x + dx * (radius + 2.5), y + dy * (radius + 2.5)) -
    sample(image, x + dx * radius, y + dy * radius));
  const coverage = contrast.filter(value => value > 16).length / rays.length;
  return coverage >= .625 ? contrast.reduce((sum, value) => sum + value, 0) / rays.length : 0;
}

function locate(image, seedX, seedY) {
  let best;
  for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
    for (const radius of [5, 5.5, 6, 6.5, 7, 7.5, 8]) {
      const x = seedX + dx, y = seedY + dy;
      const score = ring(image, x, y, radius) - .25 * Math.hypot(dx, dy);
      if (score > (best?.score ?? 16)) best = {x, y, radius, score};
    }
  }
  return best;
}

function numberInk(image, first, side) {
  let dark = 0, total = 0;
  for (let dx = 13; dx <= 28; dx++) for (let dy = -5; dy <= 5; dy++) {
    const x = first.x + side * dx, y = first.y + dy;
    const background = (sample(image, x, y - 8) + sample(image, x, y + 8)) / 2;
    dark += Math.max(0, background - sample(image, x, y) - 22);
    total++;
  }
  return dark / total;
}

export function numberOrientation(image, groups) {
  const {left, right} = groups.flatMap(group => group.rows).reduce((score, row) => ({
    left: score.left + numberInk(image, row.bubbles[0], -1),
    right: score.right + numberInk(image, row.bubbles[3], 1),
  }), {left: 0, right: 0});
  return {left, right, confidence: left > 60 ? left / Math.max(1, left + right) : 0};
}

function measureLayout(image, {first, groupPitch, choicePitch}) {
  const groups = [];
  for (let gi = 0; gi < 5; gi++) {
    const rows = [];
    for (let ri = 0; ri < 10; ri++) {
      const bubbles = [];
      for (let bi = 0; bi < 4; bi++) {
        // Search windows based on the printed layout, never stored as coordinates.
        const seedX = Math.round(image.width * (first + groupPitch * gi + choicePitch * bi));
        const seedY = Math.round(image.height * (.058 + .092 * ri + (ri >= 5 ? .027 : 0)));
        const match = locate(image, seedX, seedY);
        if (!match) return null;
        const {x, y, radius} = match;
        const bubble = {choice: 'ABCD'[bi], x, y, radius};
        bubble.empty = captureEmptyReference(image, bubble);
        bubbles.push(bubble);
      }
      rows.push({question: gi * 10 + ri + 1, bubbles});
    }
    const centers = rows.map(row => row.bubbles.reduce((sum, b) => sum + b.y, 0) / 4);
    const gaps = centers.slice(1).map((y, i) => y - centers[i]);
    const ordinary = gaps.filter((_, i) => i !== 4).sort((a, b) => a - b)[4];
    if (ordinary < 17 || ordinary > 30 || gaps[4] < ordinary + 3 ||
        gaps.some((gap, i) => i !== 4 && Math.abs(gap - ordinary) > 6) ||
        rows.some(row => row.bubbles.some((b, i) => i > 0 && b.x - row.bubbles[i - 1].x < 13))) return null;
    groups.push({id: gi + 1, rows});
  }
  const orientation = numberOrientation(image, groups);
  if (orientation.confidence < .64) return null;
  return {groups, orientation};
}

export function calibrateCanonicalPG(image) {
  // Only search priors vary with print/crop margins. Every stored coordinate
  // must still pass the same ring and group checks on the incoming pixels.
  for (const profile of [
    {first: .077, groupPitch: .199, choicePitch: .025},
    {first: .081, groupPitch: .201, choicePitch: .027},
  ]) {
    const measured = measureLayout(image, profile);
    if (measured) return measured;
  }
  return null;
}

export function detectMasterPG(cv, source) {
  const candidates = documentCandidates(cv, source, {region: true, maxSide: 1440});
  candidates.push({p: [[0, 0], [source.cols - 1, 0],
    [source.cols - 1, source.rows - 1], [0, source.rows - 1]]});
  for (const {p} of candidates) for (let rotation = 0; rotation < 4; rotation++) {
    const corners = p.slice(rotation).concat(p.slice(0, rotation));
    const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const ratio = (length(corners[0], corners[1]) + length(corners[2], corners[3])) /
      (length(corners[1], corners[2]) + length(corners[3], corners[0]));
    if (ratio < 1.65 || ratio > 4.6) continue;
    const rectified = warpRegion(cv, source, corners, width, height);
    try {
      const measured = calibrateCanonicalPG(enhanceImage(cv, rectified));
      if (!measured) continue;
      return {corners, rotation, template: {
        id: 'tangerang-asas-ganjil-2026-2027', name: 'LJK Ujian Kota Tangerang · ASAS Ganjil SMP 2026/2027',
        version: 1, calibration: 'provisional', orientationModel: 'question-columns',
        coordinateSystem: 'canonical PG pixels, top left origin',
        page: {width, height}, pg: {x: 0, y: 0, width, height}, anchors: [],
        groups: measured.groups,
      }};
    } finally {
      rectified.delete();
    }
  }
  return null;
}
