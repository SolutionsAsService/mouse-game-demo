import { readFileSync } from 'node:fs';
import { buildWorld } from '../../site/js/world.js';
const map = JSON.parse(readFileSync('world/brine-and-brie.map.json'));
const w = buildWorld(map);
let sea = 0, water = 0, coast = 0;
for (let i = 0; i < w.w * w.h; i++) { if (w.sea[i]) sea++; const t = map.tiles[(i / w.w) | 0][i % w.w]; if (t === '~' || t === '-') water++; if (w.sea[i] && w.fromLand[i] === 1) coast++; }
const minPair = Math.min(...w.ports.flatMap((a, i) => w.ports.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.y - b.y))));
console.log(process.argv[2], 'seaFrac', (sea / water).toFixed(2), 'sea', sea, 'coast', coast, 'minPortGap', minPair.toFixed(0));
