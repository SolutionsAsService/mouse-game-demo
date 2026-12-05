# GDADA log: Brine & Brie browser demo

Run of 2026-12-05. **Mode: Player-first.** It is a public demo that a stranger opens from a link, so the time to first fun matters more than authorial statement. **Run type: Prototype** (a rebuild from scratch, so the rules had to be built; the concept sentence is frozen). Round cap 3.

**Single-voice panel.** No critic subagents were run; one voice wrote the seats in turn, from the running build and its measurements. The panel is therefore not independent.

## 1. Traversal Plan

- **Player:** someone who clicks a link on a portfolio or Shadw showcase, has 5 to 15 minutes and may be on a phone. They may never have sailed in a game.
- **Governing criterion:** flow with a short path to it (Csikszentmihalyi, Chen). The player should be steering within 10 seconds and never stuck or lost.
- **Concept sentence (frozen):** a mouse trades cheese-priced goods between island harbours under a shifting wind to buy the Golden Wheel.
- **Hard limits:** static only (Shadw/Vercel static), no server, no accounts, no external assets or fonts; the sea comes from SHADW Terrain; Forge runs the tests.
- **Seed anchors:**
  - `player-experience/short-session-loop`
  - `mechanics/single-resource-economy`
  - `feel/wind-as-terrain`
  - `systems/solvability-by-bot`
  - dotted counterpoint: `mechanics/threat-creates-route-choice` (the pirate), set against the cozy loop.
- **Premortem R0 (how a player quits in two minutes):**
  1. They cannot work out how to move.
  2. They sail into the wind and stop dead.
  3. They get stuck on rocks or in an inlet.
  4. They do not know where to go or what to buy.
  5. The UI does not fit their phone.
  6. A route is impossible, so they can never win.
- **Initial Frontier:**

