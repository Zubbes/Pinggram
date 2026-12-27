export function renderIconToCanvas(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const drawRoundedRect = (x: number, y: number, w: number, h: number, radius: number) => {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  };

  // Outer Instagram-style rounded squircle clip
  drawRoundedRect(0, 0, size, size, size * 0.24);
  ctx.save();
  ctx.clip();

  // Base diagonal gradient (blue -> violet -> magenta -> coral)
  const baseGrad = ctx.createLinearGradient(size * 0.1, 0, size * 0.9, size);
  baseGrad.addColorStop(0, '#4F5BD5');
  baseGrad.addColorStop(0.32, '#962FBF');
  baseGrad.addColorStop(0.65, '#D62976');
  baseGrad.addColorStop(1, '#FA7E1E');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Warm radial yellow-orange glow from bottom-left (classic Instagram signature)
  const warmGlow = ctx.createRadialGradient(
    size * 0.28,
    size * 1.02,
    size * 0.04,
    size * 0.28,
    size * 0.98,
    size * 0.78
  );
  warmGlow.addColorStop(0, '#FDF497');
  warmGlow.addColorStop(0.18, '#FEDA75');
  warmGlow.addColorStop(0.45, 'rgba(253, 89, 73, 0.75)');
  warmGlow.addColorStop(0.75, 'rgba(214, 36, 159, 0)');
  warmGlow.addColorStop(1, 'rgba(40, 90, 235, 0)');
  ctx.fillStyle = warmGlow;
  ctx.fillRect(0, 0, size, size);

  ctx.restore();

  // Instagram-style inner rounded square outline
  if (size >= 16) {
    const pad = size * 0.14;
    const inner = size - pad * 2;
    drawRoundedRect(pad, pad, inner, inner, size * 0.19);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.3, size * 0.072);
    ctx.stroke();

    // Classic top-right camera notification dot
    ctx.beginPath();
    ctx.arc(size * 0.72, size * 0.28, Math.max(1, size * 0.044), 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  }

  // White bell centered inside the Instagram frame
  const cx = size * 0.5;
  const cy = size * 0.52;
  const bw = size * 0.19;
  const bh = size * 0.18;
  ctx.fillStyle = '#FFFFFF';

  // Bell dome
  ctx.beginPath();
  ctx.arc(cx, cy - bh * 0.22, bw * 0.72, Math.PI, 0, false);
  ctx.lineTo(cx + bw * 0.98, cy + bh * 0.62);
  ctx.quadraticCurveTo(cx + bw * 1.08, cy + bh * 0.86, cx + bw * 0.8, cy + bh * 0.86);
  ctx.lineTo(cx - bw * 0.8, cy + bh * 0.86);
  ctx.quadraticCurveTo(cx - bw * 1.08, cy + bh * 0.86, cx - bw * 0.98, cy + bh * 0.62);
  ctx.closePath();
  ctx.fill();

  // Bell top nub
  ctx.beginPath();
  ctx.arc(cx, cy - bh * 0.98, Math.max(0.9, size * 0.036), 0, Math.PI * 2);
  ctx.fill();

  // Bell clapper
  ctx.beginPath();
  ctx.arc(cx, cy + bh * 1.12, Math.max(1.0, size * 0.05), 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

export async function generateIconPngBlob(size: number): Promise<Blob> {
  const canvas = renderIconToCanvas(size);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error(`Failed to generate ${size}px icon`));
    }, 'image/png');
  });
}

export function generateIconDataUrl(size: number): string {
  return renderIconToCanvas(size).toDataURL('image/png');
}
