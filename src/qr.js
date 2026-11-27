import QRCode from 'qrcode';
import jsQR from 'jsqr';

export const initialStyle = {
  ink: '#171717',
  inkEnd: '#193e69',
  paper: '#ffffff',
  gradient: 'Solid',
  shape: 'Rounded',
  finderFrame: 'Square',
  finderCenter: 'Square',
  finderInk: null,
  finderCenterInk: null,
  margin: 4,
  mode: 'Classic',
  logoSize: 14,
  logoShape: 'Rounded',
};

const baseSize = 1024;
const rounding = { Soft: .16, RoundFrame: .28, FinderRounded: .15 };
const polygons = {
  Diamond: [[.5, 0], [1, .5], [.5, 1], [0, .5]],
  Hexagon: [[.22, 0], [.78, 0], [1, .5], [.78, 1], [.22, 1], [0, .5]],
  Chamfer: [[.19, 0], [.81, 0], [1, .19], [1, .81], [.81, 1], [.19, 1], [0, .81], [0, .19]],
  FinderChamfer: [[.13, 0], [.87, 0], [1, .13], [1, .87], [.87, 1], [.13, 1], [0, .87], [0, .13]],
};

function rgb(hex) {
  return [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
}

function drawCrop(context, image, x, y, side) {
  const crop = Math.min(image.width, image.height);
  context.drawImage(image, (image.width - crop) / 2, (image.height - crop) / 2, crop, crop, x, y, side, side);
}

function box(context, x, y, size, shape) {
  if (shape === 'Square') {
    context.fillRect(x, y, size, size);
    return;
  }

  context.beginPath();
  const polygon = polygons[shape];
  if (polygon) {
    context.moveTo(x + polygon[0][0] * size, y + polygon[0][1] * size);
    for (let index = 1; index < polygon.length; index++) {
      const [left, top] = polygon[index];
      context.lineTo(x + left * size, y + top * size);
    }
    context.closePath();
  } else if (shape === 'Dots' || shape === 'Circle') {
    const radius = size * (shape === 'Circle' ? .5 : .435);
    context.arc(x + size / 2, y + size / 2, radius, 0, 2 * Math.PI);
  } else if (shape === 'Horizontal') {
    context.roundRect(x, y + size * .14, size, size * .72, size * .32);
  } else if (shape === 'Vertical') {
    context.roundRect(x + size * .14, y, size * .72, size, size * .32);
  } else if (shape === 'Petal') {
    context.roundRect(x, y, size, size, [size * .48, size * .07, size * .48, size * .07]);
  } else {
    context.roundRect(x, y, size, size, size * (rounding[shape] ?? .28));
  }
  context.fill();
}

function gradientFill(context, start, span, style) {
  if (style.gradient === 'Solid') return style.ink;

  let gradient;
  if (style.gradient === 'Radial') {
    const center = start + span / 2;
    gradient = context.createRadialGradient(center, center, 0, center, center, span / 2);
  } else {
    const right = style.gradient !== 'Vertical' ? start + span : start;
    const bottom = style.gradient !== 'Horizontal' ? start + span : start;
    gradient = context.createLinearGradient(start, start, right, bottom);
  }
  gradient.addColorStop(0, style.ink);
  gradient.addColorStop(1, style.inkEnd);
  return gradient;
}

function gradientPosition(gradient, x, y) {
  if (gradient === 'Horizontal') return x;
  if (gradient === 'Vertical') return y;
  if (gradient === 'Diagonal') return (x + y) / 2;
  if (gradient === 'Radial') return Math.min(1, Math.hypot(x - .5, y - .5) * 2);
  return 0;
}

function drawFinder(context, x, y, cell, style) {
  context.fillStyle = style.paper;
  context.fillRect(x, y, cell * 7, cell * 7);
  const frame = style.finderFrame === 'Chamfer' ? 'FinderChamfer' : style.finderFrame;
  const center = { Chamfer: 'FinderChamfer', Rounded: 'FinderRounded' }[style.finderCenter] ?? style.finderCenter;
  context.fillStyle = style.finderInk ?? style.ink;
  box(context, x, y, cell * 7, frame);
  context.fillStyle = style.paper;
  box(context, x + cell, y + cell, cell * 5, frame);
  context.fillStyle = style.finderCenterInk ?? style.finderInk ?? style.ink;
  box(context, x + cell * 2, y + cell * 2, cell * 3, center);
}

function logoPath(context, x, side, padding, shape) {
  context.beginPath();
  if (shape === 'Circle') {
    context.arc(x + side / 2, x + side / 2, side / 2, 0, 2 * Math.PI);
  } else {
    context.roundRect(x, x, side, side, shape === 'Square' ? 0 : padding);
  }
}

function drawLogo(context, edge, cell, size, style, image) {
  const logoSize = Math.min(18, Math.max(10, style.logoSize));
  const side = Math.floor((size + 8) * cell * logoSize / 100);
  const position = Math.floor((edge - side) / 2);
  const pad = Math.ceil(cell * .33);

  context.fillStyle = style.paper;
  logoPath(context, position - pad, side + 2 * pad, pad * 1.6, style.logoShape);
  context.fill();

  context.save();
  logoPath(context, position, side, pad * 1.1, style.logoShape);
  context.clip();
  drawCrop(context, image, position, position, side);
  context.restore();
}

export function paintQr(canvas, target, settings = initialStyle, image, strength = 1) {
  const style = { ...initialStyle, ...settings };
  const { modules } = QRCode.create(target, { errorCorrectionLevel: 'H' });
  const { size } = modules;
  const margin = Math.max(4, Math.min(10, Math.trunc(style.margin)));
  const cell = Math.floor(baseSize / (size + 2 * margin));
  const edge = (size + 2 * margin) * cell;
  const start = cell * margin;
  const span = size * cell;
  canvas.width = canvas.height = edge;
  const context = canvas.getContext('2d', { willReadFrequently: true });

  context.fillStyle = style.paper;
  context.fillRect(0, 0, edge, edge);
  const paint = gradientFill(context, start, span, style);
  const art = style.mode === 'Image blend' && image;
  const ink = rgb(style.ink);
  const inkEnd = rgb(style.inkEnd);
  const paper = rgb(style.paper);
  let colors;
  if (art) {
    drawCrop(context, image, start, start, span);
    context.fillStyle = style.paper;
    context.globalAlpha = .17;
    context.fillRect(start, start, span, span);
    context.globalAlpha = 1;
    colors = context.getImageData(start, start, span, span).data;
  }

  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const dark = modules.get(row, column);
      const reserved = modules.isReserved(row, column);
      const x = start + column * cell;
      const y = start + row * cell;
      if (art && !reserved) {
        const middle = Math.floor(cell / 2);
        const offset = ((row * cell + middle) * span + column * cell + middle) * 4;
        const mix = gradientPosition(style.gradient, (column + .5) / size, (row + .5) / size);
        const tone = dark ? ink.map((component, index) => component + (inkEnd[index] - component) * mix) : paper;
        const corrected = tone.map((component, index) => Math.round(component * strength + colors[offset + index] * (1 - strength)));
        context.fillStyle = 'rgb(' + corrected.join(' ') + ')';
        const inset = Math.floor(cell * .13);
        box(context, x + inset, y + inset, cell - 2 * inset, style.shape);
      } else if (dark || reserved) {
        context.fillStyle = dark ? (reserved ? style.ink : paint) : style.paper;
        box(context, x, y, cell, reserved ? 'Square' : style.shape);
      }
    }
  }

  // Restyle the 7×7 finders while retaining their one-module light separators.
  const far = start + (size - 7) * cell;
  drawFinder(context, start, start, cell, style);
  drawFinder(context, far, start, cell, style);
  drawFinder(context, start, far, cell, style);

  if (style.mode === 'Logo' && image) drawLogo(context, edge, cell, size, style, image);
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
