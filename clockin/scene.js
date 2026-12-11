// Pixel block for Dkorn Clock-In.
// Dkorn is an antlered ape-moose: palmate antlers through a yellow hard hat,
// moose snout, shaggy fur, hi-vis vest, chain, cable, pretzel.

export function skyName(date) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

const SKY = {
  dawn: { top: '#ff8b6a', mid: '#ffc18a', horizon: '#ffe0b8', ground: '#6d5a48' },
  day: { top: '#3aa0ea', mid: '#8fd0f5', horizon: '#dff4ff', ground: '#5e7348' },
  dusk: { top: '#2a2458', mid: '#c45a78', horizon: '#ff8a3c', ground: '#3a2c28' },
  night: { top: '#070b18', mid: '#141c38', horizon: '#24345c', ground: '#14161c' }
};

const STARS = [
  [8, 6], [22, 16], [36, 8], [52, 18], [70, 5], [88, 14],
  [104, 7], [146, 10], [162, 4], [174, 16], [18, 28], [130, 6]
];

const PAL = {
  a: '#f0d7a0',
  A: '#c4964e',
  H: '#ffd60a',
  h: '#e2b000',
  B: '#8d5a30',
  b: '#6b3f1c',
  W: '#fff8ea',
  P: '#1a100c',
  '-': '#1a100c',
  N: '#2c1810',
  V: '#dff04a',
  S: '#f4f7fb',
  C: '#9aa3ad',
  R: '#c47a2c',
  Y: '#ffd60a',
  L: '#1a1a1a'
};

// 24 columns. Antlers are the wide pads across the top of the hat.
const STAND = [
  '..aaaa........aaaa....',
  '.aaaaaa......aaaaaa...',
  'aaaHHHHHHHHHHHHaaa....',
  '..HHHHHHHHHHHHHH......',
  '..HHHhHHHHHHhHH.......',
  '...BBBBBBBBBBB........',
  '...BBWPPbWPPbB........',
  '...BBBBBBBBBB.........',
  '....BBNNNNBB..........',
  '....BBBBBBBB..........',
  '..VVVVVVVVVVVVV.......',
  '.VVSSVVVVVVVSSVV......',
  '.VVVVVCCCCCVVVVV......',
  'BBVVVVVVVVVVVVVBB.....',
  'BBRRYY.......LLBB.....',
  '.BB............BB.....',
  '.bb............bb.....'
];

const NAP = [
  '..aaaa........aaaa....',
  '.aaaaaa......aaaaaa...',
  'aaaHHHHHHHHHHHHaaa....',
  '..HHHHHHHHHHHHHH......',
  '..HHHhHHHHHHhHH.......',
  '...BBBBBBBBBBB........',
  '...BB---b---bB........',
  '...BBBBBBBBBB.........',
  '....BBNNNNBB..........',
  '....BBBBBBBB..........',
  '..VVVVVVVVVVVVV.......',
  '.VVSSVVVVVVVSSVV......',
  '.VVVVVCCCCCVVVVV......',
  'BBVVVVVVVVVVVVVBB.....',
  'BBRRYY........BB......',
  '.BB............BB.....',
  '.bb............bb.....'
];

function pix(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, w, h);
}

function blit(ctx, rows, x, y, scale) {
  const s = scale || 1;
  const cells = [];
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = PAL[row[i]];
      if (color) cells.push([i, j, color]);
    }
  });
  ctx.fillStyle = '#140e0a';
  cells.forEach(([i, j]) => {
    ctx.fillRect(x + (i - 1) * s, y + j * s, s, s);
    ctx.fillRect(x + (i + 1) * s, y + j * s, s, s);
    ctx.fillRect(x + i * s, y + (j - 1) * s, s, s);
    ctx.fillRect(x + i * s, y + (j + 1) * s, s, s);
  });
  cells.forEach(([i, j, color]) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + i * s, y + j * s, s, s);
  });
}

function legs(ctx, x, y, s) {
  pix(ctx, x + 4 * s, y, 3 * s, 6 * s, '#6b3f1c');
  pix(ctx, x + 10 * s, y, 3 * s, 6 * s, '#6b3f1c');
  pix(ctx, x + 3 * s, y + 6 * s, 5 * s, 2 * s, '#241810');
  pix(ctx, x + 9 * s, y + 6 * s, 5 * s, 2 * s, '#241810');
}

function cable(ctx, x, y, tick, hot) {
  for (let i = 0; i < 22; i++) pix(ctx, x, y - i, 2, 2, '#1a1a1a');
  const flick = tick % 6;
  if (!(hot || flick < 4)) return;
  pix(ctx, x - 2 + (flick % 3), y - 22, 4, 3, flick % 2 ? '#fff' : '#bfe9ff');
  pix(ctx, x + 4, y - 16, 2, 2, '#7ad7ff');
  pix(ctx, x - 4, y - 12, 2, 2, '#7ad7ff');
  if (hot) pix(ctx, x + 2, y - 26, 3, 2, '#fff');
}

