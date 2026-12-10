import {openCamera, stopCamera, configureCamera, capturePhoto} from '../scanner/camera.mjs';
import {previewScan} from '../scanner/preview.mjs';
import {canvasFor, decodeImage} from './media.mjs';
import {$} from './ui.mjs';

export function frameQuality(bytes, width) {
  let light = 0, sharpness = 0, count = 0;
  for (let i = width + 1; i < bytes.length / 4 - width - 1; i += 3) {
    const center = bytes[i * 4];
    light += center;
    sharpness += Math.abs(center * 4 - bytes[(i - width) * 4] - bytes[(i + width) * 4]
      - bytes[(i - 1) * 4] - bytes[(i + 1) * 4]);
    count++;
  }
  return {light: light / count, sharpness: sharpness / count};
}

export function createLiveScanner(readTemplate, onCapture) {
  const video = $('video'), overlay = $('overlay'), quality = $('quality');
  const preview = canvasFor(1, 1), context = preview.getContext('2d', {willReadFrequently: true});
  let stream, timer, generation = 0, capturing = false, stable = 0, prior, torch = false;
  let liveTask;

  async function close() {
    generation++;
    clearTimeout(timer);
    stopCamera(stream);
    stream = undefined;
    video.srcObject = null;
    $('camera').hidden = true;
    $('capture').disabled = true;
    prior = undefined;
    stable = 0;
    await liveTask?.catch(() => {});
  }

  async function shoot() {
    if (!stream || capturing || video.readyState < 2) return;
    const id = generation, started = performance.now();
    capturing = true;
    $('capture').disabled = true;
    try {
      await liveTask?.catch(() => {});
      if (id !== generation) return;
      const photo = await capturePhoto(stream, video, null, decodeImage);
      try {
        if (id !== generation) return;
        const scale = Math.min(1, 2400 / Math.max(photo.width, photo.height));
        const canvas = canvasFor(Math.round(photo.width * scale), Math.round(photo.height * scale));
        canvas.getContext('2d').drawImage(photo, 0, 0, canvas.width, canvas.height);
        const dimensions = `${video.videoWidth} × ${video.videoHeight}`;
        await close();
        await onCapture(canvas, performance.now() - started, dimensions);
      } finally {
        photo.close?.();
      }
    } finally {
      capturing = false;
      if (stream) $('capture').disabled = false;
    }
  }

  async function sample(id) {
    if (id !== generation || !stream) return;
    try {
      if (capturing || video.readyState < 2 || !video.videoWidth) return;
      const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
      const width = Math.round(video.videoWidth * scale), height = Math.round(video.videoHeight * scale);
      if (preview.width !== width || preview.height !== height) {
        preview.width = overlay.width = width;
        preview.height = overlay.height = height;
      }
      context.drawImage(video, 0, 0, width, height);
      const assessment = frameQuality(context.getImageData(0, 0, width, height).data, width);
      liveTask = previewScan(preview, {template: readTemplate(), testMode: true, geometryOnly: true, activeQuestions: 1});
      const scan = await liveTask;
      if (id !== generation || capturing) return;
      const validated = scan.status === 'ok' && scan.geometry >= .45 && scan.coverage >= .9;
      const points = validated ? scan.points : null;
      stable = points && prior && points.every((p, i) =>
        Math.hypot(p[0] - prior[i][0], p[1] - prior[i][1]) < Math.min(width, height) * .035) ? stable + 1 : 0;
      prior = points;
      const ctx = overlay.getContext('2d');
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = assessment.light < 35 ? '#f87171' : validated ? '#4ade80'
        : scan.pageCount ? '#facc15' : '#a3a3a3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      (points ?? [[width * .1, height * .2], [width * .9, height * .2],
        [width * .9, height * .8], [width * .1, height * .8]])
        .forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.stroke();
      quality.textContent = `${validated ? 'PG tervalidasi' : 'Cari area PG'} · Cahaya ${Math.round(assessment.light)} · Tajam ${assessment.sharpness.toFixed(1)} · Stabil ${Math.min(3, stable)}/3`;
      if ($('auto').checked && stable >= 3 && assessment.light >= 35 && assessment.sharpness >= 4) await shoot();
    } catch (error) {
      if (id === generation) quality.textContent = error.message;
    } finally {
      if (id === generation && stream) timer = setTimeout(() => sample(id), 550);
    }
  }

  async function open() {
    await close();
    const id = generation;
    $('camera').hidden = false;
    quality.textContent = 'Meminta akses kamera…';
    try {
      const next = await openCamera();
      if (id !== generation) return stopCamera(next);
      stream = next;
      video.srcObject = stream;
      await video.play();
      const track = stream.getVideoTracks()[0];
      const caps = await configureCamera(track);
      if (id !== generation) return;
      torch = false;
      $('torch').hidden = !caps.torch;
      $('torch').onclick = async () => {
        try {
          await track.applyConstraints({advanced: [{torch: !torch}]});
          torch = !torch;
        } catch (error) {
          quality.textContent = error.message;
        }
      };
      const resolution = $('resolution');
      resolution.replaceChildren(new Option('Otomatis', ''));
      for (const width of [640, 1280, 1920, 2560]) {
        if (width >= caps.width?.min && width <= caps.width?.max) resolution.add(new Option(width + ' px', width));
      }
      resolution.hidden = resolution.length < 2;
      resolution.onchange = async () => {
        try {
          await track.applyConstraints(resolution.value ? {width: {ideal: Number(resolution.value)}} : {});
        } catch (error) {
          quality.textContent = error.message;
        }
      };
      $('capture').disabled = false;
      sample(id);
    } catch (error) {
      if (id === generation) {
        await close();
        throw error;
      }
    }
  }
  $('close-camera').onclick = close;
  $('capture').onclick = () => shoot().catch(error => {
    quality.textContent = error.message;
    $('status').textContent = error.message;
  });
  window.addEventListener('pagehide', close);
  return {open, close};
}
