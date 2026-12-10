function bubbleEvidence(image, bubble) {
  const {x, y, radius} = bubble;
  const measure = data => {
    let sum = 0, squared = 0, count = 0, reference = 0, outer = 0;
    const interior = [];
    for (let dy = -Math.ceil(radius + 5); dy <= radius + 5; dy++) {
      for (let dx = -Math.ceil(radius + 5); dx <= radius + 5; dx++) {
        const distance = dx * dx + dy * dy;
        const px = Math.round(x) + dx, py = Math.round(y) + dy;
        if (px < 0 || py < 0 || px >= image.width || py >= data.length / image.width) continue;
        const gray = data[py * image.width + px];
        if (distance <= (radius * .68) ** 2) {
          interior.push(gray);
          sum += gray;
          squared += gray * gray;
          count++;
        } else if (distance >= (radius + 2) ** 2 && distance <= (radius + 5) ** 2) {
          reference += gray;
          outer++;
        }
      }
    }
    const background = reference / outer;
    const darkness = background - sum / count;
    const texture = Math.sqrt(Math.max(0, squared / count - (sum / count) ** 2));
    const fill = interior.filter(value => value < background - 24).length / count;
    return {darkness, texture, fill};
  };
  return {choice: bubble.choice, original: measure(image.original), enhanced: measure(image.enhanced)};
}

export function readMarks(image, groups, activeQuestions) {
  if (!Number.isInteger(activeQuestions) || activeQuestions < 1 || activeQuestions > 50) {
    throw new RangeError('Jumlah soal aktif harus 1–50');
  }
  const accepted = groups.length === 5 && groups.every((group, gi) =>
    group.confidence >= .9 && group.rows?.length === 10 &&
    group.rows.every((row, ri) => row.question === gi * 10 + ri + 1 &&
      row.bubbles?.length === 4 && row.bubbles.every((b, bi) =>
        b.choice === 'ABCD'[bi] && Number.isFinite(b.x) && Number.isFinite(b.y) &&
        Number.isFinite(b.radius) && b.radius > 0 &&
        b.x - b.radius - 5 >= 0 && b.y - b.radius - 5 >= 0 &&
        b.x + b.radius + 5 < image.width &&
        b.y + b.radius + 5 < image.original.length / image.width)));
  if (!accepted) return Array.from({length: activeQuestions}, (_, i) => ({
    question: i + 1, status: 'invalid_geometry', value: '?', confidence: 0, reason: 'Pola bulatan tidak sesuai',
  }));
  return groups.flatMap(group => group.rows).slice(0, activeQuestions).map(row => {
    const measurements = row.bubbles.map(bubble => bubbleEvidence(image, bubble));
    const reference = Math.max(0, Math.min(...measurements.map(b => b.original.darkness), 12));
    const strong = measurements.filter(b => b.original.darkness - reference >= 30 &&
      b.original.fill >= .52 && (b.enhanced.darkness >= 16 || b.original.darkness >= 55));
    const weak = measurements.some(b => !strong.includes(b) &&
      (b.original.darkness - reference > 11 || b.enhanced.darkness > 21 ||
        (b.original.fill > .12 && b.original.texture > 16)));
    const status = strong.length > 1 ? 'multiple' : weak ? 'uncertain'
      : strong.length === 1 ? 'single' : 'blank';
    const reason = {multiple: 'Beberapa bulatan terisi', single: 'Arsiran terkonfirmasi',
      uncertain: 'Arsiran tipis atau tidak merata', blank: 'Interior bulatan bersih'}[status];
    return {question: row.question, status, reason,
      value: status === 'single' ? strong[0].choice : status === 'blank' ? '' : '?',
      confidence: status === 'uncertain' ? .35 : status === 'blank' ? .88 : .9, measurements};
  });
}
