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

function drawContain(ctx, img, box, inset) {
  const bw = Math.max(1, box.w - inset * 2);
  const bh = Math.max(1, box.h - inset * 2);
  const scale = Math.min(bw / img.width, bh / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, box.x + (box.w - dw) / 2, box.y + (box.h - dh) / 2, dw, dh);
}

function drawNumber(ctx, box, value, font) {
  const text = String(Math.max(0, value | 0));
  const pad = 12;
  let size = Math.floor(box.h * 0.62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#14110e';
  while (size > 28) {
    ctx.font = size + 'px ' + font;
    if (ctx.measureText(text).width <= box.w - pad * 2) break;
    size -= 4;
  }
  ctx.fillText(text, box.x + box.w / 2, box.y + box.h / 2 + size * 0.04);
}

function drawLine(ctx, box, text, font) {
  const pad = 18;
  const maxW = box.w - pad * 2;
  let size = Math.min(40, Math.floor(box.h / 3.2));
  ctx.font = size + 'px ' + font;
  let lines = wrap(ctx, text || '', maxW);
  while (lines.length * (size + 6) > box.h - 16 && size > 16) {
    size -= 2;
    ctx.font = size + 'px ' + font;
    lines = wrap(ctx, text || '', maxW);
  }
  const lineH = size + 4;
  let y = box.y + (box.h - lines.length * lineH) / 2;
  ctx.fillStyle = '#14110e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const cx = box.x + box.w / 2;
  for (const line of lines) {
    ctx.fillText(line, cx, y);
    y += lineH;
  }
}

export async function paintCard(canvas, opts) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const key = (w === 1080 && h === 1080) ? '1080x1080' : '1200x675';
  const zones = opts.zones && opts.zones[key];
  if (opts.template) {
    try {
      const bg = await loadImage(opts.template);
      ctx.drawImage(bg, 0, 0, w, h);
    } catch (e) {
      paintBase(ctx, w, h);
    }
  } else {
    paintBase(ctx, w, h);
  }
  const font = 'Bangers, Impact, sans-serif';
  if (document.fonts && document.fonts.load) {
    try { await document.fonts.load('72px Bangers'); } catch (e) { /* Impact still reads */ }
  }
  if (!zones) return;
  // The card prints "Days on the clock" under this box.
  drawNumber(ctx, zones.streak_number, opts.days, font);
  drawLine(ctx, zones.day_line, opts.line || 'Route 13. One punch a day.', font);
  const stickers = Array.isArray(opts.stickers) ? opts.stickers : [];
  const slots = Array.isArray(zones.stickers) ? zones.stickers : [];
  for (let i = 0; i < slots.length && i < stickers.length; i++) {
    try {
      const img = await loadImage(stickers[i]);
      drawContain(ctx, img, slots[i], Math.round(slots[i].w * 0.16));
    } catch (e) { /* an unearned slot stays empty */ }
  }
}

export function canvasBlob(canvas) {
  return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/png'));
}
