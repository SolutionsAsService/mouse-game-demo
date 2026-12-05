// A captain that plays by the same inputs as a person: steer and sail, then dock, buy and sell.
// Used by the tests (can the game be won?) and by the title screen's attract mode.
import { flowField, lineClear, seaDistance } from './world.js';
import { GOODS, NO_GO, OARS, WHEEL_PRICE, UPGRADES, ask, bid, capacity, cargo, wrap, dock, dockable, buy, sell, buyWheel, upgrade, repair, repairCost } from './sim.js';

export function createBot(game) {
  let dest = null, field = null, plan = null;
  const dist = new Map();
  const portDist = (a, b) => {
    const k = `${a}-${b}`;
    if (!dist.has(k)) dist.set(k, seaDistance(game.world, game.state.ports[a], game.state.ports[b]));
    return dist.get(k);
  };

  function choose() {
    const s = game.state, here = s.ports[s.docked];
    if (s.cheese >= WHEEL_PRICE + 5) return { to: 5, good: null };
    let best = null;
    for (const to of s.ports) {
      if (to.id === here.id || to.id === 5 && s.cheese < WHEEL_PRICE * 0.6) continue;
      for (const g of GOODS) {
        const margin = bid(to.market[g]) - ask(here.market[g]);
        if (margin <= 0) continue;
        const score = margin * capacity(s) / (portDist(here.id, to.id) + 20);
        if (!best || score > best.score) best = { to: to.id, good: g, score };
      }
    }
    return best || { to: here.id === 0 ? 1 : 0, good: null };
  }

  function atPort() {
    const s = game.state;
    if (s.won) return;
    for (const g of GOODS) while (s.hold[g] > 0 && sell(game, g).ok);
    if (s.docked === 5 && s.cheese >= WHEEL_PRICE) { buyWheel(game); return; }
    if (repairCost(s) > 0) repair(game);
    if (s.docked === 0) for (const k of ['hold', 'sail']) {
      const lvl = s.upgrades[k];
      if (lvl < UPGRADES[k].cost.length && s.cheese >= UPGRADES[k].cost[lvl] + 25) upgrade(game, k);
    }
    plan = choose();
    if (plan.good) while (cargo(s) < capacity(s) && s.cheese - ask(s.ports[s.docked].market[plan.good]) >= 0 && buy(game, plan.good).ok);
    dest = s.ports[plan.to];
    field = flowField(game.world, Math.floor(dest.x), Math.floor(dest.y));
  }

  /** The best heading to sail: the most progress toward the destination over open water, outside the
   *  no-go zone. Beating upwind falls out of this: the two close-hauled headings take turns as each runs out of sea. */
  let last = null, hold = 0;
  function pickHeading(b, windFrom) {
    const w = game.world, here = field[Math.floor(b.y) * w.w + Math.floor(b.x)];
    let best = null, bestScore = -Infinity;
    for (let k = 0; k < 32; k++) {
      const h = -Math.PI + k * Math.PI / 16;
      const eff = Math.abs(wrap(h - windFrom));
      const rowing = eff < NO_GO + 0.2;
      const look = 3.5, ax = b.x + Math.sin(h) * look, ay = b.y - Math.cos(h) * look;
      if (!lineClear(w, b.x, b.y, ax, ay)) continue;
      const there = field[Math.floor(ay) * w.w + Math.floor(ax)];
      if (!Number.isFinite(there)) continue;
      const speed = rowing ? 0.22 : 0.3 + Math.min(1, (eff - NO_GO) * 2);
      let score = (here - there) * speed;
      score -= Math.abs(wrap(h - b.heading)) * 0.5;                          // prefer gentle turns
      if (last !== null && Math.abs(wrap(h - last)) < 0.4) score += 1.0;   // hold a tack rather than flap
      if (score > bestScore) { bestScore = score; best = h; }
    }
    if (best === null) best = wrap(b.heading + Math.PI / 2);   // boxed in: turn and look again
    last = best;
    return best;
  }

  /** The inputs for this step, plus any harbour business done. */
  function inputs() {
    const s = game.state, b = s.boat;
    if (s.won) return { steer: 0, sail: -1 };
    if (s.docked !== null) {
      if (!dest || dest.id === s.docked) atPort();
      return { steer: 0, sail: 1 };
    }
    if (!dest) { dest = s.ports[0]; field = flowField(game.world, Math.floor(dest.x), Math.floor(dest.y)); }
    const d = Math.hypot(dest.x - b.x, dest.y - b.y);
    if (dockable(game)?.id === dest.id) { dock(game); return { steer: 0, sail: -1 }; }
    // Re-plan five times a second, or at once if the course ahead closes: a steady hand, not a twitchy one.
    const blocked = last !== null && !lineClear(game.world, b.x, b.y, b.x + Math.sin(last) * 2.5, b.y - Math.cos(last) * 2.5);
    if (--hold <= 0 || blocked || last === null) { pickHeading(b, s.wind.from); hold = 12; }
    const err = wrap(last - b.heading);
    const steer = Math.max(-1, Math.min(1, err * 2.2));
    // Ease off near the dock so the boat can stop and tie up.
    // Shorten sail when the bow points at rocks close ahead, as a careful skipper would.
    const ahead = lineClear(game.world, b.x, b.y, b.x + Math.sin(b.heading) * 2.5, b.y - Math.cos(b.heading) * 2.5);
    const sailWant = d < 2.0 ? 0 : d < 5 ? 0.35 : ahead ? 1 : 0.3;
    return { steer, sail: b.sail < sailWant ? 1 : b.sail > sailWant + 0.05 ? -1 : 0 };
  }

  return { inputs, get dest() { return dest; } };
}
