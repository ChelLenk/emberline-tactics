# emberline-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ChelLenk/emberline-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ChelLenk/emberline-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Emberline Tactics v3** — five bells against the ash. A complete turn-based
tactics game on an 11×8 grid across **five missions** (The Ford, Emberwood
Shrine, The Ninth Bell, The Ashen Court, and the finale The Last Bell —
twin bridges, two Bell Wardens and a Brute holding the centre), each ending
when the enemy force falls.

Every unit acts once per round in **initiative order** (the bar at top right).
An activation is a move on blue dots, then an attack on red outlines, an
ability, a heal, or a **Brace** (+5 ward for holding a bridge, shrine or
chokepoint) — with undo before you commit. **Terrain changes the
plan**: emberwood gives +2 defence and +20% evade, high ground +2 attack,
rivers and ruined walls block movement (walls also block shots), bridges are
chokepoints, and shrines heal whoever holds them. **Positioning matters**:
allies beside an enemy flank it for +10% hit and +1 damage each, up to a
25% crit. Every strike is **previewed before it flies** — damage, hit%,
crit, lethality, every terrain/flank modifier by name, and the counterattack
you would eat — and a miss tells you why ("emberwood +20% evade").

Five player classes with distinct silhouettes and combining abilities: Blade
(Cleave), Lancer with reach 2 (Pierce through a line), Archer range 2–3
(Volley 3×3), Ember Mage (Firestorm splash + burn), Mender (heals at range,
Aegis ward). **Six enemy types** — Husk, Spitter, Brute, Shade, Hexer and the
armoured **Bell Warden** (Toll: splash fire + burn) — driven by an AI that
scores expected damage, kills, cover, counters, splash clusters and back-line
hunts. Generated WebAudio, no assets, no network.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in / dossier: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

Controls: click tiles/buttons, or WASD/arrows + Enter · **Tab** inspect unit ·
**Q** ability · **U** undo move · **E** brace (+5 ward) · **Esc** cancel · **M** mute.

Source layout: `game/src/config.js` (classes, terrain, missions),
`board.js` (movement/range/line-of-sight), `combat.js` (forecast maths),
`ai.js` (enemy planning), `render.js` (board, silhouettes, panels),
`audio.js` (generated sound), `rng.js`, `main.js` (turn flow).

---

<sub>Entered on [make.fun](https://make.fun/?ref=vy39te9w&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
