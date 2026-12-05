// The play page: input, the fixed-step loop, the HUD, the harbour panel, the chart and saving.
import { newGame, step, DT, GOODS, GOOD_NAMES, TRADE, UPGRADES, WHEEL_PRICE, ask, bid, capacity, cargo, hullMax, dockable, dock, buy, sell, upgrade, repair, repairCost, buyWheel, serialize, restore, wrap } from './sim.js';
import { createRenderer, drawChart } from './render.js';
import { createAudio } from './audio.js';
import { createBot } from './bot.js';

const SAVE = 'brine-brie-save-v1';
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SPEED = Math.min(30, Math.max(1, Number(params.get('speed')) || 1));   // test runs only
const touchUI = matchMedia('(pointer: coarse)').matches;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const map = await fetch('world/sea.json').then(r => r.json());
const audio = createAudio();
if (touchUI) $('castoff').textContent = 'Cast off';
let game = null, renderer = null, bot = null;
let running = false, paused = false, chartOpen = false, panelOpen = false;
let acc = 0, last = 0, saveTimer = 0;
let waypoint = null;
const flags = { steered: false, sold: false, sailed: false };
const keys = new Set();
const tapSteps = new Map();   // a tap holds its key for a fixed number of sim steps
const held = k => keys.has(k) || (tapSteps.get(k) ?? 0) > 0;
const touch = { steer: 0, sail: 0 };
const frameMs = [];
window.__game = () => game;
window.__frames = () => { const a = frameMs.splice(0).sort((x, y) => x - y); return { n: a.length, p50: a[a.length >> 1], p95: a[Math.floor(a.length * 0.95)], max: a.at(-1) }; };   // for the browser checks in _src/tests

// ------------------------------------------------------------------ start

function begin(g, fresh) {
  game = g;
  bot = params.has('bot') ? createBot(game) : null;
  renderer = createRenderer($('sea'), game, map, { reducedMotion, waypoint: () => waypoint, dockHint: touchUI ? 'Tap Tie up' : 'E / Space: tie up' });
  let savedFlags = null; try { savedFlags = JSON.parse(localStorage.getItem(SAVE + '-flags')); } catch { /* none */ }
  Object.assign(flags, fresh || !savedFlags ? { steered: false, sold: false, sailed: false } : savedFlags);
  waypoint = null;
  $('title').hidden = true; $('win').hidden = true;
  document.body.classList.add('playing');
  running = true; paused = false;
  if (game.state.docked !== null) openPanel(); else closePanel();
  hud();
  if (!panelOpen) $('sea').focus({ preventScroll: true });
}

function newVoyage() {
  const seed = params.has('seed') ? Number(params.get('seed')) : (Math.random() * 1e9) >>> 0;
  localStorage.removeItem(SAVE); localStorage.removeItem(SAVE + '-flags');
  begin(newGame(map, seed), true);
}

function continueVoyage() {
  try { begin(restore(map, localStorage.getItem(SAVE)), false); }
  catch { localStorage.removeItem(SAVE); newVoyage(); }
}

const saved = localStorage.getItem(SAVE);
if (saved) { $('continue').hidden = false; $('continue').addEventListener('click', () => { audio.start(); continueVoyage(); }); }
$('newgame').addEventListener('click', () => { audio.start(); newVoyage(); });
$('again').addEventListener('click', () => { audio.start(); newVoyage(); });
(saved ? $('continue') : $('newgame')).focus();
performance.mark('ready');   // the title screen takes input from here

// ------------------------------------------------------------------ input

