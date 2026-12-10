import {validateQuad, warpDocument} from './geometry.mjs';

export function orderQuad(points) {
  const cx = points.reduce((sum, p) => sum + p[0], 0) / 4;
  const cy = points.reduce((sum, p) => sum + p[1], 0) / 4;
  const ordered = points.slice().sort((a, b) =>
    Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  const first = ordered.reduce((best, p, i) =>
    p[0] + p[1] < ordered[best][0] + ordered[best][1] ? i : best, 0);
  return ordered.slice(first).concat(ordered.slice(0, first));
}

function evidence(gray, edges, points) {
  const center = [0, 1].map(k => points.reduce((sum, p) => sum + p[k], 0) / 4);
  const sample = (mat, x, y) => mat.data[
    Math.max(0, Math.min(mat.rows - 1, Math.round(y))) * mat.cols +
    Math.max(0, Math.min(mat.cols - 1, Math.round(x)))];
  const sides = [];
  let polarity = 0;
  for (let i = 0; i < 4; i++) {
    const a = points[i], b = points[(i + 1) % 4];
    let hits = 0;
    for (let step = 1; step <= 19; step++) {
      const t = step / 20;
      const x = a[0] + t * (b[0] - a[0]);
      const y = a[1] + t * (b[1] - a[1]);
      const dx = center[0] - x, dy = center[1] - y;
      polarity += sample(gray, x + dx * .06, y + dy * .06) -
        sample(gray, x - dx * .06, y - dy * .06);
      let edge = false;
      for (let j = -4; j <= 4; j++) {
        const d = j / Math.hypot(dx, dy);
        edge ||= sample(edges, x + dx * d, y + dy * d) > 0;
      }
      hits += Number(edge);
    }
    sides.push(hits / 19);
  }
  return {continuity: Math.min(...sides), polarity: polarity / 76};
}

export function documentCandidates(cv, src, {region = false, maxSide = 960} = {}) {
  const owned = [];
  const keep = value => (owned.push(value), value);
  try {
    const small = keep(new cv.Mat()), gray = keep(new cv.Mat());
    const blur = keep(new cv.Mat()), edges = keep(new cv.Mat()), closed = keep(new cv.Mat());
    const contours = keep(new cv.MatVector()), hierarchy = keep(new cv.Mat());
    const kernel = keep(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(5, 5)));
    const scale = Math.min(1, maxSide / Math.max(src.cols, src.rows));
    cv.resize(src, small, new cv.Size(), scale, scale, cv.INTER_AREA);
    if (small.channels() === 1) small.copyTo(gray);
    else cv.cvtColor(small, gray, small.channels() === 4 ? cv.COLOR_RGBA2GRAY : cv.COLOR_RGB2GRAY);
    cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0);
    const mean = cv.mean(blur)[0];
    const high = Math.max(28, Math.min(110, mean * .46));
    cv.Canny(blur, edges, high * .35, high);
    cv.morphologyEx(edges, closed, cv.MORPH_CLOSE, kernel);
    cv.findContours(closed, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
    const candidates = [];
    if (region) {
      const adaptive = keep(new cv.Mat());
      cv.adaptiveThreshold(blur, adaptive, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY_INV, 31, 7);
      cv.bitwise_or(edges, adaptive, edges);
      cv.morphologyEx(edges, closed, cv.MORPH_CLOSE, kernel);
      cv.findContours(closed, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
    }
    for (let i = 0; i < contours.size(); i++) {
      const contour = contours.get(i);
      let approx;
      try {
        const area = Math.abs(cv.contourArea(contour)) / (small.cols * small.rows);
        if (area < (region ? .06 : .23) || area > .97) continue;
        approx = new cv.Mat();
        cv.approxPolyDP(contour, approx, .018 * cv.arcLength(contour, true), true);
        if (approx.rows !== 4 || !cv.isContourConvex(approx)) continue;
        const points = orderQuad(Array.from({length: 4}, (_, j) =>
          [approx.data32S[2 * j], approx.data32S[2 * j + 1]]));
        if (!validateQuad(points, small.cols, small.rows, {minArea: region ? .06 : .23})) continue;
        if (points.some(([x, y]) => x < 4 || y < 4 || x >= small.cols - 4 || y >= small.rows - 4)) continue;
        const lengths = points.map(([x, y], j) =>
          Math.hypot(x - points[(j + 1) % 4][0], y - points[(j + 1) % 4][1]));
        const axisRatio = (lengths[0] + lengths[2]) / (lengths[1] + lengths[3]);
        const ratio = Math.max(axisRatio, 1 / axisRatio);
        if ((region && ratio < 1.8) || ratio > (region ? 5.5 : 2.3) || Math.min(lengths[0], lengths[2]) / Math.max(lengths[0], lengths[2]) < .28 ||
            Math.min(lengths[1], lengths[3]) / Math.max(lengths[1], lengths[3]) < .28) continue;
        const {continuity, polarity} = evidence(gray, edges, points);
        if (continuity < .42 || (!region && polarity < 5)) continue;
        const p = points.map(([x, y]) => [x * src.cols / small.cols, y * src.rows / small.rows]);
        const confidence = .6 * continuity + .25 * Math.min(1, Math.abs(polarity) / 45) + .15 * area;
        candidates.push({p, area, confidence});
      } finally {
        approx?.delete();
        contour.delete();
      }
    }
    const unique = [];
    for (const candidate of candidates.sort((a, b) => b.confidence - a.confidence)) {
      if (!unique.some(other => candidate.p.every(([x, y], i) =>
        Math.hypot(x - other.p[i][0], y - other.p[i][1]) < Math.min(src.cols, src.rows) * .025))) {
        unique.push(candidate);
      }
    }
    return unique.slice(0, region ? 16 : 8);
  } finally {
    for (const obj of owned.reverse()) obj.delete();
  }
}

export function detectDocument(cv, src) {
  return documentCandidates(cv, src)[0] ?? null;
}

export function rectifyIfVerified(cv, src, candidate, verify) {
  if (!candidate || typeof verify !== 'function' || verify(candidate, src) !== true) {
    return {image: src, owned: false, reason: 'unverified-document'};
  }
  const image = warpDocument(cv, src, candidate.p);
  return image ? {image, owned: true, reason: 'verified'}
    : {image: src, owned: false, reason: 'invalid-geometry'};
}
