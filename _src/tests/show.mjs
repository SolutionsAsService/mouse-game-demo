import { readFileSync } from 'node:fs';
import { buildWorld } from '../../site/js/world.js';
const map = JSON.parse(readFileSync(new URL('../../site/world/sea.json', import.meta.url)));
const w = buildWorld(map);
const rows = [];
for (let y = 0; y < w.h; y += 2) { let r = ''; for (let x = 0; x < w.w; x++) { const p = w.ports.find(p => Math.floor(p.x) === x && Math.abs(Math.floor(p.y) - y) <= 1); r += p ? String(p.id) : w.sea[y * w.w + x] ? '~' : (map.tiles[y][x] === '~' || map.tiles[y][x] === '-') ? 'o' : '#'; } rows.push(r); }
console.log(rows.join('\n'));
