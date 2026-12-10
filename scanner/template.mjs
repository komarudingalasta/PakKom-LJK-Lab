const choices = ['A', 'B', 'C', 'D'];
const groups = Array.from({length: 5}, (_, group) => ({
  id: group + 1,
  rows: Array.from({length: 10}, (_, row) => ({
    question: group * 10 + row + 1,
    bubbles: choices.map((choice, column) => ({
      choice, x: 41 + group * 156 + column * 27, y: 49 + row * 24, radius: 7,
    })),
  })),
}));

// Test fixture coordinates, measured in canonical PG pixels.
export const syntheticTemplate = Object.freeze({
  id: 'tangerang-synthetic',
  name: 'LJK Ujian Kota Tangerang (sintetis)',
  version: 1,
  calibration: 'synthetic',
  coordinateSystem: 'canonical pixels, top left origin',
  page: {width: 880, height: 1240},
  pg: {x: 40, y: 720, width: 800, height: 295},
  anchors: [{x: 22, y: 19}, {x: 35, y: 19}, {x: 22, y: 30}],
  groups,
});

export const tangerangTemplate = Object.freeze({
  id: 'tangerang',
  name: 'LJK Ujian Kota Tangerang',
  calibration: 'uncalibrated',
  version: 1,
});

function pixel(image, width, x, y) {
  return image[Math.round(y) * width + Math.round(x)] ?? 255;
}

function circleEvidence(image, width, x, y, radius) {
  let score = 0;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const dx = Math.cos(a), dy = Math.sin(a);
    score += pixel(image, width, x + dx * (radius + 3), y + dy * (radius + 3)) -
      pixel(image, width, x + dx * radius, y + dy * radius);
  }
  return score / 8;
}

export function alignTemplate(image, template) {
  const {original, width} = image;
  const aligned = [];
  for (const group of template.groups) {
    const bubbles = group.rows.flatMap(row => row.bubbles);
    const origin = bubbles[0];
    let best;
    for (const scale of [.98, 1, 1.02]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const map = bubble => ({
        ...bubble, x: origin.x + dx + (bubble.x - origin.x) * scale,
        y: origin.y + dy + (bubble.y - origin.y) * scale,
        radius: bubble.radius * scale,
      });
      const evidence = bubbles.map(map).map(b =>
        circleEvidence(original, width, b.x, b.y, b.radius));
      const coverage = evidence.filter(strength => strength > 12).length / evidence.length;
      const score = evidence.reduce((sum, strength) =>
        sum + Math.max(-40, Math.min(100, strength)), 0) / evidence.length;
      if (!best || score > best.score) best = {map, coverage, score};
    }
    aligned.push({
      id: group.id, confidence: best.coverage,
      rows: group.rows.map(row => ({...row, bubbles: row.bubbles.map(best.map)})),
    });
  }
  return aligned;
}

export function orientationEvidence(image, template) {
  return template.anchors.filter(({x, y}) => {
    const sample = (dx, dy) => pixel(image.original, image.width, x + dx, y + dy);
    return sample(0, 0) + 35 < (sample(-5, 0) + sample(5, 0) + sample(0, 5) + sample(0, -5)) / 4;
  }).length / template.anchors.length;
}
