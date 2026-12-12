// Draws the shareable time card. Wide card is 1200x675. Square is 1080x1080.

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = src;
  });
}

function wrap(ctx, text, max) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const word of words) {
    const next = cur ? cur + ' ' + word : word;
    if (ctx.measureText(next).width > max && cur) {
      lines.push(cur);
      cur = word;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 5);
}

function rounded(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function paintBase(ctx, w, h) {
  ctx.fillStyle = '#ffd84a';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(20, 17, 14, 0.18)';
  for (let y = 8; y < h; y += 14) {
    for (let x = (y / 14) % 2 ? 8 : 16; x < w; x += 22) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
  ctx.fillStyle = '#14110e';
  ctx.fillRect(0, 0, w, 18);
  ctx.fillRect(0, h - 18, w, 18);
  ctx.fillRect(0, 0, 18, h);
  ctx.fillRect(w - 18, 0, 18, h);
  ctx.fillStyle = '#ff2e63';
  ctx.fillRect(18, 18, w - 36, Math.round(h * 0.16));
}

export async function paintCard(canvas, opts) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const square = h === w;
  paintBase(ctx, w, h);
  if (opts.template) {
    try {
      const bg = await loadImage(opts.template);
      ctx.drawImage(bg, 0, 0, w, h);
    } catch (e) { /* the flat card already stands */ }
  }
  if (document.fonts && document.fonts.load) {
    try { await document.fonts.load((square ? 64 : 54) + 'px Bangers'); } catch (e) { /* Impact still reads */ }
  }
  const font = 'Bangers, Impact, sans-serif';
  const head = Math.round(h * 0.16);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = Math.round(head * 0.46) + 'px ' + font;
  ctx.fillText('CLOCK IN. LIGHTS ON.', 44, 18 + head / 2);

  const daySize = square ? 120 : 92;
  ctx.fillStyle = '#14110e';
  ctx.font = daySize + 'px ' + font;
  ctx.fillText('DAY ' + Math.max(0, opts.days | 0), 48, 18 + head + daySize * 0.85);

  ctx.font = Math.round(daySize * 0.42) + 'px ' + font;
  ctx.fillStyle = '#ff2e63';
  ctx.fillText('STREAK ' + Math.max(0, opts.streak | 0), 48, 18 + head + daySize * 1.45);

  const bubbleTop = 18 + head + daySize * 1.75;
  const bubbleW = w - 96;
  ctx.font = (square ? 40 : 34) + 'px ' + font;
  const lines = wrap(ctx, opts.line || 'Route 13. One punch a day.', bubbleW - 48);
  const lineH = square ? 48 : 42;
  const bubbleH = 28 + lines.length * lineH;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#14110e';
  ctx.lineWidth = 6;
  rounded(ctx, 48, bubbleTop, bubbleW, bubbleH, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#14110e';
  ctx.textBaseline = 'top';
  lines.forEach((line, i) => ctx.fillText(line, 72, bubbleTop + 16 + i * lineH));

  const stickers = Array.isArray(opts.stickers) ? opts.stickers : [];
  const size = square ? 150 : 120;
  const y = h - size - 48;
  for (let i = 0; i < stickers.length; i++) {
    try {
      const img = await loadImage(stickers[i]);
      ctx.drawImage(img, 48 + i * (size + 16), y, size, size);
    } catch (e) { /* skip a sticker that did not load */ }
  }

  ctx.fillStyle = '#14110e';
  ctx.font = (square ? 28 : 24) + 'px ' + font;
  ctx.textBaseline = 'bottom';
  ctx.fillText('x-comix', 48, h - 28);
  ctx.font = '700 18px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('petecastic.github.io/xcomix-memory/clockin/', w - 48, h - 30);
}

export function canvasBlob(canvas) {
  return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/png'));
}
