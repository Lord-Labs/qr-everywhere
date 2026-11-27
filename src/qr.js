import QRCode from 'qrcode';
import jsQR from 'jsqr';

export const initialStyle = { ink: '#171717', paper: '#ffffff', shape: 'Rounded', mode: 'Classic' };
export const swatches = ['#171717', '#5936a6', '#185642', '#8a341c', '#193e69'];
const baseSize = 1024;

function rgb(hex) {
  return [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
}

function drawCrop(context, image, x, y, side) {
  const crop = Math.min(image.width, image.height);
  context.drawImage(image, (image.width - crop) / 2, (image.height - crop) / 2, crop, crop, x, y, side, side);
}

function box(context, x, y, size, shape) {
  if (shape === 'Square') return context.fillRect(x, y, size, size);
  context.beginPath();
  if (shape === 'Dots') context.arc(x + size / 2, y + size / 2, size * 0.435, 0, Math.PI * 2);
  else context.roundRect(x, y, size, size, size * 0.28);
  context.fill();
}

export function paintQr(canvas, target, style = initialStyle, image, strength = 1) {
  const { modules } = QRCode.create(target, { errorCorrectionLevel: 'H' });
  const { size } = modules;
  const cell = Math.floor(baseSize / (size + 8));
  const edge = (size + 8) * cell;
  const start = cell * 4;
  canvas.width = canvas.height = edge;
  const context = canvas.getContext('2d', { willReadFrequently: true });

  context.fillStyle = style.paper;
  context.fillRect(0, 0, edge, edge);
  const art = style.mode === 'Image blend' && image;
  const ink = rgb(style.ink);
  const paper = rgb(style.paper);
  let colors;
  if (art) {
    drawCrop(context, image, start, start, size * cell);
    context.fillStyle = style.paper;
    context.globalAlpha = 0.17;
    context.fillRect(start, start, size * cell, size * cell);
    context.globalAlpha = 1;
    colors = context.getImageData(start, start, size * cell, size * cell).data;
  }

  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const dark = modules.get(row, column);
      const reserved = modules.isReserved(row, column);
      const x = start + column * cell;
      const y = start + row * cell;
      if (art && !reserved) {
        const offset = ((row * cell + Math.floor(cell / 2)) * size * cell + column * cell + Math.floor(cell / 2)) * 4;
        const targetColor = dark ? ink : paper;
        const corrected = targetColor.map((tone, index) => Math.round(tone * strength + colors[offset + index] * (1 - strength)));
        context.fillStyle = 'rgb(' + corrected.join(' ') + ')';
        const inset = Math.floor(cell * 0.13);
        box(context, x + inset, y + inset, cell - 2 * inset, style.shape === 'Dots' ? 'Rounded' : style.shape);
      } else if (dark || reserved) {
        context.fillStyle = dark ? style.ink : style.paper;
        box(context, x, y, cell, reserved ? 'Square' : style.shape);
      }
    }
  }

  if (style.mode === 'Logo' && image) {
    const side = Math.floor(edge * 0.14);
    const position = Math.floor((edge - side) / 2);
    const pad = Math.ceil(cell * 0.33);
    context.fillStyle = style.paper;
    context.beginPath();
    context.roundRect(position - pad, position - pad, side + pad * 2, side + pad * 2, pad * 1.6);
    context.fill();
    context.save();
    context.beginPath();
    context.roundRect(position, position, side, side, pad * 1.1);
    context.clip();
    drawCrop(context, image, position, position, side);
    context.restore();
  }
}

export function verifyQr(canvas, expected) {
  const sample = document.createElement('canvas');
  const context = sample.getContext('2d', { willReadFrequently: true });
  return [440, 272].every((size) => {
    sample.width = sample.height = size;
    context.drawImage(canvas, 0, 0, size, size);
    const data = context.getImageData(0, 0, size, size);
    return jsQR(data.data, size, size, { inversionAttempts: 'dontInvert' })?.data === expected;
  });
}

export function makeExampleArt(monochrome = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 560;
  const context = canvas.getContext('2d');
  context.fillStyle = monochrome ? '#eee' : '#e4d8fb';
  context.fillRect(0, 0, 560, 560);
  context.fillStyle = monochrome ? '#9d9d9d' : '#ffaf85';
  context.beginPath();
  context.arc(365, 177, 87, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = monochrome ? '#6a6a6a' : '#7e52c8';
  context.beginPath();
  context.moveTo(0, 429);
  context.quadraticCurveTo(155, 90, 316, 471);
  context.lineTo(560, 560);
  context.lineTo(0, 560);
  context.fill();
  context.fillStyle = monochrome ? '#343434' : '#332052';
  context.beginPath();
  context.moveTo(122, 560);
  context.quadraticCurveTo(340, 277, 560, 360);
  context.lineTo(560, 560);
  context.fill();
  return canvas;
}

export async function readArtwork(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error('اختر صورة PNG أو JPG أو WebP بحجم لا يتجاوز ١٠ ميغابايت.');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new Error('تعذّر فتح هذه الصورة.');
  } finally { URL.revokeObjectURL(url); }
}

export function exportPng(canvas, name) {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => {
    if (!blob) return reject(new Error('Could not export this QR code.'));
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = (name.trim().replace(/[\\/:*?"<>|]/g, '-').slice(0, 80) || 'qr-everywhere') + '.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    resolve();
  }, 'image/png'));
}
