export function stopCamera(stream) {
  stream?.getTracks().forEach(track => track.stop());
}

export async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Kamera browser tidak tersedia.');
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {facingMode: {ideal: 'environment'}, width: {ideal: 2560}, height: {ideal: 1920}},
  });
}

export async function configureCamera(track) {
  const caps = track.getCapabilities?.() ?? {};
  for (const mode of ['focusMode', 'exposureMode', 'whiteBalanceMode']) {
    if (caps[mode]?.includes('continuous')) {
      try {
        await track.applyConstraints({advanced: [{[mode]: 'continuous'}]});
      } catch {
        // Some mobile browsers report a supported mode but reject the constraint.
      }
    }
  }
  return caps;
}

export async function capturePhoto(stream, video, selectedFrame, decodePhoto) {
  if (typeof ImageCapture === 'function') {
    try {
      return await decodePhoto(await new ImageCapture(stream.getVideoTracks()[0]).takePhoto());
    } catch {
      // Safari iPhone and some Android drivers require the video frame path.
    }
  }
  if (selectedFrame) return selectedFrame;
  const frame = document.createElement('canvas');
  frame.width = video.videoWidth;
  frame.height = video.videoHeight;
  frame.getContext('2d').drawImage(video, 0, 0);
  return frame;
}
