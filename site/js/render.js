// Drawing. Pixel art painted from the Terrain tiles into a small buffer, then scaled up with crisp pixels.
// Reads the game state; never changes it.
import { WATER } from './world.js';
import { cargo, dockable, PIRATE_SIGHT, TRADE, GOOD_NAMES, wrap } from './sim.js';

export const P = 8;   // buffer pixels per tile

const PORT_ROOF = ['#c8553d', '#5b8c5a', '#d08c2e', '#7a5c99', '#3f7fa6', '#b8a04a'];

const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const COL = {
  deep: hex('#1f5577'), deep2: hex('#1a4b6a'), shallow: hex('#2f8296'), foam: hex('#cfe9ea'),
  sand: hex('#e6cd94'), sand2: hex('#d6b97c'), ground: hex('#86b25c'), brush: hex('#6f9c47'),
  forest: hex('#3f7034'), forest2: hex('#2b5228'), thicket: hex('#557f3c'), stone: hex('#a09f92'),
  gold: hex('#e5bd3f'), wall: hex('#8b7a64'), floor: hex('#bfa27a'), bridge: hex('#8e6238'),
  marsh: hex('#5d8f74'), marsh2: hex('#76a88a'),
};

function hash2(x, y) { let h = (x * 374761393 + y * 668265263) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; }

function heights(map) {
  const rows = map.heightmap?.rows;
  return (x, y) => rows ? parseInt(rows[y].substr(x * 2, 2), 16) / 255 : 0.3;
}

/** Paint the whole map once, ports included. Returns a canvas w*P by h*P. */
export function paintTerrain(world, map, ports) {
  const W = world.w * P, H = world.h * P;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H), d = img.data;
  const hgt = heights(map);
  const land = (x, y) => x < 0 || y < 0 || x >= world.w || y >= world.h ? false : !world.sea[y * world.w + x];
  for (let ty = 0; ty < world.h; ty++) for (let tx = 0; tx < world.w; tx++) {
    const ch = world.tiles[ty][tx], isSea = world.sea[ty * world.w + tx] === 1;
    const fl = world.fromLand[ty * world.w + tx];
    const hv = hgt(tx, ty);
    for (let py = 0; py < P; py++) for (let px = 0; px < P; px++) {
      const n = hash2(tx * P + px, ty * P + py), r = (n & 255) / 255;
      let c;
      if (isSea) {
        c = ch === '-' || fl <= 1 ? COL.shallow : r < 0.5 ? COL.deep : COL.deep2;
        // Foam where the sea meets the shore.
        const edge = (px === 0 && land(tx - 1, ty)) || (px === P - 1 && land(tx + 1, ty)) || (py === 0 && land(tx, ty - 1)) || (py === P - 1 && land(tx, ty + 1));
        if (edge && r < 0.8) c = COL.foam;
        else if (fl >= 3 && r > 0.985) c = COL.shallow;
      } else if (WATER.has(ch)) c = r < 0.7 ? COL.marsh : COL.marsh2;    // reeds and shoals: too tight to sail
      else switch (ch) {
        case ':': c = r < 0.75 ? COL.sand : COL.sand2; break;
        case ',': c = r < 0.3 ? COL.ground : COL.brush; break;
        case 'T': case '&': {
          // A round canopy per tile, shaded on the south side.
          const dx = px - 3.5, dy = py - 3.2, inT = dx * dx + dy * dy < 12.5;
          c = inT ? (dy > 1.2 || r < 0.2 ? COL.forest2 : ch === '&' ? COL.thicket : COL.forest) : COL.brush;
          break;
        }
        case '*': c = r < 0.6 ? COL.stone : COL.ground; break;
        case '$': c = r < 0.25 ? COL.gold : COL.stone; break;
        case '#': c = (py % 4 === 3 || (px + (py >> 2) * 2) % 4 === 0) ? COL.forest2 : COL.wall; break;
        case '_': c = COL.floor; break;
        case 'H': c = py % 2 ? COL.bridge : COL.wall; break;
        default: c = r < 0.08 ? COL.brush : COL.ground;
      }
      let [R, G, B] = c;
      if (!isSea && !WATER.has(ch)) { const k = 0.82 + hv * 0.45 + (r - 0.5) * 0.06; R *= k; G *= k; B *= k; }
      const i = ((ty * P + py) * W + tx * P + px) * 4;
      d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  for (const p of ports) paintPort(ctx, world, p);
  return cv;
}

function paintPort(ctx, world, p) {
  const dx = Math.floor(p.x), dy = Math.floor(p.y);
  const vx = p.qx - dx, vy = p.qy - dy;          // from the dock toward land
  // Jetty: planks from the quay out over the dock tile.
  ctx.fillStyle = '#7a5230';
  const jx = dx * P + 4 - (vx ? 0 : 1), jy = dy * P + 4 - (vy ? 0 : 1);
  if (vx) ctx.fillRect(Math.min(jx, p.qx * P + 4), jy, Math.abs(p.qx * P + 4 - jx) + 1, 3);
  else ctx.fillRect(jx, Math.min(jy, p.qy * P + 4), 3, Math.abs(p.qy * P + 4 - jy) + 1);
  ctx.fillStyle = '#4e3420';
  for (let k = 0; k < 3; k++) ctx.fillRect(dx * P + 1 + k * 3, dy * P + 6, 1, 2);
  // A house on the quay, and a second one behind it.
  const hx = p.qx * P + vx * 4 - 3, hy = p.qy * P + vy * 4 - 2;
  for (const [ox, oy, s] of [[vx * 7 + vy * 5, vy * 7 + vx * 5, 0.8], [0, 0, 1]]) {
    const x = hx + ox, y = hy + oy, w = Math.round(9 * s), h = Math.round(6 * s);
    ctx.fillStyle = '#efe2c4'; ctx.fillRect(x, y + 3, w, h);
    ctx.fillStyle = PORT_ROOF[p.id]; ctx.fillRect(x - 1, y, w + 2, 4);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - 1, y + 3, w + 2, 1);
    ctx.fillStyle = '#3d2a1a'; ctx.fillRect(x + (w >> 1) - 1, y + h, 2, 3);
  }
  // Flag pole on the jetty end.
  ctx.fillStyle = '#3d2a1a'; ctx.fillRect(dx * P + 6, dy * P - 3, 1, 7);
  ctx.fillStyle = PORT_ROOF[p.id]; ctx.fillRect(dx * P + 7, dy * P - 3, 3, 2);
}