| Candidate | Reached via | From anchor | Status |
|---|---|---|---|
| Bot must win every seed | outgoing | systems/solvability-by-bot | TAKEN (M1–M3) |
| No dead stop upwind | incoming | feel/wind-as-terrain | TAKEN (M2) |
| Harbour panel teaches the trade | outgoing | single-resource-economy | TAKEN (M5) |
| Taps instead of holds | outgoing | accessibility | TAKEN (M7) |
| Phone layout | outgoing | readability | TAKEN (M6) |
| Pirate pressure tuning | dotted | threat-creates-route-choice | DEFERRED (needs human playtest; the bot is never robbed, so the cats' difficulty is unmeasured) |
| Live deploy check on Shadw | outgoing | engineering | DEFERRED (the user ships) |

## 2. Decision Records

### Move M1: Ports with sea room (KEEP-THE-RULE)
- **Anchor:** systems/solvability-by-bot → level-teaching/fair-geometry.
- **Hypothesis:** docks inside one-tile inlets trap boats. Requiring open water beside each dock and smoothing slivers removes the trap.
- **Options:**
  - (a) hand-place the ports
  - (b) add placement rules (`room ≥ 14`, `deep ≥ 3`, an 8-tile margin, sliver smoothing)

  Chose (b): it keeps the Terrain map the single source of truth.
- **Measurement:** the bot's first leg went from ~265 s with 58 bumps and repeated tows to docking each harbour.
- **Result:** KEEP.

### Move M2: Oars in irons (BREAK)
- **Anchor:** feel/wind-as-terrain.
- **Hypothesis:** real sailing's dead zone (no headway into the wind) makes a stranger quit. Rowing at 0.9 tiles/s keeps the wind meaningful but never stops the player dead.
- **Options:**
  - (a) the strict no-go zone
  - (b) oars at a minimum speed
  - (c) no no-go zone

  Chose (b).
- **Measurement:** the bot no longer stalls. The HUD names the point of sail ("in irons: rowing", "beam reach: fastest").
- **Result:** KEEP.

### Move M3: Routes keep off the coast (KEEP-THE-RULE)
- **Anchor:** solvability-by-bot.
- **Hypothesis:** the flow field threaded a one-tile passage at Saltmarsh, so the boat kept hitting rocks and being towed. Raising the cost of coast tiles from ×3 to ×10 sends routes through open water.
- **Options:**
  - (a) close the passage in the map
  - (b) raise the cost

  Chose (b), which needs no map edit.
- **Measurement (seed 1):** before, won at 719 s with 2 tows and dozens of bumps; after, won at 411 s with 9 bumps and 0 tows. Seeds 2 to 6 all won at 411 s.
- **Result:** KEEP.

### Move M4: Pixel art painted from Terrain tiles (KEEP-THE-RULE)
- **Anchor:** art-direction/readable-silhouettes.
- **Hypothesis:** a crisp low-resolution buffer scaled by a whole number reads as deliberate pixel art and needs no image files.
- **Options:**
  - (a) sprite sheets
  - (b) procedural tiles at 8 px per tile, scaled up

  Chose (b).
- **Measurement:** frame time p50 1.0 ms, p95 2.9 ms (300 frames at 1280×742). After the first look, both ships were drawn 1.35× larger for readability.
- **Result:** ADAPT.

### Move M5: The harbour panel teaches (KEEP-THE-RULE)
- **Anchor:** level-teaching/just-in-time-hints.
- **Hypothesis:** the player learns the loop from one line of advice at the top of each panel, and from "cheap here" and "wanted here" text tags (not colour alone).
- **Measurement:** the tip reads "Briehaven makes Timber and Grain cheaply. Buy a few, then cast off." The objective then moves to steering, then to where to sell, naming the ports that want each good.
- **Result:** KEEP.

### Move M6: Phone layout (KEEP-THE-RULE)
- **Anchor:** accessibility/readability.
- **Measurement at 375×812:**
  - before: the header used two rows and the market table overflowed by 49 px
  - after: the table fits (357 = 357 px), no button is smaller than 44 px, and the page does not scroll sideways
- **Result:** ADAPT.

### Move M7: Every key works as a tap (KEEP-THE-RULE)
- **Anchor:** accessibility/no-required-timing.
- **Hypothesis:** a player who cannot hold keys can still sail.
- **Options:**
  - (a) taps measured in wall-clock time
  - (b) taps measured in sim steps

  Chose (b): it is frame-rate independent and testable.
- **Measurement:** two taps on W raised the sail from 0.20 to 0.52.
- **Result:** KEEP.

## 3. Panel Reports

### Panel, WHOLE, round 1 (build after M1–M4, desktop 1280×800)
| Critic (work) | Observed | Verdict | Requested change |
|---|---|---|---|
| Csikszentmihalyi (*Flow*) | Title takes input at 85 ms, with Set sail focused | PASS | – |
| Norman (*Design of Everyday Things*) | The harbour panel covered the whole sea and hid the objective; Cast off was below the fold at 800×600 | OBJECT | Dock the panel to the side and put the tip inside it |
| Swink (*Game Feel*) | The boat was hard to pick out at 1280 px | OBJECT | Draw it larger |
| Game Accessibility Guidelines | Sailing needed a held key | OBJECT | Make taps work |
| Player left out (phone, never played) | Touch copy named keyboard keys | OBJECT | Swap the copy on touch screens |

All four OBJECT findings were resolved as ADAPT (M5, M4, M7, M6).

### Panel, WHOLE, round 2 (build after M5–M7, 1280×800 and 375×812)
| Critic | Observed | Verdict | Requested change |
|---|---|---|---|
| Csikszentmihalyi | First voyage path: buy, cast off, steer, sell, with an objective line at each step | PASS | – |
| Norman | Side panel on wide screens; Cast off is in the header; focus is kept after each trade | PASS | – |
| Swink | Wake, crate burst, bump shake (off with reduced motion), and a flag that streams downwind | PASS | – |
| Game Accessibility Guidelines | Keyboard path complete; text tags alongside colour; 44 px targets; reduced motion honoured | PASS | – |
| Meier (interesting decisions) | Each trip is a choice of what to buy, where to sell, the route against the wind, and whether to risk the cats with a full hold | PASS | – |

Round 2 had no ADAPT, SCRAP or REOPEN, so the panel stopped.

## 4. Anchor Ledger
| Anchor | Used in | Outcome |
|---|---|---|
| player-experience/short-session-loop | concept, M5 | ~7 to 8 minutes for a bot voyage; about 10 minutes expected for a human (*assumption*) |
| mechanics/single-resource-economy | sim | Cheese is the only money; a buy-and-sell round trip always loses cheese (tested) |
| feel/wind-as-terrain | M2 | KEEP |
| systems/solvability-by-bot | M1, M3 | Forge check: wins on 3 seeds |
| mechanics/threat-creates-route-choice (dotted) | pirate | Applied: the sight ring shows when laden and harbours are safe water. Difficulty is not measured (open item) |
| accessibility/no-required-timing | M7 | KEEP |
| art-direction/readable-silhouettes | M4 | ADAPT |

## 5. Measurements at the final state
- Determinism: the same seed and inputs give the same hash (Forge check).
- Solvability: the bot wins on seeds 1 to 6. The slowest Forge seed took 487 s in the browser run and 411 s in node.
- Time to first interaction: 85 ms from navigation start to an input-ready title screen (localhost; *assumption* that a CDN adds under 1 s).
- Frame budget: p50 1.0 ms, p95 2.9 ms, worst 34 ms (the first frame, which paints the terrain).
- Readability: no button under 44 px; no sideways scroll at 375 px; text labels never rely on colour alone.
- Tests: `node --test _src/tests/game.test.mjs` passes 7/7; `shadw game test` passes 7/7 under Forge (network off).
- **Claim audit:** 9 measured, 2 computed (round-trip loss, port distances), 3 labelled *assumption* (human voyage length, CDN latency, pirate difficulty).

## Stop test
- **S1** Met: no OPEN Frontier items; two are DEFERRED with reasons.
- **S2** Met, single-voice: round 2 passed every seat.
- **S3** Met: round 2 had no ADAPT, SCRAP or REOPEN.
- **S4** Met: the boldest idea, wind as terrain, was pushed by M2 (oars) and measured (no stalls).
- **S5** Met: the dotted pirate edge was applied; its tuning is an open item.
- **S6** Met: the build runs and the tests pass.
- **S7** Met: every Must-have is built or tracked (VISION.md).

**Open items:**
1. Pirate difficulty needs a human playtest.
2. Live Shadw deploy: the user ships, and it needs `SHADW_API_KEY`.
3. The panel was single-voice.

**Double loop:** the criterion held up. The graph lacked a "geometry fairness" anchor between the level generator and the solver, and M1 and M3 both lived there. Amendment: add `level-teaching/fair-geometry` (every generated route must be sailable by the hull, not just the pathfinder).

**Carry-Forward Ledger:**
- The Terrain seed is 15 (archipelago, 128²).
- Any change to the map or the physics must re-run the bot check.
- The bot uses the same inputs as a player and is the solvability oracle.
- Flow-field coast cost is ×10 at the coast and ×1.6 one tile out.

## Compliance Check
- [x] `VISION.md` read first (created from the person's words); Must-haves traced to moves
- [x] Game run before it was judged; R0 premortem done
- [x] Mode, run type, player and criterion stated
- [x] Seed with exact labels and a dotted counterpoint; living Frontier
- [x] At least one BREAK move (M2)
- [x] A Decision Record before each move, with options and a measurement
- [x] A Panel Report per round (single-voice, marked as such)
- [x] Measurements printed at the final state, with claim-audit counts
- [x] S1 to S7 shown
- [x] Anchor Ledger complete


---

# Round 2 (2026-12-05): "movement is very shaky … more open sea"

Owner verdict on round 1: **B+**, "a great A idea, just need execution". **Mode: Player-first. Run type: Polish** (concept, verbs and rules frozen). Must-haves 10 and 11 were added to VISION.md first.

**Premortem R0:**
1. The boat judders on a 120/144 Hz screen.
2. The camera steps 5 px at a time.
3. A turning sprite shimmers.
4. The boat stops dead on every graze of a coast.
5. The bot captain's course flaps.
6. The sea is cramped, so most time goes on dodging land.

## Decision Records

### Move M8: Draw between sim steps (KEEP-THE-RULE)
- **Anchor:** feel/continuity (Swink).
- **Hypothesis:** at refresh rates above 60 Hz, positions only change on 60 Hz steps, which reads as shake. Drawing between the previous and current step removes it.
- **Options:**
  - (a) run the sim at the display rate (breaks determinism)
  - (b) interpolate when drawing

  Chose (b).
- **Measurement (144 Hz, boat at 3.2 tiles/s, 432 frames):**

  | | Before | After |
  |---|---|---|
  | Boat-on-screen step SD | 2.23 px | 0.17 px |
  | Frames where the boat didn't move against the sea | 360 | 92 |

  The 92 are frames where the boat moves less than a pixel.
- **Result:** KEEP.

### Move M9: Sub-pixel camera and exact ship placement (KEEP-THE-RULE)
- **Anchor:** feel/camera.
- **Hypothesis:** the camera snapped to whole buffer pixels, which are 5 screen px at 1280 wide.
- **Options:**
  - (a) render at full resolution, losing the pixel-art look
  - (b) keep the low-resolution buffer, shift it by the leftover fraction when scaling up, and draw ships from their own sprite at the exact screen position

  Chose (b).
- **Measurement:** boat-against-sea step SD went from 1.85 to 0.44 px.
- **Result:** KEEP.

### Move M10: 64 fixed headings for the sprite (KEEP-THE-RULE)
- **Hypothesis:** re-rasterising a 10-pixel hull at every angle makes its outline shimmer while turning.
- **Change:** draw it at 64 fixed headings, so each angle always looks the same.
- **Result:** KEEP. The difference was judged from screenshots and is not measured.

### Move M11: Eased rudder and sliding along coasts (BREAK)
- **Anchor:** feel/game-feel.
- **Hypothesis:** the heading started and stopped turning instantly, and every touch of the coast stopped the boat dead. An eased tiller, and sliding when the contact is glancing, make it feel like a boat.
- **Change:** a tiller that eases over and back (about 0.2 s), and a slide along the shore when the contact is more than 25% parallel to it. Only head-on hits damage the hull.
- **Measurement:** bot bumps per voyage, seed 1: 9 → 7 on the old map and 4 on the new one; all seeds still win.
- **Result:** KEEP.

### Move M12: A steadier bot captain (KEEP-THE-RULE)
- **Change:** it re-plans five times a second instead of every step, or at once if blocked.
- **Measurement:** wins on seeds 1 to 6, so it remains the solvability oracle.
- **Result:** KEEP.

### Move M13: Open-sea map (BREAK)
- **Anchor:** world/space-for-the-verb.
- **Options:**
  - (a) archipelago at its 50% water cap
  - (b) Terrain's new `open_sea` chunk generator, searched over 216 seed and chunk pairs for island count, harbours on separate islands, and land on the generator's border-slope line
  - (c) hand-made map

  Chose (b): seed 9, chunk (2,1), 86% water.
- **Measurement:**

  | | Before | After |
  |---|---|---|
  | Sea share | 0.50 | 0.86 |
  | Harbour-to-harbour routes | 86–288 tiles | 49–147 tiles |
  | Bot voyage | ~400 s | 204–302 s |

  The home port was moved from a cove to open water: the pick now scores sea within 7 tiles minus distance from the middle.
- **Result:** ADAPT.

### Move M14: Map URL versioned by content hash (KEEP-THE-RULE)
- **Found in play:** after the regeneration, the browser served the cached old map under new code.
- **Change:** the map URL now carries its content hash (`site/js/sea.js`), and a Forge check fails if the version is stale. The save key moved to v2, so old saves don't load onto the new sea.
- **Result:** KEEP.

## Panel, WHOLE, round 3 (single-voice; 1280×800, played and measured)
| Critic | Observed | Verdict |
|---|---|---|
| Swink (*Game Feel*) | Smooth interpolated motion; the bow swings rather than snaps; grazes slide | PASS |
| Csikszentmihalyi (*Flow*) | Open water from the first cast-off; routes are half as long | PASS |
| Norman | Chart and markers match the new map; versioned URL | PASS |
| Game Accessibility Guidelines | Reduced motion still disables the look-ahead and the waves; taps still work | PASS |
| Player left out (on a 144 Hz laptop) | Measured smooth at 144 Hz | PASS |

## Measurements at the final state
- Forge passes 7/7 checks; the first now also fails on a stale map version.
- Bot wins: 204 s, 204 s and 302 s on seeds 1 to 3.
- Smoothness: boat-on-screen step SD 0.17 px, boat-against-sea step SD 0.43 px at 144 Hz.

**Open items:**
1. **Terrain `open_sea` bug.** Heights are scaled linearly across the border slope, so at 80%+ water no land forms in the slope and coasts end in straight lines at x and y = slope width (21 tiles at 128²). This map still shows short straight edges on its southwest island. Proposed fix (in shadw-terrain): subtract a falloff instead of multiplying, or rank-normalise per band.
2. Pirate difficulty still needs a human playtest.

### Move M15: Archipelago sea from a map-design search (BREAK)
- **Owner:** "should be more isleands spread just open sea looks sill this is liek C plus map redo imporve" (Must-have 12).
- **Measured before:** Terrain's map-design score graded the sea D (0.557): 6 islands, one holding 92% of the land, land in 69% of the interior grid, 39 tiles of empty sea.
- **Search:** 1,200 seeds, chunks and water levels and three roughness values topped out at B, because the noise clusters land. Terrain gained `terrain.spread` (island sites on a hashed world grid, off by default). The next search found many perfect scores. Four were checked by eye, and seed 23, chunk 1,0, water 0.83, spread 0.6 was chosen for its varied island sizes and land in every region.
- **After:** grade A (1.0): 16 islands, largest 22% of the land, full coverage, 11 tiles of open water at most. Content hash 087c84616955.
- **Played:** `node --test` and Forge 7/7. Harbours placed and reachable; the bot wins on three seeds (its run takes 35 to 42 s, longer voyages, inside Forge's 120 s).
- **Tool:** `gdada-map-design` (`skills/gdada-map-design/scripts/map_design.mjs score|search|apply`).
- **Result:** KEEP. Open item: a human playtest of the longer voyages and the pirates on the new sea.
