import { readFileSync } from 'node:fs';
import { newGame, step } from '../../site/js/sim.js';
import { createBot } from '../../site/js/bot.js';
const map = JSON.parse(readFileSync(new URL('../../site/world/sea.json', import.meta.url)));
const game = newGame(map, 1); const bot = createBot(game);
const T = +process.argv[2] || 120; const trail = new Map();
for (let i = 0; i < 60 * T; i++) { step(game, bot.inputs()); const b = game.state.boat; if (i % 30 === 0) trail.set(Math.floor(b.y) * 128 + Math.floor(b.x), Math.floor(i / 60 / 10) % 10); }
const w = game.world; const [x0, x1, y0, y1] = (process.argv[3] || '30,128,40,128').split(',').map(Number);
for (let y = y0; y < y1; y++) { let r = ''; for (let x = x0; x < x1; x++) { const i = y * 128 + x; const p = game.state.ports.find(p => Math.floor(p.x) === x && Math.floor(p.y) === y); r += p ? 'P' : trail.has(i) ? String(trail.get(i)) : w.sea[i] ? '.' : '#'; } console.log(r); }
console.log('dest', bot.dest?.name, 'wind', game.state.wind.from.toFixed(2), 'boat', game.state.boat.x.toFixed(1), game.state.boat.y.toFixed(1));
