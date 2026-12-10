let pending;
let loadedAsset;
const defaultURL = new URL('../vendor/opencv.js', import.meta.url).href;

function ready(cv) {
  return ['Mat', 'GaussianBlur', 'Canny', 'findContours', 'warpPerspective']
    .every(name => typeof cv?.[name] === 'function');
}

// Emscripten 4.10 calls its then callback with the same thenable object.
// Hide then at the Promise boundary to avoid infinite Promise assimilation.
function runtimeValue(cv) {
  if (typeof cv.then !== 'function') return cv;
  return new Proxy(cv, {
    get(target, key, receiver) {
      return key === 'then' ? undefined : Reflect.get(target, key, receiver);
    },
  });
}

export function loadOpenCV({url = defaultURL, timeout = 30000} = {}) {
  if (pending) return pending;
  pending = new Promise((resolve, reject) => {
    let script;
    let poll;
    let done = false;
    let observed;
    const finish = (error, cv) => {
      if (done) return;
      done = true;
      clearTimeout(deadline);
      clearTimeout(poll);
      if (error) {
        script?.remove();
        reject(error);
      } else {
        resolve(runtimeValue(cv));
      }
    };
    const inspect = (cv = globalThis.cv) => {
      if (done) return;
      if (ready(cv)) return finish(null, cv);
      if (cv && observed !== cv && typeof cv.then === 'function') {
        observed = cv;
        cv.then(value => inspect(value), error => finish(error));
      }
      if (!done) {
        clearTimeout(poll);
        poll = setTimeout(() => inspect(), 50);
      }
    };
    const deadline = setTimeout(() => finish(new Error('OpenCV initialization timeout')), timeout);
    if (globalThis.cv || loadedAsset) {
      inspect();
      return;
    }
    if (typeof document === 'undefined') {
      finish(new Error('Local OpenCV asset unavailable'));
      return;
    }
    script = document.createElement('script');
    script.src = url;
    script.onload = () => {
      loadedAsset = true;
      inspect();
    };
    script.onerror = () => finish(new Error('Local OpenCV asset unavailable'));
    document.head.append(script);
  }).catch(error => {
    pending = null;
    throw error;
  });
  return pending;
}