const STEER_L = ['ArrowLeft', 'KeyA'], STEER_R = ['ArrowRight', 'KeyD'], SAIL_UP = ['ArrowUp', 'KeyW'], SAIL_DN = ['ArrowDown', 'KeyS'];
addEventListener('keydown', e => {
  audio.start();
  if (!running) return;
  if (e.target.closest?.('button, a, input') && (e.code === 'Space' || e.code === 'Enter')) return;
  const k = e.code;
  if (k === 'KeyM') { toggleChart(); e.preventDefault(); return; }
  if (k === 'Escape' || k === 'KeyP') { if (chartOpen) toggleChart(); else togglePause(); e.preventDefault(); return; }
  if (chartOpen && /^Digit[1-6]$/.test(k)) { setWaypoint(Number(k.slice(5)) - 1); return; }
  if (paused || chartOpen) return;
  if (k === 'KeyE' || k === 'Space' || k === 'Enter') { tryDock(); e.preventDefault(); return; }
  if (panelOpen && SAIL_UP.includes(k)) { castOff(); e.preventDefault(); return; }
  if ([...STEER_L, ...STEER_R, ...SAIL_UP, ...SAIL_DN].includes(k)) {
    keys.add(k); e.preventDefault();
    // A tap is a short hold, so nothing needs holding down: a quarter of the sail per tap, a nudge of the helm.
    if (!e.repeat) tapSteps.set(k, SAIL_UP.includes(k) || SAIL_DN.includes(k) ? 18 : 10);
  }
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused && !panelOpen) togglePause(true); });

for (const btn of document.querySelectorAll('[data-hold]')) {
  const [kind, val] = btn.dataset.hold.split(':');
  const on = e => { e.preventDefault(); audio.start(); touch[kind] = Number(val); btn.classList.add('down'); btn.setPointerCapture?.(e.pointerId); };
  const off = () => { if (touch[kind] === Number(val)) touch[kind] = 0; btn.classList.remove('down'); };
  btn.addEventListener('pointerdown', on); btn.addEventListener('pointerup', off); btn.addEventListener('pointercancel', off); btn.addEventListener('lostpointercapture', off);
}
$('t-dock').addEventListener('click', () => { audio.start(); tryDock(); });
$('mute').addEventListener('click', () => { audio.start(); setMute(audio.toggle()); });
$('chartBtn').addEventListener('click', toggleChart);
$('pauseBtn').addEventListener('click', () => togglePause());
$('resume').addEventListener('click', () => togglePause(false));
$('closeChart').addEventListener('click', toggleChart);
setMute(audio.muted);
function setMute(m) { $('mute').setAttribute('aria-pressed', String(m)); $('mute').textContent = m ? 'Sound off' : 'Sound on'; }

function readInput() {
  if (bot) return bot.inputs();
  let steer = touch.steer, sailIn = touch.sail;
  if (STEER_L.some(held)) steer -= 1;
  if (STEER_R.some(held)) steer += 1;
  if (SAIL_UP.some(held)) sailIn += 1;
  if (SAIL_DN.some(held)) sailIn -= 1;
  for (const [k, n] of tapSteps) if (n > 0) tapSteps.set(k, n - 1);
  if (steer) flags.steered = true;
  return { steer: Math.max(-1, Math.min(1, steer)), sail: Math.max(-1, Math.min(1, sailIn)) };
}

