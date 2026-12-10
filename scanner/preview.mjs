import {loadOpenCV} from './opencv-runtime.mjs';
import {scanSheet} from './engine.mjs';

let worker;
let running;
let rejectRunning;

export function cancelPreview() {
  if (!running) return;
  worker?.terminate();
  worker = undefined;
  rejectRunning?.(new DOMException('Pemindaian dibatalkan', 'AbortError'));
}

async function inMainThread(pixels, options) {
  const cv = await loadOpenCV();
  const image = cv.matFromImageData(pixels);
  try {
    return {...scanSheet(cv, image, options), execution: "main"};
  } finally {
    image.delete();
  }
}

function inWorker(pixels, options) {
  worker ??= new Worker(new URL('./scan-worker.js', import.meta.url));
  return new Promise((resolve, reject) => {
    rejectRunning = reject;
    const timeout = setTimeout(() => reject(new Error('Worker initialization timeout')), 30000);
    worker.onmessage = ({data}) => data.error ? reject(new Error(data.error)) : resolve(data.result);
    worker.onerror = event => reject(new Error(event.message));
    worker.postMessage({width: pixels.width, height: pixels.height, buffer: pixels.data.buffer, options},
      [pixels.data.buffer]);
    runningCleanup = () => clearTimeout(timeout);
  });
}

let runningCleanup;
export function previewScan(canvas, options = {}) {
  if (running) return running;
  const pixels = () => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  running = (async () => {
    if (typeof Worker === 'function') {
      try {
        return await inWorker(pixels(), options);
      } catch (error) {
        worker?.terminate();
        worker = undefined;
        if (error.name === 'AbortError') throw error;
      }
    }
    return inMainThread(pixels(), options);
  })().finally(() => {
    runningCleanup?.();
    runningCleanup = undefined;
    rejectRunning = undefined;
    running = undefined;
  });
  return running;
}
