// Leitor de código de barras: câmera ou foto, tudo no aparelho.
let engine;
async function load() {
  if (engine) return engine;
  const Z = await import('@zxing/library'), F = Z.BarcodeFormat;
  const hints = new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128]], [Z.DecodeHintType.TRY_HARDER, true]]);
  const reader = new Z.MultiFormatOneDReader(hints);
  return (engine = (gray, w, h) => {
    try { return reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.RGBLuminanceSource(gray, w, h))), hints).getText(); } catch { return null; }
  });
}

const canvas = () => document.createElement('canvas');
// Lê uma imagem ou quadro de vídeo, em pé ou deitado
function read(decode, src, sw, sh, side, max, cv) {
  const k = Math.min(1, max / Math.max(sw, sh)), w = Math.round(sw * k), h = Math.round(sh * k);
  cv.width = side ? h : w; cv.height = side ? w : h;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (side) { g.translate(h, 0); g.rotate(Math.PI / 2); }
  g.drawImage(src, 0, 0, w, h);
  const { data } = g.getImageData(0, 0, cv.width, cv.height), gray = new Uint8ClampedArray(cv.width * cv.height);
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) gray[i] = (data[j] * 77 + data[j + 1] * 151 + data[j + 2] * 28) >> 8;
  return decode(gray, cv.width, cv.height);
}

export async function scanFile(file) {
  const decode = await load(), url = URL.createObjectURL(file), img = new Image(), cv = canvas();
  try {
    img.src = url; await img.decode();
    for (const max of [1600, 1000, 640]) for (const side of [false, true]) {
      const c = read(decode, img, img.naturalWidth, img.naturalHeight, side, max, cv); if (c) return c;
    }
    return null;
  } finally { URL.revokeObjectURL(url); }
}

// Devolve a função que desliga a câmera
export async function scanCamera(video, onCode) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 } } });
  let on = true, side = false; const cv = canvas();
  const stop = () => { on = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  try {
    video.srcObject = stream; await video.play();
    const decode = await load();
    const tick = () => {
      if (!on) return;
      if (video.videoWidth) { const c = read(decode, video, video.videoWidth, video.videoHeight, side, 1000, cv); side = !side; if (c) { stop(); return onCode(c); } }
      setTimeout(tick, 120);
    };
    tick();
  } catch (e) { stop(); throw e; }
  return stop;
}
