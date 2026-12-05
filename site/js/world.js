// The sea, read from a SHADW Terrain map. Pure: no DOM, so the game, the bot and the tests share it.
// Tiles are 1 unit; (x + 0.5, y + 0.5) is the middle of tile (x, y).

export const WATER = new Set(['~', '-']);   // deep water and shallows are both sailable

export const PORT_NAMES = ['Briehaven', 'Fernwick', 'Cinnamon Key', "Rat's Hollow", 'Saltmarsh', 'Old Wharf'];

export function makeRng(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : hashString(String(seed));
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

/** Build the sailing world from a Terrain map object. */
export function buildWorld(map) {
  const w = map.width, h = map.height, tiles = map.tiles;
  const water = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) water[y * w + x] = WATER.has(tiles[y][x]) ? 1 : 0;
  // Fill one-tile inlets and slivers: a boat needs sea room. A water tile with fewer than 4 water
  // neighbours (of 8) counts as coast. Two passes catch two-tile slivers.
  for (let pass = 0; pass < 2; pass++) {
    const fill = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!water[y * w + x]) continue;
      let n = 0;
      // Beyond the map edge counts as open water, so the border is never filled in.
      for (const [dx, dy] of DIRS8) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h || water[ny * w + nx]) n++; }
      if (n < 4) fill.push(y * w + x);
    }
    for (const i of fill) water[i] = 0;
  }

  // Keep only the largest connected body of water: everything sails on one sea.
  const comp = new Int32Array(w * h).fill(-1);
  let best = -1, bestSize = 0, id = 0;
  for (let i = 0; i < w * h; i++) {
    if (!water[i] || comp[i] >= 0) continue;
    const queue = [i]; comp[i] = id; let size = 0;
    while (queue.length) {
      const c = queue.pop(); size++;
      const cx = c % w, cy = (c / w) | 0;
      for (const [dx, dy] of DIRS4) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (water[n] && comp[n] < 0) { comp[n] = id; queue.push(n); }
      }
    }
    if (size > bestSize) { bestSize = size; best = id; }
    id++;
  }
  const sea = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) sea[i] = comp[i] === best ? 1 : 0;

  // Distance from land, in tiles (BFS), for placing crates and keeping patrols off the rocks.
  const fromLand = new Int32Array(w * h).fill(9999);
  const q = [];
  for (let i = 0; i < w * h; i++) if (!sea[i]) { fromLand[i] = 0; q.push(i); }
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi], cx = c % w, cy = (c / w) | 0;
    for (const [dx, dy] of DIRS4) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (fromLand[n] > fromLand[c] + 1) { fromLand[n] = fromLand[c] + 1; q.push(n); }
    }
  }

  const world = { w, h, tiles, sea, fromLand, contentHash: map.contentHash, seed: map.params?.seed ?? 0 };
  world.ports = placePorts(world);
  return world;
}

const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function isSea(world, x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= world.w || ty >= world.h) return false;
  return world.sea[ty * world.w + tx] === 1;
}

/** Six harbours on the coast, spread out by farthest-point sampling. Each has a dock (on the water)
 *  and a quay tile (the land it is built on). */