/** The renderer for the live game. */
export function createRenderer(canvas, game, map, opts = {}) {
  const ctx = canvas.getContext('2d');
  const terrain = paintTerrain(game.world, map, game.state.ports);
  const buf = document.createElement('canvas'), bx = buf.getContext('2d');
  const cam = { x: game.state.boat.x, y: game.state.boat.y };
  const wake = [], sparks = [];
  let scale = 4, shake = 0, lastT = 0;
  const reduced = () => opts.reducedMotion?.() ?? false;

  function resize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cw = canvas.clientWidth || 640, ch = canvas.clientHeight || 360;
    const devW = Math.round(cw * dpr), devH = Math.round(ch * dpr);
    if (canvas.width !== devW || canvas.height !== devH) { canvas.width = devW; canvas.height = devH; }
    const tilesAcross = Math.max(15, Math.min(34, cw / 38));
    scale = Math.max(1, Math.round(devW / (tilesAcross * P)));
    buf.width = Math.ceil(devW / scale) + 2; buf.height = Math.ceil(devH / scale) + 2;
  }

  function burst(x, y, color, n = 10) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 0.5 + Math.random() * 1.5; sparks.push({ x, y, vx: Math.sin(a) * v, vy: Math.cos(a) * v, life: 0.7, color }); } }
  function onEvent(e) {
    const b = game.state.boat;
    if (e.t === 'bump' && !reduced()) shake = 0.35;
    if (e.t === 'crate') burst(e.x, e.y, '#f6d34a', 14);
    if (e.t === 'robbed') burst(b.x, b.y, '#d9473a', 18);
  }

  function frame(t) {
    const dt = Math.max(0, Math.min(0.05, (t - lastT) / 1000 || 0)); lastT = Math.max(lastT, t);
    resize();
    const s = game.state, b = s.boat;
    // Camera leads the bow a little.
    const lead = reduced() ? 0 : Math.min(3, Math.abs(b.speed)) * 0.9;
    const tx = b.x + Math.sin(b.heading) * lead, ty = b.y - Math.cos(b.heading) * lead;
    const k = reduced() ? 1 : 1 - Math.exp(-dt * 3);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    const vw = buf.width / P, vh = buf.height / P;
    cam.x = Math.max(vw / 2, Math.min(game.world.w - vw / 2, cam.x));
    cam.y = Math.max(vh / 2, Math.min(game.world.h - vh / 2, cam.y));
    let ox = Math.round(cam.x * P - buf.width / 2), oy = Math.round(cam.y * P - buf.height / 2);
    if (shake > 0) { shake -= dt; ox += Math.round((Math.random() - 0.5) * 3); oy += Math.round((Math.random() - 0.5) * 3); }
    const sx = x => x * P - ox, sy = y => y * P - oy;

    bx.imageSmoothingEnabled = false;
    bx.fillStyle = '#1a4b6a'; bx.fillRect(0, 0, buf.width, buf.height);
    bx.drawImage(terrain, -ox, -oy);
    waves(bx, game.world, ox, oy, t / 1000, reduced());

    // Wake.
    if (s.docked === null && Math.abs(b.speed) > 0.4 && !reduced()) {
      wake.push({ x: b.x - Math.sin(b.heading) * 0.55, y: b.y + Math.cos(b.heading) * 0.55, life: 1.6 });
    }
    for (let i = wake.length - 1; i >= 0; i--) { const w = wake[i]; w.life -= dt; if (w.life <= 0) { wake.splice(i, 1); continue; } bx.fillStyle = `rgba(220,240,240,${w.life * 0.35})`; const r = (1.6 - w.life) * 1.5; bx.fillRect(Math.round(sx(w.x) - r), Math.round(sy(w.y)), Math.max(1, Math.round(r * 2)), 1); }

    // Crates of cheese, bobbing.
    for (const c of s.crates) {
      if (c.gone > 0) continue;
      const x = Math.round(sx(c.x)), y = Math.round(sy(c.y) + (reduced() ? 0 : Math.sin(t / 400 + c.x) * 0.8));
      if (x < -8 || y < -8 || x > buf.width + 8 || y > buf.height + 8) continue;
      bx.fillStyle = '#c99a2e'; bx.fillRect(x - 3, y - 1, 6, 3);
      bx.fillStyle = '#f6d34a'; bx.fillRect(x - 3, y - 2, 5, 2); bx.fillRect(x - 2, y - 3, 3, 1);
      bx.fillStyle = '#b07d1c'; bx.fillRect(x - 1, y - 1, 1, 1); bx.fillRect(x + 1, y, 1, 1);
    }

    // The pirate, with her sight ring when your hold is worth robbing.
    const p = s.pirate;
    if (cargo(s) >= 2 && Math.hypot(p.x - b.x, p.y - b.y) < PIRATE_SIGHT + 8) {
      bx.strokeStyle = p.chasing ? 'rgba(230,70,60,.7)' : 'rgba(230,70,60,.28)'; bx.lineWidth = 1;
      bx.beginPath(); bx.arc(sx(p.x), sy(p.y), PIRATE_SIGHT * P, 0, 6.283); bx.stroke();
    }
    drawShip(bx, sx(p.x), sy(p.y), p.heading, p.sail ?? 1, s.wind.from, { hull: '#2b2230', trim: '#5a3a3a', sail: '#7e2a2a', flag: '#111', skull: true });
    drawShip(bx, sx(b.x), sy(b.y), b.heading, b.sail, s.wind.from, { hull: '#8a5a32', trim: '#c79a5b', sail: '#f3ead2', flag: '#e7b93a', mouse: true }, s.docked !== null);

    for (let i = sparks.length - 1; i >= 0; i--) { const q = sparks[i]; q.life -= dt; if (q.life <= 0) { sparks.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; bx.fillStyle = q.color; bx.fillRect(Math.round(sx(q.x)), Math.round(sy(q.y)), 1, 1); }

    // Scale up.
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, buf.width * scale, buf.height * scale);

    // Labels and markers at full resolution.
    const dpr = canvas.width / (canvas.clientWidth || canvas.width);
    const fs = Math.round(13 * dpr);
    ctx.font = `700 ${fs}px "Trebuchet MS", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const toScreen = (x, y) => [sx(x) * scale, sy(y) * scale];
    for (const port of s.ports) {
      const [X, Y] = toScreen(port.x, port.y - 1.6);
      const inside = X > 0 && Y > 0 && X < canvas.width && Y < canvas.height;
      if (inside) label(ctx, port.name, X, Y, fs, PORT_ROOF[port.id]);
      else if (opts.markers !== false) edgeMarker(ctx, port, X, Y, fs, canvas, b);
    }
    if (s.docked === null && dockable(game)) {
      const [X, Y] = toScreen(b.x, b.y + 1.4);
      label(ctx, opts.dockHint || 'E / Space: tie up', X, Y, fs, '#2e7d4f');
    }
    if (opts.waypoint != null) {
      const wp = s.ports[opts.waypoint()];
      if (wp) { const [X, Y] = toScreen(wp.x, wp.y); ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(X, Y, (14 + Math.sin(t / 300) * 2) * dpr, 0, 6.283); ctx.stroke(); }
    }
  }

  function label(c, text, X, Y, fs, color) {
    const w = c.measureText(text).width + fs;
    c.fillStyle = 'rgba(20,24,30,.78)'; roundRect(c, X - w / 2, Y - fs * 0.8, w, fs * 1.6, fs * 0.4); c.fill();
    c.fillStyle = color; c.fillRect(X - w / 2 + fs * 0.3, Y - fs * 0.25, fs * 0.25, fs * 0.5);
    c.fillStyle = '#fff6e2'; c.fillText(text, X + fs * 0.15, Y + 1);
  }
  function edgeMarker(c, port, X, Y, fs, cv, b) {
    const cx = cv.width / 2, cy = cv.height / 2, ang = Math.atan2(Y - cy, X - cx);
    const pad = fs * 2.2, hw = cx - pad, hh = cy - pad;
    const t = Math.min(hw / Math.abs(Math.cos(ang) || 1e-6), hh / Math.abs(Math.sin(ang) || 1e-6));
    const mx = cx + Math.cos(ang) * t, my = Math.max(cy + Math.sin(ang) * t, fs * 9);   // stay below the HUD
    c.save(); c.translate(mx, my); c.rotate(ang);
    c.fillStyle = PORT_ROOF[port.id]; c.beginPath(); c.moveTo(fs * 0.9, 0); c.lineTo(-fs * 0.3, -fs * 0.55); c.lineTo(-fs * 0.3, fs * 0.55); c.closePath(); c.fill();
    c.restore();
    const dist = Math.round(Math.hypot(port.x - b.x, port.y - b.y));
    c.font = `600 ${Math.round(fs * 0.85)}px "Trebuchet MS", system-ui, sans-serif`;
    const lx = mx - Math.cos(ang) * fs * 1.6, ly = my - Math.sin(ang) * fs * 1.6;
    c.fillStyle = 'rgba(20,24,30,.7)'; const text = `${port.name} ${dist}`; const w = c.measureText(text).width + fs * 0.6;
    roundRect(c, lx - w / 2, ly - fs * 0.6, w, fs * 1.2, fs * 0.3); c.fill();
    c.fillStyle = '#fff6e2'; c.fillText(text, lx, ly + 1);
    c.font = `700 ${fs}px "Trebuchet MS", system-ui, sans-serif`;
  }

  return { frame, onEvent, resize, terrain, get scale() { return scale; } };
}

function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

function waves(c, world, ox, oy, t, reduced) {
  if (reduced) return;
  const x0 = Math.max(0, Math.floor(ox / P)), y0 = Math.max(0, Math.floor(oy / P));
  const x1 = Math.min(world.w - 1, Math.ceil((ox + c.canvas.width) / P)), y1 = Math.min(world.h - 1, Math.ceil((oy + c.canvas.height) / P));
  c.fillStyle = 'rgba(190,225,235,.55)';
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * world.w + x;
    if (!world.sea[i] || world.fromLand[i] < 2) continue;
    const h = hash2(x, y), ph = (t * 0.7 + (h & 1023) / 256) % 4;
    if (ph > 1.2) continue;
    const len = ph < 0.6 ? 2 : 3;
    c.fillRect(x * P - ox + (h >> 10) % 5, y * P - oy + (h >> 14) % 7, len, 1);
  }
}

/** A small ship: hull, mast, a sail set to the wind and a flag that streams downwind. */
export function drawShip(c, x, y, heading, sail, windFrom, look, docked = false) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.rotate(heading);
  c.scale(1.35, 1.35);   // drawn a little larger than the hull's footprint, for readability
  // Hull (bow toward -y).
  c.fillStyle = 'rgba(0,0,0,.22)'; hullPath(c, 1, 1); c.fill();
  c.fillStyle = look.hull; hullPath(c, 0, 0); c.fill();
  c.fillStyle = look.trim; c.fillRect(-1.5, -1, 3, 4);
  if (look.mouse) {
    // The captain at the tiller: grey with pink ears.
    c.fillStyle = '#9a9aa4'; c.fillRect(-1, 3, 2, 2);
    c.fillStyle = '#e9a3a8'; c.fillRect(-1.5, 2.5, 1, 1); c.fillRect(0.5, 2.5, 1, 1);
  }
  // Sail: the boom swings out away from the wind, further on a run.
  if (sail > 0.04 && !docked) {
    const rel = wrap(windFrom - heading);
    const side = rel > 0 ? -1 : 1;
    const ease = Math.min(1.35, Math.max(0.2, (Math.abs(rel) - 0.6) * 0.75));
    c.save(); c.translate(0, -1); c.rotate(side * ease);
    const len = 3 + sail * 4;
    c.fillStyle = look.sail; c.fillRect(0, 0, side * 1.6, len);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(side * 1.6, 0, side * 0.6, len);
    if (look.skull) { c.fillStyle = '#efe6d8'; c.fillRect(side * 0.4, len * 0.35, side * 0.8, 1); }
    c.restore();
  }
  c.fillStyle = '#3b2716'; c.fillRect(-0.5, -2, 1, 1);
  c.restore();
  // Flag at the masthead streams downwind (world space), so the wind is always readable.
  const fx = Math.round(x + Math.sin(heading) * 1.4), fy = Math.round(y - Math.cos(heading) * 1.4);
  const dx = -Math.sin(windFrom), dy = Math.cos(windFrom);
  c.fillStyle = look.flag;
  for (let k = 1; k <= 3; k++) c.fillRect(Math.round(fx + dx * k), Math.round(fy + dy * k - 3), 1, 1);
}

function hullPath(c, ox, oy) {
  c.beginPath();
  c.moveTo(ox, oy - 5.5);
  c.quadraticCurveTo(ox + 3, oy - 2, ox + 2.4, oy + 4.5);
  c.lineTo(ox - 2.4, oy + 4.5);
  c.quadraticCurveTo(ox - 3, oy - 2, ox, oy - 5.5);
  c.closePath();
}

/** The chart: the whole sea on one screen, with each harbour's trade. */
export function drawChart(canvas, game, terrain, waypoint) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * dpr); canvas.height = Math.round(canvas.clientHeight * dpr);
  const s = game.state, W = game.world.w, H = game.world.h;
  const k = Math.min(canvas.width / W, canvas.height / H);
  const ox = (canvas.width - W * k) / 2, oy = (canvas.height - H * k) / 2;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#e9dcbc'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 0.92; ctx.drawImage(terrain, ox, oy, W * k, H * k); ctx.globalAlpha = 1;
  const fs = Math.round(12 * dpr);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const hits = [];
  for (const p of s.ports) {
    const X = ox + p.x * k, Y = oy + p.y * k;
    ctx.fillStyle = PORT_ROOF[p.id]; ctx.beginPath(); ctx.arc(X, Y, 5 * dpr, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * dpr; ctx.stroke();
    if (waypoint === p.id) { ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = 3 * dpr; ctx.beginPath(); ctx.arc(X, Y, 10 * dpr, 0, 6.283); ctx.stroke(); }
    const tr = TRADE[p.id];
    const lines = [p.name, tr.makes.length ? 'makes ' + tr.makes.map(g => GOOD_NAMES[g]).join(', ') : 'makes nothing', 'wants ' + tr.wants.map(g => GOOD_NAMES[g]).join(', ')];
    if (p.id === 5) lines.push('sells the Golden Wheel');
    if (p.id === 0) lines.push('shipwright · home');
    const ly = Y + (Y > canvas.height * 0.6 ? -1 : 1) * (fs * (lines.length * 0.6 + 1.2));
    ctx.font = `600 ${fs}px "Trebuchet MS", system-ui, sans-serif`;
    const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + fs;
    const lx = Math.max(w / 2 + 4, Math.min(canvas.width - w / 2 - 4, X));
    ctx.fillStyle = 'rgba(30,26,22,.84)'; roundRect(ctx, lx - w / 2, ly - lines.length * fs * 0.62, w, lines.length * fs * 1.24, fs * 0.35); ctx.fill();
    lines.forEach((l, i) => { ctx.font = `${i ? 400 : 700} ${fs}px "Trebuchet MS", system-ui, sans-serif`; ctx.fillStyle = i ? '#f1e6cf' : '#fff'; ctx.fillText(l, lx, ly + (i - (lines.length - 1) / 2) * fs * 1.2); });
    hits.push({ id: p.id, X: X / dpr, Y: Y / dpr });
  }
  const b = s.boat;
  drawShipMarker(ctx, ox + b.x * k, oy + b.y * k, b.heading, '#ffe28a', dpr);
  drawShipMarker(ctx, ox + s.pirate.x * k, oy + s.pirate.y * k, s.pirate.heading, '#c0392b', dpr);
  return hits;
}

function drawShipMarker(c, X, Y, h, color, dpr) {
  c.save(); c.translate(X, Y); c.rotate(h);
  c.fillStyle = color; c.strokeStyle = '#1b1b1b'; c.lineWidth = 1.5 * dpr;
  c.beginPath(); c.moveTo(0, -8 * dpr); c.lineTo(5 * dpr, 6 * dpr); c.lineTo(-5 * dpr, 6 * dpr); c.closePath(); c.fill(); c.stroke();
  c.restore();
}
