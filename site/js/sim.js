// Brine & Brie, the rules. Pure and deterministic: the same seed and inputs give the same voyage.
// Units: tiles and seconds. Headings in radians, 0 = north, clockwise. Cheese is the only money.
import { buildWorld, isSea, makeRng, flowField, downhill } from './world.js';

export const DT = 1 / 60;
export const GOODS = ['grain', 'timber', 'fruit', 'spice', 'silk'];
export const GOOD_NAMES = { grain: 'Grain', timber: 'Timber', fruit: 'Fruit', spice: 'Spice', silk: 'Silk' };
const BASE = { grain: 4, timber: 5, fruit: 6, spice: 10, silk: 14 };
// What each harbour makes (cheap) and wants (dear). Index matches PORT_NAMES.
export const TRADE = [
  { makes: ['timber', 'grain'], wants: ['spice'] },              // Briehaven (home, shipwright)
  { makes: ['fruit'], wants: ['grain', 'timber'] },              // Fernwick
  { makes: ['spice', 'fruit'], wants: ['timber', 'silk'] },      // Cinnamon Key
  { makes: ['silk'], wants: ['fruit', 'grain'] },                // Rat's Hollow
  { makes: ['grain', 'silk'], wants: ['spice', 'fruit'] },       // Saltmarsh
  { makes: [], wants: ['silk', 'spice', 'timber'] },             // Old Wharf (Old World)
];
export const NORM = 15;              // the stock a market drifts back to
export const WHEEL_PRICE = 150;      // the Golden Wheel, sold only at Old Wharf: the goal
export const CRATE_CHEESE = 3;
export const UPGRADES = {
  hold: { name: 'Bigger hold', levels: [6, 10, 16], cost: [20, 45] },
  sail: { name: 'Finer sails', levels: [1, 1.2, 1.4], cost: [25, 50] },
  hull: { name: 'Stouter hull', levels: [40, 60, 90], cost: [15, 35] },
};
export const MAX_SPEED = 4.2;        // tiles per second, full sail on a beam reach, no upgrades
export const NO_GO = 40 * Math.PI / 180;
export const OARS = 0.9;            // tiles per second under oars
export const DOCK_RADIUS = 2.2;
export const DOCK_SPEED = 1.2;
export const PIRATE_SIGHT = 10;

export function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

/** Drive from the wind: 0 in irons, best on a beam reach, a little less running. `rel` is the angle off the wind. */
export function polar(rel, noGo = NO_GO) {
  rel = Math.abs(rel);
  if (rel < noGo) return 0;
  const pts = [[noGo, 0], [noGo + 0.25, 0.55], [Math.PI / 2, 1], [Math.PI * 0.75, 0.9], [Math.PI, 0.7]];
  for (let i = 1; i < pts.length; i++) if (rel <= pts[i][0]) {
    const [a, va] = pts[i - 1], [b, vb] = pts[i];
    return va + (vb - va) * (rel - a) / (b - a);
  }
  return 0.7;
}

export function priceOf(m) {
  const k = Math.min(2.2, Math.max(0.45, Math.sqrt((NORM + 3) / (m.stock + 3))));
  return m.base * k;
}
export const ask = m => Math.max(1, Math.ceil(priceOf(m) * 1.1));
export const bid = m => Math.max(1, Math.min(ask(m) - 1, Math.floor(priceOf(m) * 0.9)));

