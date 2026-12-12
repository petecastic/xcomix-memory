// Flat comic block for Dkorn Clock-In.
// Dkorn matches the arcade portrait: moose snout, palmate antlers through a
// yellow hard hat, shaggy brown body, hi-vis vest, collar and chain,
// sparking cable, pretzel. He is drawn big and stands in the bucket.

export function skyName(date) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

const SKY = {
  dawn: ['#ff8b6a', '#ffc18a', '#ffe0b8'],
  day: ['#3aa0ea', '#8fd0f5', '#dff4ff'],
  dusk: ['#2a2458', '#c45a78', '#ff8a3c'],
  night: ['#070b18', '#141c38', '#24345c']
};

const INK = '#14110e';

function windowOn(i, total, model) {
  const n = Math.max(1, total);
  if (model.mode === 'off') return model.darken < (i + 0.35) / n;
  return model.glow >= (i + 1) / (n + 1);
}

function upMode(mode) {
  return mode === 'on' || mode === 'nap' || mode === 'off';
}

function markup() {
  return `
  <defs>
    <linearGradient id="skygrad" x1="0" y1="0" x2="0" y2="1">
      <stop id="sky-top" offset="0" stop-color="#070b18"/>
      <stop id="sky-mid" offset="0.55" stop-color="#141c38"/>
      <stop id="sky-hor" offset="1" stop-color="#24345c"/>
    </linearGradient>
    <pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse">
      <circle cx="1.2" cy="1.2" r="0.9" fill="${INK}" opacity="0.22"/>
    </pattern>
  </defs>
  <rect width="360" height="168" fill="url(#skygrad)"/>
  <rect width="360" height="168" fill="url(#dots)" opacity="0.45"/>
  <g id="stars">
    <circle class="star" cx="18" cy="16" r="1.4" fill="#fff"/>
    <circle class="star" cx="46" cy="28" r="1.1" fill="#fff"/>
    <circle class="star" cx="78" cy="14" r="1.6" fill="#fff"/>
    <circle class="star" cx="210" cy="18" r="1.2" fill="#fff"/>
    <circle class="star" cx="248" cy="10" r="1.5" fill="#fff"/>
    <circle class="star" cx="300" cy="22" r="1.1" fill="#fff"/>
    <circle class="star" cx="338" cy="12" r="1.4" fill="#fff"/>
  </g>
  <g id="sun">
    <circle cx="318" cy="36" r="16" fill="#ffe56a" stroke="${INK}" stroke-width="3"/>
  </g>
  <g id="moon">
    <circle cx="318" cy="28" r="12" fill="#f4f0d8" stroke="${INK}" stroke-width="3"/>
    <circle cx="323" cy="24" r="9" fill="#141c38"/>
  </g>
  <g id="houses" stroke="${INK}" stroke-width="3" stroke-linejoin="round">
    <g>
      <rect x="6" y="96" width="92" height="78" rx="2" fill="#c45548"/>
      <rect x="6" y="92" width="92" height="8" fill="#2a2420"/>
      <rect class="win" x="16" y="108" width="18" height="22" rx="1"/>
      <rect class="win" x="48" y="108" width="18" height="22" rx="1"/>
      <rect x="36" y="142" width="16" height="32" fill="#4a2c22"/>
      <rect x="28" y="170" width="32" height="6" fill="#c8bfb0"/>
    </g>
    <g>
      <rect x="104" y="88" width="96" height="86" rx="2" fill="#a63d38"/>
      <rect x="104" y="84" width="96" height="8" fill="#2a2420"/>
      <rect class="win" x="116" y="102" width="18" height="22" rx="1"/>
      <rect class="win" x="156" y="102" width="18" height="22" rx="1"/>
      <rect x="138" y="140" width="16" height="34" fill="#2e3438"/>
      <rect x="128" y="170" width="36" height="6" fill="#c8bfb0"/>
    </g>
  </g>
  <g id="store" stroke="${INK}" stroke-width="3" stroke-linejoin="round">
    <rect x="188" y="78" width="164" height="108" fill="#f7f1e4"/>
    <rect x="188" y="78" width="164" height="8" fill="#1a1a1a"/>
    <g>
      <rect x="188" y="86" width="164" height="12" fill="#f7f1e4"/>
      <path d="M188 86 h164" stroke="#e23b3b" stroke-width="12" stroke-dasharray="10 8"/>
    </g>
    <rect x="210" y="104" width="92" height="16" rx="2" fill="#16306e"/>
    <text x="256" y="116" text-anchor="middle" fill="#fff" stroke="none" font-family="Bangers, Impact, sans-serif" font-size="14">LATE MART</text>
    <rect class="mart-win" x="214" y="128" width="36" height="28" fill="#ffe56a"/>
    <rect x="302" y="126" width="28" height="60" fill="#6a3a22"/>
  </g>
  <rect y="174" width="360" height="22" fill="#d9d0c2"/>
  <rect y="196" width="360" height="44" fill="#2e3238"/>
  <g stroke="#f0c014" stroke-width="4" stroke-linecap="round">
    <line x1="16" y1="214" x2="40" y2="214"/>
    <line x1="70" y1="214" x2="94" y2="214"/>
    <line x1="124" y1="214" x2="148" y2="214"/>
    <line x1="178" y1="214" x2="202" y2="214"/>
    <line x1="232" y1="214" x2="256" y2="214"/>
    <line x1="286" y1="214" x2="310" y2="214"/>
  </g>
  <g id="truck" stroke="${INK}" stroke-width="3" stroke-linejoin="round">
    <rect x="8" y="168" width="78" height="36" rx="4" fill="#f08a12"/>
    <rect x="62" y="150" width="40" height="32" rx="3" fill="#f08a12"/>
    <rect x="68" y="156" width="26" height="16" rx="2" fill="#bfe4f7"/>
    <circle cx="28" cy="206" r="9" fill="#1a1a1a"/>
    <circle cx="78" cy="206" r="9" fill="#1a1a1a"/>
    <circle cx="28" cy="206" r="3" fill="#888"/>
    <circle cx="78" cy="206" r="3" fill="#888"/>
  </g>
  <g id="wawa-sign">
    <g transform="translate(16,158) rotate(-8)">
      <rect width="86" height="26" rx="2" fill="#f0ddb0" stroke="${INK}" stroke-width="3"/>
      <text x="43" y="18" text-anchor="middle" fill="${INK}" stroke="none" font-family="Bangers, Impact, sans-serif" font-size="13">GONE TO WAWA</text>
    </g>
  </g>
  <g id="pole" stroke="${INK}" stroke-width="3" stroke-linejoin="round">
    <rect x="300" y="40" width="8" height="146" fill="#5c3d24"/>
    <rect x="278" y="52" width="48" height="6" fill="#3d2a18"/>
    <path d="M0 46 Q150 72 300 48" fill="none" stroke="#1a1a1a" stroke-width="3"/>
    <path d="M308 50 Q332 64 358 54" fill="none" stroke="#1a1a1a" stroke-width="3"/>
    <rect x="248" y="20" width="44" height="16" rx="2" fill="#f4efe4"/>
    <text x="270" y="32" text-anchor="middle" fill="${INK}" stroke="none" font-family="Bangers, Impact, sans-serif" font-size="13">RT 13</text>
    <g id="lamp">
      <rect x="312" y="44" width="22" height="8" rx="2" fill="#d8dde6"/>
      <rect id="lamp-bulb" x="316" y="46" width="14" height="4" fill="#6a7380"/>
      <ellipse id="lamp-glow" cx="324" cy="64" rx="14" ry="16" fill="#ffe56a" opacity="0"/>
    </g>
  </g>
  <g id="boom">
    <line x1="96" y1="186" x2="168" y2="168" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>
    <line x1="96" y1="186" x2="168" y2="168" stroke="#d5dae2" stroke-width="7" stroke-linecap="round"/>
  </g>
  <g id="bucket-back" stroke="${INK}" stroke-width="4">
    <rect x="150" y="156" width="150" height="72" rx="10" fill="#f0c014"/>
  </g>
  <g id="dkorn" stroke="${INK}" stroke-linejoin="round" stroke-linecap="round">
    <g id="legs" stroke-width="3">
      <rect x="62" y="158" width="18" height="30" rx="6" fill="#6b3f1c"/>
      <rect x="96" y="158" width="18" height="30" rx="6" fill="#6b3f1c"/>
      <rect x="56" y="182" width="28" height="12" rx="4" fill="#241810"/>
      <rect x="92" y="182" width="28" height="12" rx="4" fill="#241810"/>
    </g>
    <g id="torso" stroke-width="3">
      <circle cx="46" cy="132" r="16" fill="#8d5a30"/>
      <circle cx="128" cy="134" r="15" fill="#8d5a30"/>
      <ellipse cx="88" cy="146" rx="48" ry="38" fill="#8d5a30"/>
      <path d="M52 118 h72 l12 52 h-96 z" fill="#dff04a"/>
      <rect x="56" y="138" width="68" height="9" fill="#f4f7fb"/>
      <rect x="64" y="112" width="48" height="10" rx="4" fill="#2c2c2c"/>
      <g fill="none" stroke="#5c656e" stroke-width="3.5">
        <circle cx="72" cy="126" r="6"/>
        <circle cx="86" cy="134" r="6"/>
        <circle cx="100" cy="126" r="6"/>
        <circle cx="112" cy="136" r="6"/>
      </g>
    </g>
    <g id="pretzel" stroke-width="3">
      <path d="M28 132c-16 2-22 18-10 26 6 4 10-2 8-8-2-4-4-2-4 1 0-8 12-12 18-2 8 12-2 24-14 20-8-2-12-10-6-14 8-6 18 0 16 10 6 4 14-8 8-18-8-14-16-15-16-15z" fill="#c47a2c"/>
      <path d="M22 146c6 2 10 2 14-2" fill="none" stroke="#ffd60a" stroke-width="3"/>
    </g>
    <g id="head" stroke-width="3">
      <ellipse cx="52" cy="96" rx="10" ry="14" fill="#8d5a30"/>
      <ellipse cx="124" cy="96" rx="10" ry="14" fill="#8d5a30"/>
      <ellipse cx="88" cy="100" rx="40" ry="34" fill="#8d5a30"/>
      <ellipse cx="108" cy="118" rx="28" ry="18" fill="#6b3f1c"/>
      <ellipse cx="124" cy="122" rx="14" ry="10" fill="#2a160c"/>
      <ellipse cx="118" cy="120" rx="2" ry="3" fill="#140e0a" stroke="none"/>
      <ellipse cx="130" cy="122" rx="2" ry="3" fill="#140e0a" stroke="none"/>
      <path d="M100 128 q14 10 26 0" fill="none" stroke-width="2.5"/>
      <g class="eyes-open">
        <ellipse cx="70" cy="92" rx="9" ry="10" fill="#fff8ea"/>
        <ellipse cx="104" cy="90" rx="9" ry="10" fill="#fff8ea"/>
        <circle cx="73" cy="93" r="4" fill="#1a100c" stroke="none"/>
        <circle cx="107" cy="91" r="4" fill="#1a100c" stroke="none"/>
      </g>
      <g class="eyes-shut" fill="none" stroke-width="3">
        <path d="M62 94 q8 8 16 0"/>
        <path d="M96 92 q8 8 16 0"/>
      </g>
      <ellipse cx="88" cy="62" rx="46" ry="24" fill="#ffd60a"/>
      <rect x="40" y="72" width="96" height="12" rx="4" fill="#e6b000"/>
      <ellipse cx="74" cy="54" rx="16" ry="7" fill="#fff3a8" stroke="none"/>
      <g fill="#e8c98a">
        <ellipse cx="18" cy="30" rx="30" ry="18"/>
        <ellipse cx="42" cy="14" rx="20" ry="15"/>
        <ellipse cx="66" cy="26" rx="16" ry="14"/>
        <rect x="56" y="34" width="18" height="36" rx="8"/>
        <ellipse cx="158" cy="28" rx="30" ry="18"/>
        <ellipse cx="134" cy="12" rx="20" ry="15"/>
        <ellipse cx="110" cy="24" rx="16" ry="14"/>
        <rect x="102" y="32" width="18" height="38" rx="8"/>
      </g>
    </g>
    <g id="cable" stroke-width="4" fill="none">
      <path d="M132 118 C156 96, 158 70, 150 42" stroke="#1a1a1a"/>
    </g>
    <g id="sparks">
      <circle class="spark" cx="146" cy="34" r="5" fill="#fff" stroke="#7ad7ff" stroke-width="2"/>
      <circle class="spark" cx="158" cy="46" r="3.5" fill="#bfe9ff" stroke="none"/>
      <circle class="spark" cx="136" cy="48" r="3" fill="#7ad7ff" stroke="none"/>
    </g>
  </g>
  <g id="bucket-front" stroke="${INK}" stroke-width="4">
    <path d="M146 178 h158 a16 16 0 0 1 16 16 v28 h-190 v-28 a16 16 0 0 1 16-16z" fill="#ffd60a"/>
    <path d="M146 178 h158" fill="none" stroke="#c89a10" stroke-width="6"/>
  </g>
  <rect id="veil" width="360" height="240" fill="#05060c" opacity="0"/>
  `;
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

function apply(svg, model) {
  const colors = SKY[model.sky] || SKY.night;
  svg.querySelector('#sky-top').setAttribute('stop-color', colors[0]);
  svg.querySelector('#sky-mid').setAttribute('stop-color', colors[1]);
  svg.querySelector('#sky-hor').setAttribute('stop-color', colors[2]);

  const night = model.sky === 'night';
  const dusk = model.sky === 'dusk';
  svg.querySelector('#stars').style.display = night ? '' : 'none';
  svg.querySelector('#moon').style.display = night ? '' : 'none';
  svg.querySelector('#sun').style.display = night ? 'none' : '';
  const sun = svg.querySelector('#sun circle');
  if (sun) {
    sun.setAttribute('fill', model.sky === 'dusk' ? '#ffb15a' : '#ffe56a');
    sun.setAttribute('cy', model.sky === 'day' ? '32' : '52');
  }

  const wawa = model.mode === 'wawa';
  const up = upMode(model.mode);
  svg.querySelector('#houses').style.display = wawa ? 'none' : '';
  svg.querySelector('#store').style.display = wawa ? '' : 'none';
  svg.querySelector('#bucket-back').style.display = up ? '' : 'none';
  svg.querySelector('#bucket-front').style.display = up ? '' : 'none';
  svg.querySelector('#boom').style.display = up ? '' : 'none';
  svg.querySelector('#wawa-sign').style.display = wawa ? '' : 'none';
  svg.querySelector('#pole').style.display = wawa ? 'none' : '';
  svg.querySelector('#dkorn').setAttribute('transform', up ? 'translate(128,16)' : (wawa ? 'translate(96,18)' : 'translate(150,18)'));
  svg.querySelector('.eyes-open').style.display = model.mode === 'nap' ? 'none' : '';
  svg.querySelector('.eyes-shut').style.display = model.mode === 'nap' ? '' : 'none';

  const wins = svg.querySelectorAll('.win');
  const glass = night || dusk ? '#152038' : '#b9dff5';
  wins.forEach((node, i) => {
    const on = windowOn(i, wins.length, model) && model.darken < 0.92;
    node.setAttribute('fill', on ? '#ffe56a' : glass);
  });

  const lampOn = (night || dusk) && model.darken < 0.8 && !wawa;
  svg.querySelector('#lamp-bulb').setAttribute('fill', lampOn ? '#ffe56a' : '#6a7380');
  svg.querySelector('#lamp-glow').setAttribute('opacity', lampOn ? '0.35' : '0');

  const working = model.mode === 'on' || model.mode === 'off';
  svg.querySelector('#sparks').style.display = (model.mode === 'on' || model.spark > 0.45) ? '' : 'none';
  svg.querySelector('#cable').style.display = working ? '' : 'none';

  svg.querySelector('#veil').setAttribute('opacity', String(Math.min(0.78, model.darken * 0.78)));
  ['#dkorn', '#bucket-back', '#bucket-front', '#boom', '#truck', '#wawa-sign', '#store'].forEach(function (sel) {
    const node = svg.querySelector(sel);
    if (node) node.style.display = 'none';
  });
}

export function mountScene(svg, initial) {
  svg.setAttribute('viewBox', '0 0 360 240');
  svg.innerHTML = markup();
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
    apply(svg, model);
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
