import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';

const scope = '/PakKom-LJK-Lab/';
let firstWorker = true;
const types = {html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml'};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  try {
    if (path === '/PakKom-LJK-Pro/') { res.writeHead(200, {'Content-Type': 'text/html'}).end('<title>Pro sentinel</title>'); return; }
    if (!path.startsWith(scope) || path.includes('..')) throw new Error('Missing path');
    const name = path.slice(scope.length) || 'index.html';
    let bytes = await readFile(new URL('../' + name, import.meta.url));
    if (firstWorker && name === 'sw.js') bytes = bytes.toString().replace('v1-alpha-2', 'test-previous');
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
  async function waitFor(expression) {
    for (let i = 0; i < 160; i++) {
      if (await evaluate(expression)) return;
      await delay(100);
    }
    throw new Error('Timed out: ' + expression + ' (' + await evaluate(
      'document.querySelector("#status")?.textContent + " / " + document.querySelector("#quality")?.textContent') + ')');
  }
  await send('Runtime.enable');
  await send('Network.enable');
  await navigate(new URL('/PakKom-LJK-Pro/', origin).href);
  await evaluate(`(async () => {
    localStorage.setItem('pro-pakkom-records-v2', 'sentinel');
    sessionStorage.setItem('pro-session', 'sentinel');
    const cache = await caches.open('pakkom-pro-v211-hd-capture');
    await cache.put(location.href, new Response('sentinel'));
    await new Promise((resolve, reject) => {
      const request = indexedDB.open('pro-pakkom-photos', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('photos');
      request.onerror = reject;
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('photos', 'readwrite');
        tx.objectStore('photos').put('sentinel', 'proof');
        tx.oncomplete = () => { db.close(); resolve(); };
      };
    });
  })()`);
  await navigate(origin);
  assert.equal(await evaluate('document.title'), 'PakKom LJK Lab');
  for (const [width, height] of [[390, 844], [412, 915], [768, 1024], [1440, 900]]) {
    await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: width < 600});
    assert.equal(await evaluate('document.querySelectorAll("#menu button").length'), 6);
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
  }
  await waitFor('Boolean(navigator.serviceWorker.controller)');
  assert.equal(await evaluate('navigator.serviceWorker.getRegistration().then(r => r.scope)'), origin);
  firstWorker = false;
  await evaluate('navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => true)');
  await waitFor('navigator.serviceWorker.getRegistration().then(r => r.waiting?.state === "installed")');
  await navigate('about:blank');
  await delay(500);
  await navigate(origin);
  await waitFor(`(async () => {
    const names = await caches.keys();
    return navigator.serviceWorker.controller && names.includes('pakkom-lab-shell-v1-alpha-2') &&
      !names.includes('pakkom-lab-shell-test-previous');
  })()`);
  await send('Network.emulateNetworkConditions',
    {offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0});
  await navigate(origin);
  const click = label => evaluate(`Array.from(document.querySelectorAll('button'))
    .find(b => b.offsetWidth && b.textContent.trim() === ${JSON.stringify(label)}).click()`);
  const menu = id => evaluate('document.querySelectorAll("#menu button")[' + id + '].click()');
  await menu(4);
  await click('Contoh sintetis');
  await waitFor('document.querySelector(".comparison") !== null');
  assert.equal(await evaluate('document.querySelector(".reconstruction").textContent.includes("PG ditemukan")'), true);
  assert.equal(await evaluate('document.querySelector(".legacy").textContent.includes("Mesin gagal")'), false);
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('pakkom-lab:diagnostics')).at(-1).reconstruction.execution`), 'worker');
  await click('Simpan sampel lokal');
  await waitFor('document.querySelector("#status").textContent.includes("tersimpan")');
  await click('← Beranda');
  await menu(3);
  await click('Validasi & simpan');
  await waitFor('localStorage.getItem("pakkom-lab:template") !== null');
  await evaluate(`(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 800; canvas.height = 275;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#eee'; ctx.fillRect(0, 0, 800, 275);
    ctx.strokeStyle = ctx.fillStyle = '#222'; ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 798, 273);
    for (let g = 0; g < 5; g++) for (let r = 0; r < 10; r++) {
      const x = 62 + g * 159, y = 15 + r * 25 + (r >= 5 ? 8 : 0);
      ctx.font = '11px sans-serif'; ctx.fillText(String(g * 10 + r + 1) + '.', x - 28, y + 4);
      for (let c = 0; c < 4; c++) {
        ctx.beginPath(); ctx.arc(x + c * 20, y, 7, 0, Math.PI * 2); ctx.stroke();
        ctx.font = '8px sans-serif'; ctx.fillText('ABCD'[c], x + c * 20 - 3, y + 3);
      }
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    const files = new DataTransfer();
    files.items.add(new File([blob], 'synthetic-asas.png', {type: 'image/png'}));
    const input = document.querySelector('#controls input[type=file]');
    input.files = files.files;
    input.dispatchEvent(new Event('change'));
  })()`);
  await waitFor('document.querySelector("#controls").textContent.includes("0/4 sudut PG")');
  await click('Kalibrasi otomatis ASAS 2026/2027');
  await waitFor('document.querySelector("#status").textContent.includes("200 bulatan terukur")');

  await click('← Beranda');
  await menu(1);
  await evaluate(`(async () => {
    const {renderFixture} = await import('./lab/media.mjs');
    const {syntheticTemplate} = await import('./scanner/template.mjs');
    const png = await new Promise(resolve => renderFixture(syntheticTemplate).toBlob(resolve));
    const files = new DataTransfer();
    files.items.add(new File([png], 'fixture-1.png', {type: 'image/png'}));
    files.items.add(new File([png], 'fixture-2.png', {type: 'image/png'}));
    const input = document.querySelector('#controls input[type=file]');
    input.files = files.files;
    input.dispatchEvent(new Event('change'));
  })()`);
  await waitFor('document.querySelector("#status").textContent.startsWith("2 sampel")');
  assert.equal(await evaluate('document.querySelector("#status").textContent.includes("0 gagal")'), true);
  await click('← Beranda');
  await menu(0);
  await click('Buka kamera');
  await waitFor('!document.querySelector("#capture").disabled');
  await evaluate('window.labTestTrack = document.querySelector("#video").srcObject.getVideoTracks()[0]');
  await click('Ambil foto');
  await waitFor('document.querySelector("#camera").hidden && document.querySelector(".reconstruction") !== null');
  assert.equal(await evaluate('labTestTrack.readyState'), 'ended');
  await evaluate(`(async () => {
    const {renderFixture} = await import('./lab/media.mjs');
    const {syntheticTemplate} = await import('./scanner/template.mjs');
    const canvas = renderFixture(syntheticTemplate);
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = canvas.captureStream(15);
      window.autoTestTrack = stream.getVideoTracks()[0];
      const ctx = canvas.getContext('2d');
      const area = ctx.getImageData(0, 0, 1, 1);
      const timer = setInterval(() => {
        if (window.autoTestTrack.readyState === 'ended') clearInterval(timer);
        else ctx.putImageData(area, 0, 0);
      }, 80);
      return stream;
    };
    document.querySelector('#auto').checked = true;
  })()`);
  await click('Buka kamera');
  await waitFor('window.autoTestTrack?.readyState === "ended" && document.querySelector("#camera").hidden');
  await waitFor('JSON.parse(localStorage.getItem("pakkom-lab:diagnostics")).at(-1).reconstruction.status === "ok"');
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

  await click('← Beranda');
  await menu(2);
  await evaluate(`(() => {
    const files = new DataTransfer();
    files.items.add(new File([${JSON.stringify(pdf)}], 'fixture.pdf', {type: 'application/pdf'}));
    const input = document.querySelector('#controls input[type=file]');
    input.files = files.files;
    input.dispatchEvent(new Event('change'));
  })()`);
  await waitFor('document.querySelector("#status").textContent.includes("1 halaman")');
  await click('Uji halaman');
  await waitFor('document.querySelector("#status").textContent.startsWith("1 sampel")');
  assert.equal(await evaluate('document.querySelector(".reconstruction") !== null'), true);
  await click('← Beranda');
  await menu(5);
  await waitFor('document.querySelector("#controls").textContent.includes("1 sampel")');
  await click('Uji seluruh dataset');
  await waitFor('document.querySelector("#output").textContent.includes("labeledOrientation")');
  await evaluate('window.confirm = () => true');
  await click('Reset data Lab');
  await waitFor('document.querySelector("#controls").textContent.includes("0 sampel")');
  assert.deepEqual(await evaluate(`(async () => {
    const cache = await caches.open('pakkom-pro-v211-hd-capture');
    const photo = await new Promise((resolve, reject) => {
      const request = indexedDB.open('pro-pakkom-photos', 1);
      request.onerror = reject;
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('photos');
        const value = tx.objectStore('photos').get('proof');
        tx.oncomplete = () => { db.close(); resolve(value.result); };
      };
    });
    return [localStorage.getItem('pro-pakkom-records-v2'), sessionStorage.getItem('pro-session'),
      await (await cache.match('/PakKom-LJK-Pro/')).text(), photo, localStorage.getItem('pakkom-lab:template')];
  })()`), ['sentinel', 'sentinel', 'sentinel', 'sentinel', null]);
  assert.deepEqual(exceptions, []);
  console.log('Chromium: four viewports, offline worker/legacy, template persistence, gallery batch, simulated manual/auto capture, cache update, PDF, dataset comparison and same-origin isolation passed');
} finally {
  ws?.close();
  browser.kill();
  await exited.catch(() => {});
  server.closeAllConnections();
  server.close();
  await rm(profile, {recursive: true, force: true});
}
