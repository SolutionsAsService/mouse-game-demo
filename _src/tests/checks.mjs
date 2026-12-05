// The game's checks, shared by `node --test _src/tests/game.test.mjs` and the Forge runner (_src/tests/forge.mjs).
// Each returns a small object of measurements; a failed check throws.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { newGame, step, stateHash, serialize, restore, GOODS, NORM, ask, bid, buy, sell, cargo } from '../../site/js/sim.js';
import { createBot } from '../../site/js/bot.js';
import { seaDistance } from '../../site/js/world.js';

const root = new URL('../../', import.meta.url);
const map = JSON.parse(readFileSync(new URL('site/world/sea.json', root)));
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

function voyage(seed, maxSeconds = 20 * 60) {
  const game = newGame(map, seed), bot = createBot(game);
  let bumps = 0, tows = 0;
  for (let i = 0; i < maxSeconds * 60 && !game.state.won; i++) {
    step(game, bot.inputs());
    for (const e of game.state.events) { if (e.t === 'bump') bumps++; if (e.t === 'towed') tows++; }
    game.state.events.length = 0;
  }
  return { game, bumps, tows };
}

export const checks = [
  ['the sea is the locked Terrain map', () => {
    const src = JSON.parse(readFileSync(new URL('world/brine-and-brie.map.json', root)));
    const lock = JSON.parse(readFileSync(new URL('world/world.lock.json', root)));
    ok(src.contentHash === map.contentHash, 'site/world/sea.json differs from the generated world');
    ok(JSON.stringify(lock).includes(map.contentHash), 'world.lock.json does not pin this map');
    const v = readFileSync(new URL('site/js/sea.js', root), 'utf8').match(/SEA_VERSION = '(\w+)'/)?.[1];
    ok(v && map.contentHash.startsWith(v), 'site/js/sea.js SEA_VERSION is stale: browsers would load a cached old map');
    ok(readFileSync(new URL('site/play.html', root), 'utf8').includes(`world/sea.json?v=${v}`), 'play.html preloads a different map version');
    return { contentHash: map.contentHash, format: map.format, size: `${map.width}x${map.height}` };
  }],
  ['every harbour is reachable from every other', () => {
    const { world } = newGame(map, 1);
    const d = [];
    for (const a of world.ports) for (const b of world.ports) if (a.id < b.id) { const x = seaDistance(world, a, b); ok(Number.isFinite(x), `${a.name} cannot reach ${b.name}`); d.push(x); }
    return { ports: world.ports.map(p => p.name), shortest: Math.round(Math.min(...d)), longest: Math.round(Math.max(...d)) };
  }],
  ['prices: you can never buy and sell back at a profit in one harbour', () => {
    for (let stock = 0; stock <= NORM * 4; stock++) for (const base of [2, 4, 7.2, 14, 25.2]) {
      const m = { base, stock };
      ok(bid(m) < ask(m), `bid ${bid(m)} >= ask ${ask(m)} at base ${base} stock ${stock}`);
      ok(ask({ base, stock: stock + 1 }) <= ask(m), 'more stock must not raise the price');
    }
    // Round trip in a real harbour loses cheese.
    const game = newGame(map, 3), before = game.state.cheese;
    for (const g of GOODS) { buy(game, g); sell(game, g); }
    ok(game.state.cheese < before && cargo(game.state) === 0, 'a buy-and-sell round trip must cost cheese');
    return { roundTripLoss: before - game.state.cheese };
  }],
  ['same seed and inputs give the same voyage', () => {
    const a = voyage(11, 180), b = voyage(11, 180);
    ok(stateHash(a.game) === stateHash(b.game), 'replay hash differs');
    return { seconds: 180, hash: stateHash(a.game) };
  }],
  ['a saved voyage restores exactly', () => {
    const { game } = voyage(5, 95);
    const back = restore(map, serialize(game));
    ok(stateHash(back) === stateHash(game), 'restored state hash differs');
    return { hash: stateHash(game) };
  }],
  ['the bot captain wins on three seeds', () => {
    const runs = [1, 2, 3].map(seed => {
      const r = voyage(seed);
      ok(r.game.state.won, `seed ${seed}: not won after 20 minutes (cheese ${r.game.state.cheese})`);
      return { seed, seconds: Math.round(r.game.state.wonAt), bumps: r.bumps, tows: r.tows, trades: r.game.state.stats.trades };
    });
    return { runs, slowestSeconds: Math.max(...runs.map(r => r.seconds)) };
  }],
  ['every page has the favicon, relative links that resolve and a title', () => {
    const site = new URL('site/', root);
    const pages = readdirSync(site).filter(f => f.endsWith('.html'));
    for (const f of pages) {
      const html = readFileSync(new URL(f, site), 'utf8');
      ok(html.includes('<link rel="icon" href="favicon.svg" type="image/svg+xml">'), `${f}: favicon link missing`);
      ok(/<title>[^<]+<\/title>/.test(html), `${f}: no title`);
      for (const [, href] of html.matchAll(/(?:href|src)="([^"#]+)/g)) {
        if (/^(https?:|mailto:)/.test(href)) { ok(/^https:\/\/mouse-game(-demo)?\.shadw\.app\//.test(href), `${f}: external link ${href}`); continue; }
        ok(!href.startsWith('/'), `${f}: absolute link ${href}`);
        ok(existsSync(new URL(href.split('?')[0], site)), `${f}: ${href} does not exist`);
      }
    }
    const root1 = JSON.parse(readFileSync(new URL('vercel.json', root))), inner = JSON.parse(readFileSync(new URL('site/vercel.json', root)));
    ok(root1.framework === null && root1.outputDirectory === 'site' && root1.cleanUrls && root1.fluid && root1.buildCommand === '' && root1.installCommand === '', 'root vercel.json');
    ok(inner.outputDirectory === '.', 'site/vercel.json');
    ok(!existsSync(new URL('package.json', root)), 'a root package.json would make Shadw build this as a framework');
    return { pages };
  }],
];
