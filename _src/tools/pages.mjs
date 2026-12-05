// Writes the static pages (home, guide, about, 404) with one shared header and footer.
// No dependencies: `node _src/tools/pages.mjs`. The game page, site/play.html, is written by hand.
import { writeFileSync } from 'node:fs';
import { PORT_NAMES } from '../../site/js/world.js';
import { TRADE, GOOD_NAMES, UPGRADES, WHEEL_PRICE } from '../../site/js/sim.js';

const SITE = 'https://mouse-game-demo.shadw.app/';
const ROOF = ['#c8553d', '#5b8c5a', '#d08c2e', '#7a5c99', '#3f7fa6', '#b8a04a'];
const NAV = [['index.html', 'Home'], ['play.html', 'Play'], ['guide.html', 'Guide'], ['about.html', 'About']];

function page({ file, path, title, description, body, scripts = '' }) {
  const nav = NAV.map(([href, label]) => `<a href="${href}"${href === file ? ' aria-current="page"' : ''}>${label}</a>`).join('\n    ');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${SITE}${path}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#f4ead5">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="css/site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <a class="brand" href="index.html"><img src="favicon.svg" alt="" width="34" height="34">Brine &amp; Brie</a>
  <nav aria-label="Site">
    ${nav}
  </nav>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <span>Brine &amp; Brie, a SHADW demo game by SolutionsAsService.</span>
  <nav aria-label="Footer"><a href="play.html">Play</a><a href="guide.html">Guide</a><a href="about.html">About</a><a href="about.html#privacy">Privacy</a></nav>
</footer>
${scripts}</body>
</html>
`;
}

const portList = PORT_NAMES.map((n, i) => {
  const t = TRADE[i];
  const extra = i === 0 ? ' Home port and shipwright.' : i === 5 ? ` Sells the Golden Wheel for ${WHEEL_PRICE} cheese.` : '';
  return `<li style="--c:${ROOF[i]}"><b>${n}</b>${t.makes.length ? `Makes ${t.makes.map(g => GOOD_NAMES[g]).join(' and ')}. ` : ''}Wants ${t.wants.map(g => GOOD_NAMES[g]).join(', ')}.${extra}</li>`;
}).join('\n      ');

const pages = [
  {
    file: 'index.html', path: '', title: 'Brine & Brie: a mouse trading voyage you can play in your browser',
    description: 'Sail a mouse’s boat between six harbours, buy low, sell high and save 150 cheese for the Golden Wheel. A ten-minute browser game.',
    scripts: '<script type="module" src="js/attract.js"></script>\n',
    body: `<section class="hero" aria-labelledby="h">
  <canvas id="attract" aria-hidden="true"></canvas>
  <div class="inner">
    <h1 id="h">A mouse, a boat and 20 cheese.</h1>
    <p>Trade your way across an island sea, outrun the cats of Whisker’s Revenge, and bring home the Golden Wheel.</p>
    <div class="cta"><a class="btn" href="play.html">Play now, free</a><a class="btn ghost" href="guide.html">How to play</a></div>
  </div>
</section>
<div class="wrap">
  <div class="cards">
    <div class="card"><div class="num">1</div><h3>Sail with the wind</h3><p>The flag on your mast streams downwind. Sail across the wind for speed; you cannot point straight into it, so zig-zag or row.</p></div>
    <div class="card"><div class="num">2</div><h3>Buy low, sell high</h3><p>Each harbour makes some goods cheaply and pays well for others. Every trade moves the price, so spread your cargo around.</p></div>
    <div class="card"><div class="num">3</div><h3>Win the Wheel</h3><p>Save ${WHEEL_PRICE} cheese and buy the Golden Wheel at Old Wharf. A voyage takes about ten minutes, and it saves itself.</p></div>
  </div>
</div>
<section class="band" aria-labelledby="ports-h">
  <div class="wrap">
    <h2 id="ports-h">Six harbours</h2>
    <ul class="ports">
      ${portList}
    </ul>
    <p style="margin-top:22px"><a class="btn" href="play.html">Set sail</a></p>
  </div>
</section>`,
  },
  {
    file: 'guide.html', path: 'guide', title: 'How to play Brine & Brie',
    description: 'Controls, sailing, trading, upgrades and the pirate cats: everything you need for your first voyage.',
    body: `<div class="wrap">
  <div class="page-head"><h1>How to play</h1><p class="lede">One goal: ${WHEEL_PRICE} cheese for the Golden Wheel at Old Wharf. Here is how to get there.</p></div>
  <div class="prose">
    <h2>Controls</h2>
    <table class="simple">
      <thead><tr><th scope="col">Action</th><th scope="col">Keyboard</th><th scope="col">Touch</th></tr></thead>
      <tbody>
        <tr><td>Steer</td><td><kbd>A</kbd> <kbd>D</kbd> or <kbd>←</kbd> <kbd>→</kbd></td><td>⟲ ⟳ buttons, bottom left</td></tr>
        <tr><td>Raise or lower the sail</td><td><kbd>W</kbd> <kbd>S</kbd> or <kbd>↑</kbd> <kbd>↓</kbd></td><td>▲ ▼ buttons, bottom right</td></tr>
        <tr><td>Tie up at a dock</td><td><kbd>E</kbd> or <kbd>Space</kbd></td><td>Tie up button</td></tr>
        <tr><td>Chart</td><td><kbd>M</kbd></td><td>Chart button</td></tr>
        <tr><td>Pause</td><td><kbd>Esc</kbd> or <kbd>P</kbd></td><td>Pause button</td></tr>
      </tbody>
    </table>
    <h2>Sailing</h2>
    <p>The wind blows from one side of the sea and shifts slowly. The arrow in the corner shows where it comes from, and the flag on your mast streams the way it is going.</p>
    <ul>
      <li><b>Across the wind</b> (a beam reach) is fastest.</li>
      <li><b>With the wind behind you</b> is a little slower.</li>
      <li><b>Straight into the wind</b> the sail goes slack and your crew rows, slowly. To go upwind, zig-zag at an angle to the wind.</li>
    </ul>
    <p>Hitting rocks at speed knocks the hull. If the hull breaks, you are towed home and lose your cargo. Lower the sail near the coast.</p>
    <h2>Docking</h2>
    <p>Every harbour has a jetty with a flag. Come within two tiles of it, slow down by lowering the sail, and press <kbd>E</kbd>. Raise the sail to cast off.</p>
    <h2>Trading</h2>
    <p>Each harbour makes some goods (cheap there) and wants others (they pay well). Each one you buy raises the price a little; each one you sell lowers it. Markets drift back to normal over time.</p>
    <ul class="ports" style="margin:12px 0 20px">
      ${portList}
    </ul>
    <p>Floating crates are worth ${3} cheese each. Sail over them.</p>
    <h2>The shipwright at Briehaven</h2>
    <table class="simple">
      <thead><tr><th scope="col">Upgrade</th><th scope="col">Levels</th><th scope="col">Cost</th></tr></thead>
      <tbody>
        ${Object.values(UPGRADES).map(u => `<tr><td>${u.name}</td><td>${u.levels.join(' → ')}</td><td>${u.cost.join(', then ')} cheese</td></tr>`).join('\n        ')}
      </tbody>
    </table>
    <h2>Whisker’s Revenge</h2>
    <p>A cat crew patrols the open sea. When you carry two or more goods and she sees you, she gives chase and takes half your cargo, the most valuable first. A red ring shows how far she can see. Any harbour is safe water: she will not follow within six tiles of a dock.</p>
    <p><a class="btn" href="play.html">Play now</a></p>
  </div>
</div>`,
  },
  {
    file: 'about.html', path: 'about', title: 'About Brine & Brie',
    description: 'How this small browser game was made on the SHADW stack: a Terrain-generated sea, a deterministic simulation and a bot that proves every voyage can be won.',
    body: `<div class="wrap">
  <div class="page-head"><h1>About</h1><p class="lede">A small, complete game, and a demonstration of the SHADW stack.</p></div>
  <div class="prose">
    <h2>Made on SHADW</h2>
    <ul>
      <li><b>Terrain</b> generated the sea. The map is one chunk of Terrain’s open-sea world (seed 23, chunk 1,0, 128 × 128 tiles), an archipelago of islands spread across open water, picked by Terrain’s map-design search and locked by content hash so every player sails the same sea.</li>
      <li><b>Forge</b> runs the tests: a bot captain sails a whole voyage on every build and must win, and a replay must give the same hash twice.</li>
      <li><b>Shadw</b> serves the site as plain static files. There is no server and no account.</li>
    </ul>
    <h2>How it is built</h2>
    <p>The rules are a small JavaScript simulation with a fixed 60 Hz step, so the same seed and inputs always give the same voyage. The same code runs the game, the bot on the home page and the tests. The pixel art is painted from the map tiles when the page loads, and the sound is synthesised in the browser: there are no image or audio files to download.</p>
    <h2 id="privacy">Privacy</h2>
    <p>The game stores your voyage and your sound setting in your browser’s local storage, on your device only. There are no cookies, no analytics and no tracking, and nothing is sent anywhere.</p>
    <h2>Credits</h2>
    <p>Design and code by SolutionsAsService. A bigger, slower mouse sailing game, Brine Shipwright, is in development.</p>
  </div>
</div>`,
  },
  {
    file: '404.html', path: '404', title: 'Lost at sea: Brine & Brie',
    description: 'This page is not on the chart.',
    body: `<div class="notfound wrap"><h1>Lost at sea</h1><p class="lede" style="margin:0 auto 24px">This page is not on the chart.</p><p><a class="btn" href="index.html">Back to harbour</a> <a class="btn ghost" href="play.html">Play</a></p></div>`,
  },
];

for (const p of pages) writeFileSync(new URL(`../../site/${p.file}`, import.meta.url), page(p));
writeFileSync(new URL('../../site/sitemap.xml', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', 'play', 'guide', 'about'].map(p => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}
</urlset>
`);
writeFileSync(new URL('../../site/robots.txt', import.meta.url), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
console.log('pages written');
