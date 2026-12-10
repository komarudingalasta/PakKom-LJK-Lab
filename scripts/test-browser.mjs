import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';

const scope = '/PakKom-LJK-Pro/';
const baselineSHA = '533efafbc086158e30d7cf715bda6953b924fa4b';
const baselineFiles = new Map(['index.html', 'sw.js'].map(file =>
  [file, execFileSync('git', ['show', baselineSHA + ':' + file], {maxBuffer: 2 ** 23})]));
let serveBaseline = true;
const types = {html: 'text/html', js: 'text/javascript', mjs: 'text/javascript'};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  try {
    if (!path.startsWith(scope) || path.includes('..')) throw new Error('Missing path');
    const name = path.slice(scope.length) || 'index.html';
    const bytes = serveBaseline ? baselineFiles.get(name) : await readFile(new URL('../' + name, import.meta.url));
    if (!bytes) throw new Error('Missing baseline asset');
    res.writeHead(200, {'Content-Type': types[name.split('.').pop()] || 'application/octet-stream'});
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port + scope;
const profile = await mkdtemp(join(tmpdir(), 'pakkom-browser-'));
const browser = spawn(process.env.PAKKOM_CHROMIUM || 'chromium', [
  '--disable-features=BackForwardCache', '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
  '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
  '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank',
], {stdio: 'ignore'});
const exited = once(browser, 'exit');
let ws;
try {
  let endpoint;
  for (let i = 0; i < 100 && !endpoint; i++) {
    try {
      endpoint = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0];
    } catch {
      await delay(100);
    }
  }
  assert.ok(endpoint, 'Chromium CDP endpoint');
  const tabs = await (await fetch('http://127.0.0.1:' + endpoint + '/json/list')).json();
  ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, {once: true});
    ws.addEventListener('error', reject, {once: true});
  });
  let id = 0;
  const requests = new Map();
  const exceptions = [];
  ws.addEventListener('message', ({data}) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails);
    requests.get(message.id)?.(message);
  });
  function send(method, params = {}) {
    const request = ++id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        requests.delete(request);
        reject(new Error('CDP timeout: ' + method));
      }, 35000);
      requests.set(request, message => {
        requests.delete(request);
        clearTimeout(timer);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      });
      ws.send(JSON.stringify({id: request, method, params}));
    });
  }
  async function evaluate(expression) {
    const {result, exceptionDetails} = await send('Runtime.evaluate',
      {expression, awaitPromise: true, returnByValue: true});
    if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails));
    return result.value;
  }
  async function navigate(url) {
    await send('Page.navigate', {url});
    for (let i = 0; i < 100; i++) {
      if (await evaluate('location.href === ' + JSON.stringify(url) + ' && document.readyState === "complete"')) return;
      await delay(50);
    }
    throw new Error('Navigation did not complete: ' + url);
  }
  await send('Runtime.enable');
  await send('Network.enable');
  await navigate(origin);
  assert.equal(await evaluate(`(async () => {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
    for (let i = 0; i < 100 && !navigator.serviceWorker.controller; i++) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return Boolean(navigator.serviceWorker.controller);
  })()`), true);
  assert.equal(await evaluate(`(async () => {
    localStorage.setItem('pro-pakkom-last-class', '9A');
    localStorage.setItem('pro-pakkom-students-v1', JSON.stringify([{name:'Siswa Uji',className:'9A',absen:'01'}]));
    const db = await openPhotos();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('photos', 'readwrite');
      tx.objectStore('photos').put({original: new Blob(['fixture'])}, 'existing-photo');
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
    return document.title;
  })()`), 'PakKom LJK Scanner Pro');
  serveBaseline = false;
  assert.equal(await evaluate(`(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration.update();
    for (let i = 0; i < 150 && !registration.waiting; i++) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return registration.waiting?.state;
  })()`), 'installed');
  await navigate('about:blank');
  await delay(500);
  await navigate(origin);
  assert.equal(await evaluate(`(async () => {
    for (let i = 0; i < 150; i++) {
      const names = await caches.keys();
      if (navigator.serviceWorker.controller && !names.includes('pakkom-pro-v211-hd-capture')) return true;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return false;
  })()`), true);
  assert.deepEqual(await evaluate(`(async () => {
    const camera = await import('./scanner/camera.mjs');
    const stream = await camera.openCamera();
    const track = stream.getVideoTracks()[0];
    const video = document.createElement('video');
    video.muted = true;
    video.srcObject = stream;
    try {
      await video.play();
      await camera.configureCamera(track);
      const image = await camera.capturePhoto(stream, video, null, blob => createImageBitmap(blob));
      try {
        return [image.width > 0, image.height > 0];
      } finally {
        image.close?.();
      }
    } finally {
      camera.stopCamera(stream);
      if (track.readyState !== 'ended') throw new Error('Camera track still active');
    }
  })()`), [true, true]);
  await send('Network.emulateNetworkConditions',
    {offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0});
  await navigate(origin + '?scanner=reconstruction');
  assert.deepEqual(await evaluate(`(async () => {
    const module = await import('./scanner/opencv-runtime.mjs');
    const cv = await module.loadOpenCV();
    const mat = cv.Mat.ones(10, 10, cv.CV_8UC1);
    const sum = cv.countNonZero(mat);
    mat.delete();
    const preview = await import('./scanner/preview.mjs');
    const canvas = document.createElement('canvas');
    const verdict = await preview.previewScan(canvas);
    const actualWorker = await new Promise((resolve, reject) => {
      const worker = new Worker('./scanner/scan-worker.js');
      worker.onerror = event => { worker.terminate(); reject(new Error(event.message)); };
      worker.onmessage = ({data}) => {
        worker.terminate();
        if (data.error) reject(new Error(data.error));
        else resolve(data.result.status);
      };
      const buffer = new Uint8ClampedArray(16).buffer;
      worker.postMessage({width: 2, height: 2, buffer}, [buffer]);
    });
    const photo = await getPhoto('existing-photo');
    return [sum, verdict.status, verdict.canSave, actualWorker, (await photo.original.text()),
      localStorage.getItem('pro-pakkom-last-class')];
  })()`), [100, 'template-uncalibrated', false, 'template-uncalibrated', 'fixture', '9A']);
  const operators = '0 g 10 10 80 80 re f';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Resources << >> /Contents 4 0 R >>',
    '<< /Length ' + operators.length + ' >>\nstream\n' + operators + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  for (const [i, body] of objects.entries()) {
    offsets.push(pdf.length);
    pdf += (i + 1) + ' 0 obj\n' + body + '\nendobj\n';
  }
  const xref = pdf.length;
  pdf += 'xref\n0 5\n0000000000 65535 f \n' +
    offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('') +
    'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  assert.deepEqual(await evaluate(`(async () => {
    const file = new File([${JSON.stringify(pdf)}], 'fixture.pdf', {type: 'application/pdf'});
    const canvas = await itemImage({file, pdf: true, page: 1});
    const context = canvas.getContext('2d');
    const white = context.getImageData(0, 0, 1, 1).data[0];
    const black = context.getImageData(1200, 1200, 1, 1).data[0];
    const png = await new Promise(resolve => canvas.toBlob(resolve));
    const decoded = await itemImage({file: png, pdf: false});
    try {
      return [canvas.width, canvas.height, white, black, decoded.width];
    } finally {
      decoded.close?.();
    }
  })()`), [2400, 2400, 255, 0, 2400]);
  assert.deepEqual(exceptions, []);
  console.log('Chromium: repository subpath, V2.1.1 service worker upgrade, cold OpenCV initialization offline, worker, simulated camera, PDF, gallery decoding and storage fixture passed');
} finally {
  ws?.close();
  browser.kill();
  await exited.catch(() => {});
  server.closeAllConnections();
  server.close();
  await rm(profile, {recursive: true, force: true});
}
