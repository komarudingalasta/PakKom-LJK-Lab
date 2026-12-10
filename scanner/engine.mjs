import {numberOrientation} from './master-calibration.mjs';
import {documentCandidates} from './document.mjs';
import {projectPoint, warpRegion} from './geometry.mjs';
import {enhanceImage} from './enhancement.mjs';
import {alignTemplate, orientationEvidence, tangerangTemplate} from './template.mjs';
import {readMarks} from './omr.mjs';

export function scanSheet(cv, source, {template = tangerangTemplate, activeQuestions = 50,
  testMode = false, diagnostics = false, geometryOnly = false} = {}) {
  const started = performance.now();
  const timings = {};
  const time = (stage, work) => {
    const begin = performance.now();
    try {
      return work();
    } finally {
      timings[stage] = (timings[stage] ?? 0) + performance.now() - begin;
    }
  };
  const result = (status, details = {}) => ({
    status, canSave: status === 'ok' && template.calibration === 'calibrated',
    ...details, timings: {...timings, total: performance.now() - started},
  });
  if (template.calibration !== 'calibrated' && !(testMode && ['synthetic', 'provisional'].includes(template.calibration))) {
    return result('template-uncalibrated');
  }

  const {page, pg} = template;
  const pages = time('document', () => template.orientationModel === 'question-columns' ? [] : documentCandidates(cv, source));
  const regions = time('pg', () => documentCandidates(cv, source, {region: true, maxSide: template.orientationModel === 'question-columns' ? 1440 : 960}));
  // A direct crop may already fill the frame. All 200 rings and the anchors
  // still need validation, including crops with no visible PG outline.
  regions.push({p: [[0, 0], [source.cols - 1, 0],
    [source.cols - 1, source.rows - 1], [0, source.rows - 1]], confidence: .45});

  const candidates = [];
  let sawGrid = false;
  const inspect = (points, path, rotation, geometry) => {
    const warped = time('perspective', () => warpRegion(cv, source, points, pg.width, pg.height));
    let image;
    try {
      image = time('preprocessing', () => enhanceImage(cv, warped));
    } finally {
      warped.delete();
    }
    const orientation = time('orientation', () => template.orientationModel === 'question-columns'
      ? numberOrientation(image, template.groups).confidence : orientationEvidence(image, template));
    // Coverage is checked even without anchors to distinguish ambiguity from a missing grid.
    const groups = time('alignment', () => alignTemplate(image, template));
    const coverage = Math.min(...groups.map(group => group.confidence));
    if (coverage < .9) return;
    sawGrid = true;
    if (orientation < .66) return;
    const index = (x, y) => y * image.width + x;
    const brightness = image.original[index(Math.floor(pg.width / 2), Math.floor(pg.height / 2))];
    const quality = Math.min(1, brightness / 160);
    candidates.push({points, path, rotation, geometry, orientation, coverage, image, groups,
      score: .24 * geometry + .28 * orientation + .39 * coverage + .09 * quality});
  };
  for (const [path, proposals] of [['document', pages], ['direct', regions]]) {
    for (const proposal of proposals) for (let rotation = 0; rotation < 4; rotation++) {
      const p = proposal.p.slice(rotation).concat(proposal.p.slice(0, rotation));
      const points = path === 'direct' ? p : (() => {
        const transform = warpRegion(cv, source, p, page.width, page.height, true);
        return [[pg.x, pg.y], [pg.x + pg.width - 1, pg.y],
          [pg.x + pg.width - 1, pg.y + pg.height - 1], [pg.x, pg.y + pg.height - 1]]
          .map(point => projectPoint(transform, point));
      })();
      inspect(points, path, rotation, proposal.confidence);
    }
  }
  const unique = [];
  for (const candidate of candidates.sort((a, b) => b.score - a.score)) {
    const tolerance = Math.min(source.cols, source.rows) * .025;
    if (!unique.some(other => candidate.points.every(([x, y], i) =>
      Math.hypot(x - other.points[i][0], y - other.points[i][1]) < tolerance))) unique.push(candidate);
  }
  const detection = {candidateCount: unique.length, pageCount: pages.length, regionCount: regions.length};
  if (!unique.length) return result(sawGrid ? 'orientation-ambiguous' : 'pattern-mismatch', detection);
  if (unique.length > 1 && unique[0].score - unique[1].score < .1) return result('orientation-ambiguous', detection);
  const {image, groups, score, ...candidate} = unique[0];
  const answers = geometryOnly ? [] : time('omr', () => readMarks(image, groups, activeQuestions));
  const invalid = answers.some(answer => answer.status === 'invalid_geometry');
  return result(invalid ? 'invalid-geometry' : 'ok', {...candidate, ...detection, confidence: score, answers,
    ...(diagnostics && {groups, image: {width: image.width, height: image.height,
      original: image.original, enhanced: image.enhanced}})});

}
