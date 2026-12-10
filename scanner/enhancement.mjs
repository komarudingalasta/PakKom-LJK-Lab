export function enhanceImage(cv, source) {
  const owned = [];
  const keep = value => (owned.push(value), value);
  try {
    const original = keep(new cv.Mat());
    const smooth = keep(new cv.Mat());
    const background = keep(new cv.Mat());
    const normalized = keep(new cv.Mat());
    const enhanced = keep(new cv.Mat());
    const detection = keep(new cv.Mat());
    if (source.channels() === 1) source.copyTo(original);
    else cv.cvtColor(source, original, source.channels() === 4 ? cv.COLOR_RGBA2GRAY : cv.COLOR_RGB2GRAY);
    cv.GaussianBlur(original, smooth, new cv.Size(3, 3), 0);
    const radius = Math.max(11, (Math.round(Math.min(source.rows, source.cols) * .065) | 1));
    cv.GaussianBlur(smooth, background, new cv.Size(radius, radius), 0);
    cv.divide(smooth, background, normalized, 224);
    const clahe = keep(new cv.CLAHE(cv.mean(original)[0] < 130 ? 2.5 : 1.4, new cv.Size(8, 8)));
    clahe.apply(normalized, enhanced);
    cv.adaptiveThreshold(enhanced, detection, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C,
      cv.THRESH_BINARY_INV, radius, 8);
    return {
      width: source.cols, height: source.rows,
      original: original.data.slice(), enhanced: enhanced.data.slice(), detection: detection.data.slice(),
    };
  } finally {
    for (const obj of owned.reverse()) obj.delete();
  }
}