export function newGame(map, seed = 1) {
  const world = buildWorld(map);
  const rng = makeRng(seed);
  const home = world.ports[0];
  const ports = world.ports.map((p, i) => ({
    ...p,
    market: Object.fromEntries(GOODS.map(g => [g, {
      base: Math.round(BASE[g] * (TRADE[i].makes.includes(g) ? 0.5 : TRADE[i].wants.includes(g) ? 1.8 : 1) * 10) / 10,
      stock: NORM, drift: 0,
    }])),
  }));
  const state = {
    v: 1, seed, time: 0, rngState: 0,
    wind: { from: Math.PI * 0.25, speed: 1, shift: 0 },
    boat: { x: home.x, y: home.y, heading: headingAway(world, home), speed: 0, sail: 0, hull: UPGRADES.hull.levels[0], bumped: 0 },
    hold: Object.fromEntries(GOODS.map(g => [g, 0])),
    cheese: 20,
    upgrades: { hold: 0, sail: 0, hull: 0 },
    ports,
    docked: 0,
    crates: [],
    pirate: null,
    won: false, wonAt: 0,
    stats: { trades: 0, crates: 0, profit: 0, robbed: 0, distance: 0 },
    events: [],
  };
  state._rng = rng;
  for (let i = 0; i < 18; i++) state.crates.push(placeCrate(world, rng));
  state.pirate = { x: 0, y: 0, heading: 0, speed: 0, patrol: [], leg: 0, chasing: false, cooldown: 30 };
  for (let i = 0; i < 4; i++) state.pirate.patrol.push(randomSea(world, rng, 4, home, 30));
  Object.assign(state.pirate, { x: state.pirate.patrol[0].x, y: state.pirate.patrol[0].y });
  return { world, state };
}

function headingAway(world, port) {
  // Point the bow at the most open water from the dock.
  let best = 0, bestOpen = -1;
  for (let k = 0; k < 8; k++) {
    const h = k * Math.PI / 4;
    let open = 0;
    for (let r = 1; r <= 6; r++) if (isSea(world, port.x + Math.sin(h) * r, port.y - Math.cos(h) * r)) open++; else break;
    if (open > bestOpen) { bestOpen = open; best = h; }
  }
  return best;
}

function randomSea(world, rng, minFromLand, avoid, avoidR) {
  for (let tries = 0; tries < 5000; tries++) {
    const x = Math.floor(rng() * world.w), y = Math.floor(rng() * world.h);
    const i = y * world.w + x;
    if (!world.sea[i] || world.fromLand[i] < minFromLand) continue;
    if (avoid && Math.hypot(x - avoid.x, y - avoid.y) < avoidR) continue;
    return { x: x + 0.5, y: y + 0.5 };
  }
  return { x: world.ports[0].x, y: world.ports[0].y };
}

function placeCrate(world, rng) { const p = randomSea(world, rng, 2); return { x: p.x, y: p.y, gone: 0 }; }

export const capacity = s => UPGRADES.hold.levels[s.upgrades.hold];
export const hullMax = s => UPGRADES.hull.levels[s.upgrades.hull];
export const cargo = s => GOODS.reduce((n, g) => n + s.hold[g], 0);
export const sailFactor = s => UPGRADES.sail.levels[s.upgrades.sail];

/** The harbour the boat can tie up at now, or null: close to the dock and nearly stopped. */
export function dockable({ state }) {
  const b = state.boat;
  if (Math.abs(b.speed) > DOCK_SPEED) return null;
  return state.ports.find(p => Math.hypot(p.x - b.x, p.y - b.y) <= DOCK_RADIUS) || null;
}

/** One fixed step. input: { steer: -1..1, sail: -1..1 (raise/lower) }. */
export function step(game, input = {}) {
  const { world, state } = game;
  const s = state, b = s.boat;
  s.time += DT;
  // The wind backs and veers slowly, with a gust cycle.
  s.wind.shift += DT;
  s.wind.from = Math.PI * 0.25 + Math.sin(s.wind.shift / 90) * 0.6;
  s.wind.speed = 0.85 + 0.15 * Math.sin(s.wind.shift / 13);

  if (s.docked !== null) {
    // Tied up: the boat sits at the dock until the captain casts off by raising sail.
    b.speed = 0;
    if ((input.sail || 0) > 0) { s.docked = null; b.sail = 0.2; }
  } else {
    sail(world, b, input, s.wind, sailFactor(s), DT, NO_GO, () => { b.hull = Math.max(0, b.hull - 2); s.events.push({ t: 'bump' }); });
    s.stats.distance += Math.abs(b.speed) * DT;
    if (b.hull <= 0) towHome(s, world);
  }
  stepMarkets(s);
  stepCrates(game);
  stepPirate(game);
  if (s.events.length > 200) s.events.splice(0, s.events.length - 200);
}