function tryDock() {
  if (!game || game.state.docked !== null) return;
  const r = dock(game);
  if (r.ok) { audio.play('dock'); toast(r.msg); openPanel(); save(); }
  else { audio.play('nope'); toast(dockable(game) ? r.msg : nearestHint()); }
}
function nearestHint() {
  const s = game.state, b = s.boat;
  const p = s.ports.reduce((a, q) => Math.hypot(q.x - b.x, q.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? q : a);
  const d = Math.hypot(p.x - b.x, p.y - b.y);
  return d > 3 ? `No dock here. ${p.name} is ${Math.round(d)} tiles away.` : 'Slow down to tie up: lower the sail (S / ↓).';
}

// ------------------------------------------------------------------ loop

function loop(t) { requestAnimationFrame(loop); tick(t); }
/** Test hook: drive n frames by hand (a hidden tab runs no animation frames). Returns frame times. */
window.__bench = (n = 60, frameMs = 1000 / 60) => { let t = last; for (let i = 0; i < n; i++) tick(t += frameMs); return window.__frames(); };
function tick(t) {
  const dt = Math.max(0, Math.min(0.1, (t - last) / 1000 || 0)); last = Math.max(last, t);
  if (!running || !game) return;
  const f0 = performance.now();
  if (!paused && !chartOpen) {
    acc += dt * SPEED;
    while (acc >= DT) {
      const wasDocked = game.state.docked;
      step(game, panelOpen && !bot ? { steer: 0, sail: 0 } : readInput());
      if (wasDocked !== null && game.state.docked === null) { closePanel(); flags.sailed = true; audio.play('sail'); }
      drain();
      acc -= DT;
      if (game.state.won) break;
    }
    saveTimer += dt;
    if (saveTimer > 5) { saveTimer = 0; save(); }
  }
  renderer.frame(t);
  audio.sea(game.state.docked === null ? game.state.boat.speed : 0);
  hud();
  frameMs.push(performance.now() - f0);
  if (game.state.won && $('win').hidden) showWin();
}
requestAnimationFrame(loop);

function drain() {
  const s = game.state;
  for (const e of s.events) {
    renderer.onEvent(e);
    if (e.t === 'bump') { audio.play('bump'); toast('Rocks! The hull takes a knock.', 'bad'); }
    if (e.t === 'towed') { audio.play('robbed'); toast(`Hull stove in: towed home to Briehaven${e.lost ? `, ${e.lost} cargo lost` : ''}.`, 'bad'); openPanel(); }
    if (e.t === 'crate') { audio.play('crate'); toast('+3 cheese from a floating crate.', 'good'); }
    if (e.t === 'pirate') { audio.play('pirate'); toast("Whisker's Revenge has seen your cargo! Run for any harbour.", 'bad'); }
    if (e.t === 'escaped') { audio.play('escaped'); toast('You shook off the cats.', 'good'); }
    if (e.t === 'robbed') { audio.play('robbed'); toast(`Boarded! The cats took ${e.took} cargo.`, 'bad'); }
  }
  s.events.length = 0;
}

function save() { if (game && !game.state.won && !bot) try { localStorage.setItem(SAVE, serialize(game)); localStorage.setItem(SAVE + '-flags', JSON.stringify(flags)); } catch { /* storage full or blocked */ } }

// ------------------------------------------------------------------ HUD

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function hud() {
  const s = game.state, b = s.boat;
  $('cheese').textContent = s.cheese;
  $('goalbar').style.width = Math.min(100, s.cheese / WHEEL_PRICE * 100) + '%';
  $('goal').setAttribute('aria-valuenow', String(s.cheese));
  $('hold').textContent = `${cargo(s)}/${capacity(s)}`;
  $('hullbar').style.width = (b.hull / hullMax(s) * 100) + '%';
  $('hullbar').classList.toggle('low', b.hull / hullMax(s) < 0.35);
  $('hulltxt').textContent = `${b.hull}/${hullMax(s)}`;
  $('sailbar').style.width = (b.sail * 100) + '%';
  $('speed').textContent = s.docked !== null ? 'tied up' : `${Math.abs(b.speed).toFixed(1)} kn`;
  const from = s.wind.from;
  $('windarrow').style.transform = `rotate(${from + Math.PI}rad)`;
  $('windtxt').textContent = `from ${COMPASS[Math.round(((from % 6.283) + 6.283) % 6.283 / (Math.PI / 4)) % 8]}`;
  const rel = Math.abs(wrap(b.heading - from));
  const point = s.docked !== null ? '' : rel < 0.7 ? 'in irons: rowing' : rel < 1.1 ? 'close-hauled' : rel < 2.1 ? 'beam reach: fastest' : 'running';
  $('pointtxt').textContent = point;
  $('objective').textContent = objective();
  const can = s.docked === null && !!dockable(game);
  $('t-dock').disabled = !can; $('t-dock').classList.toggle('ready', can);
}

function objective() {
  const s = game.state;
  if (s.pirate.chasing) return "The cats are chasing you! Any harbour is safe water.";
  if (s.cheese >= WHEEL_PRICE) return s.docked === 5 ? 'Buy the Golden Wheel!' : `You can afford the Golden Wheel. Sail to Old Wharf (top right on the chart${touchUI ? '' : ', M'}).`;
  if (!flags.sold) {
    if (s.docked === 0 && cargo(s) === 0) return 'Briehaven makes Timber and Grain cheaply. Buy a few, then cast off.';
    if (s.docked !== null && cargo(s) > 0 && !flags.sailed) return touchUI ? 'Cast off, then hold ▲ to raise the sail. Chart shows the harbours.' : 'Cast off: W or ↑ raises the sail. Press M for the chart.';
    if (s.docked === null && !flags.steered) return `Steer with ${touchUI ? '⟲ ⟳' : 'A/D or ←/→'}. The flag streams downwind: you cannot sail straight into the wind.`;
    if (cargo(s) > 0) return `Sell your cargo where it is wanted. ${wantedHint()} Slow down beside a dock and ${touchUI ? 'tap Tie up' : 'press E'}.`;
  }
  return `Trade your way to ${WHEEL_PRICE} cheese, then buy the Golden Wheel at Old Wharf. Upgrades at Briehaven help.`;
}
function wantedHint() {
  const s = game.state, g = GOODS.find(g => s.hold[g] > 0);
  const who = s.ports.filter(p => TRADE[p.id].wants.includes(g)).map(p => p.name);
  return who.length ? `${who.join(' and ')} want${who.length > 1 ? '' : 's'} ${GOOD_NAMES[g]}.` : '';
}

let toastTimer = 0;
function toast(msg, kind = '') {
  const el = $('toast');
  el.textContent = msg; el.className = 'toast show ' + kind;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ------------------------------------------------------------------ harbour

function openPanel() {
  if (bot) return;
  panelOpen = true; keys.clear();
  $('port').hidden = false; renderPanel();
  $('port').querySelector('button:not([disabled])')?.focus({ preventScroll: true });
}
function closePanel() { panelOpen = false; $('port').hidden = true; $('sea').focus({ preventScroll: true }); }
function castOff() { if (game.state.docked === null) return; step(game, { sail: 1 }); closePanel(); flags.sailed = true; audio.play('sail'); }

function renderPanel() {
  const s = game.state, p = s.ports[s.docked];
  if (!p) return;
  const tr = TRADE[p.id];
  $('portname').textContent = p.name;
  $('porttip').textContent = objective();
  $('porttrade').textContent = `${tr.makes.length ? 'Makes ' + tr.makes.map(g => GOOD_NAMES[g]).join(' and ') + ' (cheap here). ' : 'Makes nothing; buys from the islands. '}Wants ${tr.wants.map(g => GOOD_NAMES[g]).join(', ')} (pays well).`;
  $('portstats').textContent = `${s.cheese} cheese · hold ${cargo(s)}/${capacity(s)} · hull ${s.boat.hull}/${hullMax(s)}`;
  const rows = GOODS.map((g, i) => {
    const m = p.market[g], a = ask(m), bd = bid(m);
    const tag = tr.makes.includes(g) ? '<span class="tag cheap">cheap here</span>' : tr.wants.includes(g) ? '<span class="tag dear">wanted here</span>' : '';
    const canBuy = s.cheese >= a && cargo(s) < capacity(s) && m.stock > 0;
    return `<tr><th scope="row"><span class="good g-${g}" aria-hidden="true"></span>${GOOD_NAMES[g]} ${tag}</th>
      <td class="col-stock">${m.stock}</td><td>${a}</td><td>${bd}</td><td>${s.hold[g]}</td>
      <td class="acts"><button data-buy="${g}" ${canBuy ? '' : 'disabled'} aria-label="Buy one ${GOOD_NAMES[g]} for ${a} cheese">Buy</button>
      <button data-sell="${g}" ${s.hold[g] ? '' : 'disabled'} aria-label="Sell one ${GOOD_NAMES[g]} for ${bd} cheese">Sell</button>
      <button data-sellall="${g}" ${s.hold[g] > 1 ? '' : 'disabled'} aria-label="Sell all ${GOOD_NAMES[g]}">All</button></td></tr>`;
  }).join('');
  $('market').innerHTML = rows;
  const svc = [];
  const rc = repairCost(s);
  svc.push(`<button data-act="repair" ${rc && s.cheese >= rc ? '' : 'disabled'}>${rc ? `Repair hull: ${rc} cheese` : 'Hull is sound'}</button>`);
  if (p.id === 0) for (const k of Object.keys(UPGRADES)) {
    const u = UPGRADES[k], lvl = s.upgrades[k], max = lvl >= u.cost.length;
    const what = k === 'hold' ? `hold ${u.levels[lvl]} → ${u.levels[lvl + 1]}` : k === 'sail' ? `speed ×${u.levels[lvl]} → ×${u.levels[lvl + 1]}` : `hull ${u.levels[lvl]} → ${u.levels[lvl + 1]}`;
    svc.push(`<button data-up="${k}" ${!max && s.cheese >= u.cost[lvl] ? '' : 'disabled'}>${max ? `${u.name}: best fitted` : `${u.name} (${what}): ${u.cost[lvl]} cheese`}</button>`);
  }
  if (p.id === 5) svc.push(`<button class="wheel" data-act="wheel" ${s.cheese >= WHEEL_PRICE ? '' : 'disabled'}>Buy the Golden Wheel: ${WHEEL_PRICE} cheese</button>`);
  $('services').innerHTML = svc.join('');
  $('services').previousElementSibling.textContent = p.id === 0 ? 'Shipwright' : p.id === 5 ? 'The Old World market' : 'Harbour';
}

$('port').addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t || !game) return;
  const focusKey = [...t.attributes].find(a => a.name.startsWith('data-'))?.name;
  const focusVal = focusKey ? t.getAttribute(focusKey) : null;
  let r = null;
  if (t.dataset.buy) { r = buy(game, t.dataset.buy); if (r.ok) audio.play('buy'); }
  else if (t.dataset.sell) { r = sell(game, t.dataset.sell); if (r.ok) { audio.play('coin'); flags.sold = true; } }
  else if (t.dataset.sellall) { let n = 0, sum = 0; while (game.state.hold[t.dataset.sellall] > 0) { const x = sell(game, t.dataset.sellall); if (!x.ok) break; n++; sum += x.price; } r = { ok: n > 0, msg: `Sold ${n} for ${sum} cheese.` }; if (n) { audio.play('coin'); flags.sold = true; } }
  else if (t.dataset.up) { r = upgrade(game, t.dataset.up); if (r.ok) audio.play('crate'); }
  else if (t.dataset.act === 'repair') { r = repair(game); if (r.ok) audio.play('buy'); }
  else if (t.dataset.act === 'wheel') { r = buyWheel(game); }
  else if (t.id === 'castoff') { castOff(); return; }
  if (r) { if (!r.ok) audio.play('nope'); $('portmsg').textContent = r.msg; }
  renderPanel(); save();
  // Keep focus on the same control after the table re-renders, for keyboard players.
  const again = focusKey && $('port').querySelector(`[${focusKey}="${CSS.escape(focusVal)}"]`);
  (again && !again.disabled ? again : $('castoff')).focus({ preventScroll: true });
});

