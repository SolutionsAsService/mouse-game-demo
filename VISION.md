# Brine & Brie (browser demo): vision

The contract this game is judged against. `owner` lines are the person's own words; `inferred` lines are conclusions drawn from them.

## In their words

> "pause that version of the mouse game-- firstr i want to make this browser one operation and deployable to shadwas demo game running on shawd stack completly -- fix repo impove game posih everything with gdada" (owner, 2026-12-05)

> "rebuild this one form scracth as much simpler transefr all those rules and evthing to that olther mouse game one wil be the cmplex slow one -- also need public mirror od deployabel one https://github.com/SolutionsAsService/mouse-game-demo -- intall and test schadw mcp for deployment" (owner, 2026-12-05)

> "okay this simpler one is aweosem thats B plus dada run very good but moveemnt is very shaky needs to be much muc smoother repo map with more open sea to palces ita  great A idea just need execution" (owner, 2026-12-05)

## What it is

A small, complete browser game. A mouse sails a boat between six harbours, buys goods where they are cheap, sells where they are wanted, and saves 150 cheese for the Golden Wheel. A voyage takes about ten minutes.

## Must-haves

| # | Must-have | Source | Status |
|---|---|---|---|
| 1 | Rebuilt from scratch and much simpler than the old multiplayer version | owner | Built: one static site, one deterministic sim, no server |
| 2 | The old version's rules and plans go to the other mouse game (Brine Shipwright), the complex, slow one | owner | Done: `brine-shipwright/docs/mouse-game-rules/`, VISION Must-have 12 there |
| 3 | Operational and playable | owner | Built: a full voyage plays start to win in the browser; a bot wins every seed tested |
| 4 | Deployable on Shadw as a demo game | owner | Built: static root format, both `vercel.json` files, relative links, no framework markers |
| 5 | Runs on the SHADW stack completely: Terrain world, `shadw.game.json`, Forge test | owner, inferred | Built: the sea is a locked Terrain map; `shadw game test` passes 7/7 under Forge |
| 6 | Polished: the game and the site | owner | Built: pixel art from the map tiles, synthesised sound, harbour UI, chart, tutorial, five pages |
| 7 | A public mirror of the deployable game at `SolutionsAsService/mouse-game-demo` | owner | Pushed as a snapshot with the noreply author |
| 8 | The Shadw MCP installed and tested for deployment | owner | Installed and read-only tools tested; a real deploy needs the user's `SHADW_API_KEY` and their go-ahead |
| 9 | Playable by a stranger within seconds, with keyboard or touch, without holding keys | inferred | Built: title screen takes input at 85 ms; every key works as a tap |
| 10 | Movement is much, much smoother: no shake in the boat, the camera or the steering | owner | Built: interpolated 60 Hz sim, sub-pixel camera, eased rudder, coast sliding. Boat wobble at 144 Hz 2.23 → 0.17 px |
| 11 | A regenerated map with more open sea between the harbours | owner | Built: Terrain `open_sea` chunk (seed 9, chunk 2,1); sea 50% → 86%, routes 86–288 → 49–147 tiles. Straight coasts fixed in Terrain open_sea 0.2.0 |
| 12 | A better map: many islands spread over the sea, not one landmass in open water | owner | Built: picked with `gdada-map-design` (Terrain map-design search plus `terrain.spread`): seed 23, chunk 1,0, water 0.83, spread 0.6. Design grade D (0.557) → A (1.0): islands 6 → 16, largest island 92% → 22% of the land, coverage 0.69 → 1, open water 39 → 11 tiles |

## Hard limits

- No server, no accounts, no tracking. The save lives in local storage. (inferred from "deployable to shadw" as a static demo)
- Never deploy from here; the user ships. (owner rule, CLAUDE.md)

## Change log

- 2026-12-05, "rebuild this one form scracth as much simpler": the old multiplayer server game was retired. Its rules moved to Brine Shipwright, and this repo was rebuilt as a static single-player game (Must-haves 1, 2).
- 2026-12-05, "also need public mirror": Must-have 7.
- 2026-12-05, "intall and test schadw mcp for deployment": Must-have 8.
- 2026-12-05, "moveemnt is very shaky needs to be much muc smoother": Must-have 10 (smooth motion). Graded B+, "a great A idea, just needs execution".
- 2026-12-05, "repo map with more open sea to palces": Must-have 11 (regenerate the map with open sea between harbours).
- 2026-12-05, "should be more isleands spread just open sea looks sill this is liek C plus map redo imporve": Must-have 12 (many islands spread over the sea).