function windowOn(i, total, model) {
  const n = Math.max(1, total);
  if (model.mode === 'off') return model.darken < (i + 0.35) / n;
  return model.glow >= (i + 1) / (n + 1);
}

function drawHouses(ctx, model) {
  const bricks = ['#c45548', '#a63d38', '#d08a62'];
  const doors = ['#4a2c22', '#2e3438', '#5a3828'];
  const wins = [];
  for (let n = 0; n < 3; n++) {
    const x = 4 + n * 58;
    const y = 40;
    pix(ctx, x, y, 54, 4, '#2a2420');
    pix(ctx, x + 2, y + 4, 50, 48, bricks[n]);
    pix(ctx, x + 20, y + 34, 10, 18, doors[n]);
    pix(ctx, x + 24, y + 42, 2, 2, '#ffd60a');
    pix(ctx, x + 14, y + 52, 22, 3, '#c8bfb0');
    wins.push([x + 5, y + 10], [x + 32, y + 10]);
  }
  wins.forEach(([x, y], i) => {
    const on = windowOn(i, wins.length, model);
    const night = model.sky === 'night' || model.sky === 'dusk';
    pix(ctx, x, y, 12, 14, on ? '#ffe56a' : (night ? '#152038' : '#b9dff5'));
    if (on) pix(ctx, x - 1, y - 1, 14, 2, '#fff1a8');
    pix(ctx, x + 5, y, 2, 14, on ? '#c9a24a' : '#6d7c8c');
    pix(ctx, x, y + 6, 12, 2, on ? '#c9a24a' : '#6d7c8c');
  });
}

function drawStore(ctx) {
  pix(ctx, 96, 44, 80, 52, '#f7f1e4');
  pix(ctx, 96, 44, 80, 3, '#1a1a1a');
  for (let i = 0; i < 80; i += 4) {
    pix(ctx, 96 + i, 47, 2, 6, '#e23b3b');
    pix(ctx, 98 + i, 47, 2, 6, '#f7f1e4');
  }
  pix(ctx, 104, 56, 52, 8, '#16306e');
  ctx.fillStyle = '#fff';
  ctx.font = '7px monospace';
  ctx.fillText('LATE MART', 108, 63);
  pix(ctx, 106, 68, 22, 14, '#ffe56a');
  pix(ctx, 116, 68, 1, 14, '#c9a24a');
  pix(ctx, 106, 74, 22, 1, '#c9a24a');
  pix(ctx, 150, 66, 14, 30, '#6a3a22');
  pix(ctx, 156, 78, 1, 1, '#ffd60a');
}

function drawTruck(ctx, x, y) {
  pix(ctx, x, y + 8, 62, 16, '#f08a12');
  pix(ctx, x + 40, y, 22, 16, '#f08a12');
  pix(ctx, x + 44, y + 2, 14, 8, '#9fd7f2');
  pix(ctx, x + 4, y + 10, 28, 8, '#d8740c');
  pix(ctx, x + 8, y + 20, 8, 6, '#1a1a1a');
  pix(ctx, x + 46, y + 20, 8, 6, '#1a1a1a');
  pix(ctx, x + 10, y + 22, 4, 2, '#555');
  pix(ctx, x + 48, y + 22, 4, 2, '#555');
}

function drawBoom(ctx, x0, y0, x1, y1) {
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    pix(ctx, x, y, 3, 2, '#d0d4da');
  }
}

function drawBucket(ctx, x, y) {
  pix(ctx, x, y, 46, 4, '#c89a10');
  pix(ctx, x + 2, y + 4, 42, 14, '#ffd60a');
  pix(ctx, x + 2, y + 16, 42, 3, '#e2b000');
}

function drawPole(ctx, x) {
  pix(ctx, x, 18, 4, 82, '#5c3d24');
  pix(ctx, x - 12, 26, 28, 3, '#3d2a18');
  pix(ctx, x + 16, 24, 10, 3, '#cfd4dc');
}

function sag(ctx, x0, y0, x1, y1, dip) {
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * dip;
    pix(ctx, x, y, 1, 1, '#1a1a1a');
  }
}

function lamp(ctx, x, y, on) {
  pix(ctx, x, y, 14, 6, '#d8dde6');
  if (!on) {
    pix(ctx, x + 2, y + 2, 10, 2, '#6a7380');
    return;
  }
  pix(ctx, x + 2, y + 1, 10, 3, '#ffe56a');
  ctx.globalAlpha = 0.35;
  pix(ctx, x - 10, y + 6, 34, 40, '#ffe56a');
  ctx.globalAlpha = 0.18;
  pix(ctx, x - 8, y + 70, 40, 14, '#ffe56a');
  ctx.globalAlpha = 1;
}