// ------------------------------------------------------------------ chart, pause, win

function toggleChart() {
  if (!running) return;
  chartOpen = !chartOpen;
  $('chart').hidden = !chartOpen;
  if (chartOpen) { keys.clear(); paintChart(); $('closeChart').focus({ preventScroll: true }); }
  else if (panelOpen) $('castoff').focus({ preventScroll: true }); else $('sea').focus({ preventScroll: true });
}
let chartHits = [];
function paintChart() { chartHits = drawChart($('chartcv'), game, renderer.terrain, waypoint); }
function setWaypoint(id) { waypoint = waypoint === id ? null : id; paintChart(); toast(waypoint === null ? 'Waypoint cleared.' : `Waypoint: ${game.state.ports[id].name}.`); }
$('chartcv').addEventListener('click', e => {
  const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const hit = chartHits.find(h => Math.hypot(h.X - x, h.Y - y) < 22);
  if (hit) setWaypoint(hit.id);
});
addEventListener('resize', () => { if (chartOpen) paintChart(); });

function togglePause(force) {
  paused = force ?? !paused;
  $('pause').hidden = !paused;
  if (paused) { keys.clear(); $('resume').focus({ preventScroll: true }); save(); } else $('sea').focus({ preventScroll: true });
}

function showWin() {
  const s = game.state;
  localStorage.removeItem(SAVE); localStorage.removeItem(SAVE + '-flags');
  audio.play('win');
  closePanel();
  const mm = Math.floor(s.wonAt / 60), ss = String(Math.floor(s.wonAt % 60)).padStart(2, '0');
  $('winstats').innerHTML = `<li><b>${mm}:${ss}</b> sailing time</li><li><b>${s.stats.trades}</b> trades</li><li><b>${s.stats.crates}</b> crates fished up</li><li><b>${Math.round(s.stats.distance)}</b> tiles sailed</li><li><b>${s.stats.robbed}</b> cargo lost to cats</li>`;
  $('win').hidden = false;
  $('again').focus({ preventScroll: true });
}

// Last, so every constant above exists before a test run starts the game.
if (params.has('autostart') || params.has('bot')) newVoyage();