function placePorts(world) {
  const { w, h, sea } = world;
  const coast = [];
  for (let y = 8; y < h - 8; y++) for (let x = 8; x < w - 8; x++) {
    const i = y * w + x;
    if (!sea[i]) continue;
    // A dock is sea next to land that is part of a landmass (not a lone rock), with open water behind it.
    let land = null;
    for (const [dx, dy] of DIRS4) if (!sea[(y + dy) * w + x + dx]) land = [x + dx, y + dy];
    if (!land) continue;
    let landNear = 0;
    for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) if (!sea[(land[1] + yy) * w + land[0] + xx] && !WATER.has(world.tiles[land[1] + yy]?.[land[0] + xx] ?? '~')) landNear++;
    let room = 0;
    let deep = 0;
    for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) { const j = (y + yy) * w + x + xx; if (sea[j]) room++; deep = Math.max(deep, world.fromLand[j]); }
    let open = 0;
    for (const [dx, dy] of DIRS8) if (sea[(y + dy * 2) * w + x + dx * 2]) open++;
    if (landNear >= 12 && open >= 5 && room >= 14 && deep >= 3) coast.push({ x, y, qx: land[0], qy: land[1] });
  }
  // Start from the best home; then always take the coast point farthest from those chosen.
  let cx = 0, cy = 0, n = 0;
  for (let i = 0; i < w * h; i++) if (sea[i]) { cx += i % w; cy += (i / w) | 0; n++; }
  cx /= n; cy /= n;
  // Home is central but opens onto wide water: score = sea tiles within 7 tiles, less distance from the middle.
  const openness = c => { let n = 0; for (let yy = -7; yy <= 7; yy++) for (let xx = -7; xx <= 7; xx++) { const x = c.x + xx, y = c.y + yy; if (x >= 0 && y >= 0 && x < w && y < h && sea[y * w + x]) n++; } return n; };
  for (const c of coast) c.score = openness(c) - Math.hypot(c.x - cx, c.y - cy) * 2;
  coast.sort((a, b) => b.score - a.score || a.y - b.y || a.x - b.x);
  const chosen = [coast[0]];
  while (chosen.length < PORT_NAMES.length) {
    let pick = null, far = -1;
    for (const c of coast) {
      const d = Math.min(...chosen.map(p => Math.hypot(p.x - c.x, p.y - c.y)));
      if (d > far) { far = d; pick = c; }
    }
    chosen.push(pick);
  }
  // Home is the most central; the Old World wharf is the farthest from home by sea.
  const home = chosen[0];
  const byDist = chosen.slice(1).sort((a, b) => seaDistance(world, home, a) - seaDistance(world, home, b));
  const ordered = [home, ...byDist];
  return ordered.map((p, i) => ({ id: i, name: PORT_NAMES[i], x: p.x + 0.5, y: p.y + 0.5, qx: p.qx, qy: p.qy }));
}

/** Tiles to sail between two points, over the sea (8-connected BFS). */
export function seaDistance(world, a, b) {
  const field = flowField(world, Math.floor(b.x), Math.floor(b.y));
  return field[Math.floor(a.y) * world.w + Math.floor(a.x)];
}

/** BFS distance to a target tile over the sea; unreachable tiles stay at Infinity. */
export function flowField(world, tx, ty) {
  const { w, h, sea } = world;
  const dist = new Float32Array(w * h).fill(Infinity);
  const t = ty * w + tx;
  if (!sea[t]) return dist;
  dist[t] = 0;
  const q = [t];
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi], cx = c % w, cy = (c / w) | 0;
    for (const [dx, dy] of DIRS8) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (!sea[n]) continue;
      // No corner cutting between two land tiles.
      if (dx && dy && (!sea[cy * w + nx] || !sea[ny * w + cx])) continue;
      // Hugging the coast costs extra, so routes keep a tile of sea room.
      const nd = dist[c] + (dx && dy ? 1.414 : 1) * (world.fromLand[n] <= 1 ? 10 : world.fromLand[n] === 2 ? 1.6 : 1);
      if (nd < dist[n]) { dist[n] = nd; q.push(n); }
    }
  }
  return dist;
}

/** The heading (radians, 0 = north, clockwise) that follows a flow field downhill from (x, y). */
export function downhill(world, field, x, y) {
  const { w } = world;
  const tx = Math.floor(x), ty = Math.floor(y);
  let best = field[ty * w + tx], bx = 0, by = 0;
  // Look two tiles ahead so the path smooths around corners.
  for (let r = 1; r <= 2; r++) for (const [dx, dy] of DIRS8) {
    const nx = tx + dx * r, ny = ty + dy * r;
    if (nx < 0 || ny < 0 || nx >= world.w || ny >= world.h) continue;
    const v = field[ny * w + nx];
    if (v < best && lineClear(world, x, y, nx + 0.5, ny + 0.5)) { best = v; bx = nx + 0.5 - x; by = ny + 0.5 - y; }
  }
  if (bx === 0 && by === 0) return null;
  return Math.atan2(bx, -by);
}

/** Whether a hull `half` tiles wide can sail straight from (x0, y0) to (x1, y1). */
export function lineClear(world, x0, y0, x1, y1, half = 0.45) {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / len * half, ny = (x1 - x0) / len * half;
  const steps = Math.ceil(len * 3);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    if (!isSea(world, x, y) || !isSea(world, x + nx, y + ny) || !isSea(world, x - nx, y - ny)) return false;
  }
  return true;
}