/** Shared sailing physics for the player and the pirate. */
export function sail(world, b, input, wind, factor, dt, noGo, onBump) {
  b.sail = Math.min(1, Math.max(0, b.sail + (input.sail || 0) * 0.8 * dt));
  // The tiller eases over and back (about a fifth of a second), so the bow swings instead of snapping.
  const want = Math.max(-1, Math.min(1, input.steer || 0));
  b.rudder = (b.rudder || 0) + (want - (b.rudder || 0)) * Math.min(1, dt * 6);
  const turn = b.rudder * (0.9 + 0.35 * Math.abs(b.speed)) * dt;
  b.heading = wrap(b.heading + turn);
  const rel = wrap(b.heading - wind.from);
  // In irons or becalmed the crew takes to the oars: slow, but never stuck.
  const target = Math.max(MAX_SPEED * factor * b.sail * polar(rel, noGo) * wind.speed, b.sail > 0.05 ? OARS : 0);
  // Momentum: speed eases toward what the wind gives; in irons the boat coasts to a stop.
  b.speed += (target - b.speed) * Math.min(1, dt * (target > b.speed ? 0.6 : 0.9));
  const fx = Math.sin(b.heading), fy = -Math.cos(b.heading);
  const mx = fx * b.speed * dt, my = fy * b.speed * dt;
  // Clear water at a point, with the hull's length ahead of it in the direction of travel.
  const clear = (x, y, dx, dy) => { const l = Math.hypot(dx, dy) || 1; return isSea(world, x, y) && isSea(world, x + dx / l * 0.35, y + dy / l * 0.35); };
  if (clear(b.x + mx, b.y + my, mx, my)) { b.x += mx; b.y += my; }
  else {
    // Graze: slide along the shore on whichever axis is open, losing some way.
    const ax = clear(b.x + mx, b.y, mx, 0) ? Math.abs(mx) : 0, ay = clear(b.x, b.y + my, 0, my) ? Math.abs(my) : 0;
    const along = Math.max(ax, ay) / (Math.hypot(mx, my) || 1);   // 1 = parallel to the coast, 0 = head-on
    if (along > 0.25) {
      if (ax >= ay) b.x += mx; else b.y += my;
      b.speed *= 1 - dt * 1.5;
    } else {
      // Head-on: the bow stops on the rocks; turn away and sail off.
      if (Math.abs(b.speed) > 1.5 && b.bumped <= 0) onBump?.();
      b.bumped = 0.8;
      b.speed = 0;
    }
  }
  b.bumped = Math.max(0, (b.bumped || 0) - dt);
}

function towHome(s, world) {
  const home = s.ports[0];
  const lost = cargo(s);
  for (const g of GOODS) s.hold[g] = 0;
  Object.assign(s.boat, { x: home.x, y: home.y, speed: 0, sail: 0, heading: headingAway(world, home), hull: Math.ceil(hullMax(s) / 2) });
  s.docked = 0;
  s.events.push({ t: 'towed', lost });
}

function stepMarkets(s) {
  for (const p of s.ports) for (const g of GOODS) {
    const m = p.market[g];
    m.drift += DT / 8;   // one crate toward normal every 8 s
    if (m.drift >= 1) { m.drift -= 1; if (m.stock < NORM) m.stock++; else if (m.stock > NORM) m.stock--; }
  }
}

function stepCrates({ world, state: s }) {
  for (const c of s.crates) {
    if (c.gone > 0) {
      c.gone -= DT;
      if (c.gone <= 0) { const p = placeCrate(world, s._rng); c.x = p.x; c.y = p.y; c.gone = 0; }
      continue;
    }
    if (Math.hypot(c.x - s.boat.x, c.y - s.boat.y) < 0.9) {
      c.gone = 90;
      s.cheese += CRATE_CHEESE;
      s.stats.crates++;
      s.events.push({ t: 'crate', x: c.x, y: c.y });
    }
  }
}

