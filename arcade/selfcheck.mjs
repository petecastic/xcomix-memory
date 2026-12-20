import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', msg);
  } else {
    console.log('ok', msg);
  }
}

const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const tiles = [...index.matchAll(/class="tile"/g)];
assert(tiles.length === 32, 'hub lists 32 games');
assert(index.includes('arcade/promo/nightshift.jpg'), 'night shift uses dedicated tile');
assert(index.includes('storm-highway/'), 'storm highway linked');
assert(index.includes('circuit-13/'), 'circuit 13 linked');
assert(index.includes('wire-code/'), 'wire code linked');
assert(index.includes('id="surprise"'), 'surprise launcher present');
assert(!/shop/i.test(index), 'hub has no shop links');
assert(!index.includes('@PeteCastic'), 'hub drops old handle');
assert(!index.includes('Kong'), 'hub has no banned word');
assert(!/mill/i.test(index), 'hub does not name the mill');
assert(index.includes("The valley clock's stuck at 12:49"), 'hub uses valley clock copy');

const nav = fs.readFileSync(path.join(root, 'arcade/site-nav.js'), 'utf8');
assert(!nav.includes("label:'Shop'"), 'site-nav has no shop item');
assert(!nav.includes("shop/"), 'site-nav has no shop href');

const needed = [
  'storm-highway/index.html', 'storm-highway/game.js', 'storm-highway/style.css',
  'circuit-13/index.html', 'circuit-13/game.js', 'circuit-13/style.css',
  'wire-code/index.html', 'wire-code/game.js', 'wire-code/style.css',
  'arcade/promo/nightshift.jpg', 'arcade/promo/storm-highway.jpg',
  'arcade/promo/circuit-13.jpg', 'arcade/promo/wire-code.jpg',
  'nightshift/tile.jpg', 'arcade/play-log.js'
];
needed.forEach(f => assert(fs.existsSync(path.join(root, f)), 'exists ' + f));

const hrefs = [...index.matchAll(/href="([^"]+)"/g)].map(m => m[1]).filter(h => !h.startsWith('http') && !h.startsWith('#') && !h.startsWith('data:') && h !== './');
hrefs.forEach(h => {
  const clean = h.replace(/\/$/, '');
  const asDir = path.join(root, clean, 'index.html');
  const asFile = path.join(root, h);
  assert(fs.existsSync(asDir) || fs.existsSync(asFile), 'hub href resolves ' + h);
});

const imgs = [...index.matchAll(/src="([^"]+\.(?:jpg|png|jpeg|webp|svg))"/g)].map(m => m[1]);
imgs.forEach(src => assert(fs.existsSync(path.join(root, src)), 'hub image exists ' + src));

['storm-highway/game.js', 'circuit-13/game.js', 'wire-code/game.js', 'arcade/portal.js'].forEach(f => {
  const txt = fs.readFileSync(path.join(root, f), 'utf8');
  assert(!/Kong/i.test(txt), f + ' clean');
  assert(!txt.includes('@MrPetecastic'), f + ' no banned handle');
});

if (failed) {
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('all checks passed');
