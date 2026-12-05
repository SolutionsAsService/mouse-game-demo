# Brine & Brie

A ten-minute browser game. You are a mouse with a boat and 20 cheese: buy goods where they are cheap, sell them where they are wanted, outrun the cats of *Whisker's Revenge*, and save 150 cheese for the Golden Wheel at Old Wharf.

Play: <https://mouse-game-demo.shadw.app/>

A demo game on the SHADW stack:

- **Terrain** generated the sea: one chunk of its `open_sea` world (`world/`, locked by content hash).
- **Forge** runs the tests (`shadw game test`).
- **Shadw** serves the site as static files.

This is the public mirror of the deployable game. Its rules and plans for a bigger version live in Brine Shipwright, the larger mouse sailing game.

## Layout

| Path | What it is |
|---|---|
| `site/` | The deployed site: `index`, `play`, `guide`, `about`, `404`, with the game in `site/js/` |
| `site/js/world.js` | The sea read from the Terrain map: sea mask, harbour placement, flow fields |
| `site/js/sim.js` | The rules: a deterministic fixed 60 Hz step; same seed and inputs, same voyage |
| `site/js/bot.js` | A captain that plays with player inputs; the solvability oracle and the home-page attract mode |
| `site/js/render.js`, `audio.js`, `main.js` | Pixel-art renderer, synthesised sound, input/HUD/harbour UI |
| `shadw.game.json` | SHADW game manifest: world generator, test command, deploy folder |
| `world/` | Terrain output: map, preview SVG, lock file |
| `_src/tests/` | Checks shared by `node --test` and Forge; debugging tools |
| `_src/tools/pages.mjs` | Writes the static pages with one shared header and footer |

No dependencies and no build step. The site folder is what ships.

## Run it

```powershell
python -m http.server 4327 --directory site
```

Open <http://localhost:4327/>. Test parameters:

- `play.html?autostart=1&seed=3`
- `?bot=1&speed=20` watches the bot play

## Test

```powershell
node --test _src/tests/game.test.mjs
```

Under SHADW Forge, from a `shadw-gamesuite` checkout:

```powershell
node src/cli.ts game test --dir ../mouse-game
```

The checks cover the following:

- the sea matches the locked Terrain map
- every harbour can reach every other
- a buy-and-sell round trip can never make a profit
- a replay gives the same hash
- a save restores exactly
- the bot wins on three seeds
- every page has the favicon and relative links that resolve

## Regenerate

- **World:** `node src/cli.ts game world --dir ../mouse-game` from `shadw-gamesuite`, then copy `world/brine-and-brie.map.json` to `site/world/sea.json` and re-run the tests.
- **Pages:** `node _src/tools/pages.mjs`.

## Deploy

The repo root uses the static format:

- `index.html` redirects to `site/`
- `vercel.json` sets `framework: null`, no install or build, `outputDirectory: "site"`, `cleanUrls` and `fluid`
- `site/vercel.json` sets `outputDirectory: "."`

It deploys on Shadw or Vercel whether the root directory is blank or `site`. There is no root `package.json`, so no framework is detected.

Game design log: `VISION.md`, `GDADA-LOG.md`.