/** Whisker's Revenge: a cat crew. She hunts laden boats she can see and takes half the cargo. */
function stepPirate(game) {
  const { world, state: s } = game;
  const p = s.pirate, b = s.boat;
  p.cooldown = Math.max(0, p.cooldown - DT);
  const dist = Math.hypot(b.x - p.x, b.y - p.y);
  const laden = cargo(s) >= 2 && s.docked === null;
  if (!p.chasing && p.cooldown <= 0 && laden && dist < PIRATE_SIGHT && nearHarbour(s, b) === null) { p.chasing = true; s.events.push({ t: 'pirate' }); }
  if (p.chasing && (!laden || dist > PIRATE_SIGHT + 6 || nearHarbour(s, b) !== null)) { p.chasing = false; p.cooldown = 8; s.events.push({ t: 'escaped' }); }
  const target = p.chasing ? b : p.patrol[p.leg];
  if (!p.chasing && Math.hypot(target.x - p.x, target.y - p.y) < 2.5) p.leg = (p.leg + 1) % p.patrol.length;
  // Steer along the sea toward the target; refresh the path twice a second.
  p.repath = (p.repath || 0) - DT;
  if (p.repath <= 0 || !p.field) { p.field = flowField(world, Math.floor(target.x), Math.floor(target.y)); p.repath = 0.5; }
  let want = downhill(world, p.field, p.x, p.y);
  if (want === null) want = Math.atan2(target.x - p.x, -(target.y - p.y));
  // Cats row when the wind is foul: never stuck in irons, but slow there.
  const err = wrap(want - p.heading);
  p.sail = 1;
  sail(world, p, { steer: Math.max(-1, Math.min(1, err * 2)), sail: 1 }, s.wind, p.chasing ? 0.92 : 0.7, DT, 0.9);
  if (p.chasing && dist < 1.3) {
    // Boarded: half the cargo, most valuable first.
    let take = Math.ceil(cargo(s) / 2), took = 0;
    for (const g of [...GOODS].reverse()) while (take > 0 && s.hold[g] > 0) { s.hold[g]--; take--; took++; }
    s.stats.robbed += took;
    p.chasing = false; p.cooldown = 60;
    s.events.push({ t: 'robbed', took });
  }
}

function nearHarbour(s, b) {
  // Harbours are safe water: the cats will not follow within 6 tiles of a dock.
  return s.ports.find(p => Math.hypot(p.x - b.x, p.y - b.y) < 6) || null;
}

// ---------------------------------------------------------------- harbour actions (only while docked)

function at(s) { return s.docked === null ? null : s.ports[s.docked]; }

export function dock(game) {
  const p = dockable(game);
  if (!p) return { ok: false, msg: 'Come alongside a dock and slow right down first.' };
  const s = game.state;
  s.docked = p.id; s.boat.speed = 0; s.boat.sail = 0;
  s.boat.x = p.x; s.boat.y = p.y; s.boat.heading = headingAway(game.world, p);
  return { ok: true, msg: `Tied up at ${p.name}.` };
}

export function buy(game, good) {
  const s = game.state, p = at(s);
  if (!p) return { ok: false, msg: 'Dock first.' };
  const m = p.market[good], price = ask(m);
  if (cargo(s) >= capacity(s)) return { ok: false, msg: 'The hold is full.' };
  if (s.cheese < price) return { ok: false, msg: `${GOOD_NAMES[good]} costs ${price} cheese.` };
  if (m.stock <= 0) return { ok: false, msg: 'Sold out.' };
  s.cheese -= price; s.hold[good]++; m.stock--;
  s.stats.trades++; s.stats.profit -= price;
  return { ok: true, msg: `Bought 1 ${GOOD_NAMES[good]} for ${price}.`, price };
}

