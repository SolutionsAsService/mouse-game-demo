import { readFileSync } from 'node:fs';
import { newGame, step, cargo, stateHash } from '../../site/js/sim.js';
import { createBot } from '../../site/js/bot.js';
const map = JSON.parse(readFileSync(new URL('../../site/world/sea.json', import.meta.url)));
const game = newGame(map, Number(process.argv[2] ?? 1));
console.log('ports', game.state.ports.map(p => `${p.name}@${p.x},${p.y}`).join(' | '));
const bot = createBot(game);
let lastPort = null, t0 = 0;
for (let i = 0; i < 60 * 60 * 40 && !game.state.won; i++) {
  step(game, bot.inputs());
  const s = game.state;
  if (s.docked !== lastPort) { if (s.docked !== null) console.log(`${s.time.toFixed(0)}s docked ${s.ports[s.docked].name} cheese ${s.cheese} hold ${cargo(s)} up ${JSON.stringify(s.upgrades)}`); lastPort = s.docked; }
  for (const e of s.events) if (e.t !== 'crate') console.log(`${s.time.toFixed(0)}s event ${JSON.stringify(e)} at ${s.boat.x.toFixed(1)},${s.boat.y.toFixed(1)} h ${s.boat.heading.toFixed(2)} wind ${s.wind.from.toFixed(2)} dest ${bot.dest?.name}`); s.events.length = 0;
}
const s = game.state;
console.log('won', s.won, 'at', s.wonAt.toFixed(0), 's', JSON.stringify(s.stats), stateHash(game));
