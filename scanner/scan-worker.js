let runtime;
self.onmessage = async ({data}) => {
  try {
    runtime ??= (async () => {
      importScripts('../vendor/opencv.js');
      const {loadOpenCV} = await import('./opencv-runtime.mjs');
      const {scanSheet} = await import('./engine.mjs');
      return {cv: await loadOpenCV(), scanSheet};
    })();
    const {cv, scanSheet} = await runtime;
    const pixels = new ImageData(new Uint8ClampedArray(data.buffer), data.width, data.height);
    const image = cv.matFromImageData(pixels);
    try {
      self.postMessage({result: {...scanSheet(cv, image, data.options), execution: "worker"}});
    } finally {
      image.delete();
    }
  } catch (error) {
    self.postMessage({error: error.message});
  }
};