export function sell(game, good) {
  const s = game.state, p = at(s);
  if (!p) return { ok: false, msg: 'Dock first.' };
  if (s.hold[good] <= 0) return { ok: false, msg: `No ${GOOD_NAMES[good]} aboard.` };
  const m = p.market[good], price = bid(m);
  s.cheese += price; s.hold[good]--; m.stock++;
  s.stats.trades++; s.stats.profit += price;
  return { ok: true, msg: `Sold 1 ${GOOD_NAMES[good]} for ${price}.`, price };
}

export function upgrade(game, kind) {
  const s = game.state;
  if (s.docked !== 0) return { ok: false, msg: 'The shipwright is at Briehaven.' };
  const u = UPGRADES[kind], lvl = s.upgrades[kind];
  if (lvl >= u.cost.length) return { ok: false, msg: `${u.name}: already the best.` };
  if (s.cheese < u.cost[lvl]) return { ok: false, msg: `${u.name} costs ${u.cost[lvl]} cheese.` };
  s.cheese -= u.cost[lvl]; s.upgrades[kind]++;
  if (kind === 'hull') s.boat.hull = hullMax(s);
  return { ok: true, msg: `${u.name} fitted.` };
}

export function repairCost(s) { return Math.ceil((hullMax(s) - s.boat.hull) / 5); }
export function repair(game) {
  const s = game.state;
  if (s.docked === null) return { ok: false, msg: 'Dock first.' };
  const cost = repairCost(s);
  if (cost === 0) return { ok: false, msg: 'The hull is sound.' };
  if (s.cheese < cost) return { ok: false, msg: `Repairs cost ${cost} cheese.` };
  s.cheese -= cost; s.boat.hull = hullMax(s);
  return { ok: true, msg: `Patched for ${cost} cheese.` };
}

export function buyWheel(game) {
  const s = game.state;
  if (s.docked !== 5) return { ok: false, msg: 'Only Old Wharf sells the Golden Wheel.' };
  if (s.cheese < WHEEL_PRICE) return { ok: false, msg: `The Golden Wheel costs ${WHEEL_PRICE} cheese.` };
  s.cheese -= WHEEL_PRICE; s.won = true; s.wonAt = s.time;
  return { ok: true, msg: 'The Golden Wheel is yours!' };
}

// ---------------------------------------------------------------- saving

export function serialize({ state }) {
  const { _rng, ...rest } = state;
  const pirate = { ...rest.pirate }; delete pirate.field;
  return JSON.stringify({ ...rest, pirate, events: [] });
}

export function restore(map, json) {
  const data = JSON.parse(json);
  if (!data || data.v !== 1) throw new Error('Unknown save version');
  const game = newGame(map, data.seed);
  const s = game.state;
  for (const k of ['time', 'wind', 'boat', 'hold', 'cheese', 'upgrades', 'docked', 'crates', 'won', 'wonAt', 'stats']) if (k in data) s[k] = data[k];
  data.ports?.forEach((p, i) => { if (s.ports[i]) for (const g of GOODS) if (p.market?.[g]) Object.assign(s.ports[i].market[g], p.market[g]); });
  if (data.pirate) Object.assign(s.pirate, data.pirate, { field: null });
  s._rng = makeRng(data.seed * 7919 + Math.floor(data.time));
  return game;
}

/** A stable hash of the voyage, for replay checks. */
export function stateHash({ state }) {
  const b = state.boat, p = state.pirate;
  const sig = [state.time.toFixed(3), b.x.toFixed(4), b.y.toFixed(4), b.heading.toFixed(4), b.speed.toFixed(4), state.cheese,
    GOODS.map(g => state.hold[g]).join(','), p.x.toFixed(4), p.y.toFixed(4), state.ports.map(q => GOODS.map(g => q.market[g].stock).join('.')).join('|')].join(';');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < sig.length; i++) { h ^= sig.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
