export function canvasFor(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export async function decodeImage(blob) {
  try {
    return await createImageBitmap(blob);
  } catch {
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export async function openPDF(file) {
  const pdf = await import('../vendor/pdfjs/pdf.min.mjs');
  pdf.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  return pdf.getDocument({data: await file.arrayBuffer()}).promise;
}

export async function fileCanvas(file, pageNumber = 1) {
  if (file.type === 'application/pdf' || file.name?.toLowerCase().endsWith('.pdf')) {
    const doc = await openPDF(file);
    try {
      const page = await doc.getPage(pageNumber);
      const base = page.getViewport({scale: 1});
      const viewport = page.getViewport({scale: 1800 / Math.max(base.width, base.height)});
      const canvas = canvasFor(Math.ceil(viewport.width), Math.ceil(viewport.height));
      await page.render({canvasContext: canvas.getContext('2d'), viewport}).promise;
      return canvas;
    } finally {
      await doc.destroy();
    }
  }
  const image = await decodeImage(file);
  try {
    const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
    const canvas = canvasFor(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    image.close?.();
  }
}

export function rotate(source) {
  const canvas = canvasFor(source.height, source.width);
  const ctx = canvas.getContext('2d');
  ctx.translate(source.height, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(source, 0, 0);
  return canvas;
}

export function renderFixture(template, filled = true) {
  const canvas = canvasFor(template.pg.width, template.pg.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f0f0f0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = ctx.strokeStyle = '#242424';
  ctx.lineWidth = 2.5;
  for (const a of template.anchors) ctx.fillRect(a.x - 3, a.y - 3, 7, 7);
  for (const group of template.groups) for (const row of group.rows) for (const b of row.bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.stroke();
    if (filled && ((row.question === 1 && b.choice === 'B') ||
      (row.question === 3 && 'AD'.includes(b.choice)))) ctx.fill();
  }
  return canvas;
}

export function download(name, content, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], {type}));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