function skyBits(ctx, model, w) {
  const sky = model.sky;
  if (sky === 'night') {
    STARS.forEach(([x, y], i) => {
      const on = model.reduced || (model.tick + i) % 10 < 8;
      if (on) pix(ctx, x, y, 1, 1, '#fff');
    });
    pix(ctx, w - 28, 10, 8, 8, '#f4f0d8');
    pix(ctx, w - 26, 12, 4, 4, '#fff');
  } else if (sky === 'day') {
    pix(ctx, w - 26, 8, 10, 10, '#ffe56a');
  } else if (sky === 'dawn') {
    pix(ctx, 18, 28, 12, 12, '#fff1c2');
    pix(ctx, 40, 18, 16, 5, '#fff');
    pix(ctx, 44, 16, 8, 3, '#fff');
  } else {
    pix(ctx, w - 36, 30, 12, 12, '#ffb15a');
    pix(ctx, 24, 16, 18, 5, '#ffd0b0');
  }
}

function paint(ctx, w, h, model) {
  const sky = SKY[model.sky] || SKY.night;
  pix(ctx, 0, 0, w, 40, sky.top);
  pix(ctx, 0, 40, w, 22, sky.mid);
  pix(ctx, 0, 62, w, 16, sky.horizon);
  skyBits(ctx, model, w);

  if (model.mode === 'wawa') drawStore(ctx);
  else drawHouses(ctx, model);

  pix(ctx, 0, 96, w, 10, '#c8bfb0');
  pix(ctx, 0, 106, w, h - 106, '#2e3238');
  for (let x = 4; x < w; x += 14) pix(ctx, x, 112, 6, 1, '#f0c014');

  const up = model.mode === 'on' || model.mode === 'nap' || model.mode === 'off';
  if (model.mode === 'wawa') {
    drawTruck(ctx, 6, 86);
    blit(ctx, STAND.slice(0, 10), 36, 62, 2);
    pix(ctx, 14, 92, 28, 12, '#f0ddb0');
    pix(ctx, 14, 92, 28, 1, '#1a1208');
    ctx.fillStyle = '#1a1208';
    ctx.font = 'bold 6px monospace';
    ctx.fillText('GONE', 17, 98);
    ctx.fillText('WAWA', 17, 104);
  } else if (up) {
    drawTruck(ctx, 2, 92);
    drawBoom(ctx, 48, 104, 88, 64);
    drawBucket(ctx, 64, 62);
    blit(ctx, model.mode === 'nap' ? NAP : STAND, 60, 22, 2);
    if (model.mode !== 'nap') cable(ctx, 98, 50, model.tick, model.spark > 0.2 || model.mode === 'on');
  } else {
    drawTruck(ctx, 2, 86);
    blit(ctx, STAND, 58, 44, 2);
    legs(ctx, 58, 78, 2);
  }

  if (model.mode !== 'wawa') {
    drawPole(ctx, 132);
    sag(ctx, 0, 34, 134, 26, 8);
    sag(ctx, 136, 28, 180, 36, 6);
    pix(ctx, 112, 14, 22, 9, '#f4efe4');
    pix(ctx, 112, 14, 22, 1, '#1a1a1a');
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 7px monospace';
    ctx.fillText('RT 13', 114, 22);
    const lampOn = (model.sky === 'night' || model.sky === 'dusk') && model.darken < 0.8;
    lamp(ctx, 148, 22, lampOn);
  }

  if (model.darken > 0) {
    ctx.globalAlpha = Math.min(0.78, model.darken * 0.78);
    pix(ctx, 0, 0, w, h, '#05060c');
    ctx.globalAlpha = 1;
  }
}

function step(model) {
  model.tick += 1;
  if (model.celebrate > 0) {
    model.celebrate = Math.max(0, model.celebrate - 0.02);
    model.glow = 1 - model.celebrate * 0.65;
    model.spark = 0.5 + model.celebrate;
  }
  let just = false;
  if (model.mode === 'off' && model.darken < 1) {
    model.darken = model.reduced ? 1 : Math.min(1, model.darken + 0.018);
    if (model.darken >= 1 && !model.told) {
      model.told = true;
      just = true;
    }
  }
  return just;
}

export function mountScene(canvas, initial) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const w = 180;
  const h = 124;
  canvas.width = w;
  canvas.height = h;
  ctx.imageSmoothingEnabled = false;
  const model = {
    mode: 'fresh',
    sky: 'night',
    tick: 0,
    spark: 0,
    darken: 0,
    glow: 1,
    celebrate: 0,
    reduced: false,
    told: false,
    onDark: null
  };
  Object.assign(model, initial || {});
  if (model.mode === 'fresh' || model.mode === 'open') model.glow = model.celebrate ? 0.35 : 0.45;
  else if (model.mode === 'nap') model.glow = 0.34;
  else model.glow = model.celebrate ? 0.35 : 1;
  if (model.mode === 'on') model.spark = Math.max(model.spark, 0.4);

  let raf = 0;
  let alive = true;
  function loop() {
    if (!alive) return;
    const just = step(model);
    paint(ctx, w, h, model);
    if (just && model.onDark) model.onDark();
    if (model.reduced) return;
    raf = requestAnimationFrame(loop);
  }
  loop();
  return {
    stop() {
      alive = false;
      cancelAnimationFrame(raf);
    }
  };
}
