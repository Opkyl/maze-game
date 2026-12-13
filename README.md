# Lantern Labyrinth

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Opkyl/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Opkyl/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An autumn garden maze at dusk. Carry your lantern through five hedge
gardens, gather the **3 golden leaves** in each to unseal the **moon
gate**, and slip out beneath the moon.

## How to play

- **Walk** with the arrow keys or WASD (hold to keep walking), click a
  stone path to stroll there, swipe on touch screens, or use the
  on-screen direction pad.
- **The map fills as you go** — the garden map on the right inks in
  only the ground your lantern has lit. The moon gate is marked from
  the start; reaching it is the hard part.
- **The compass** (top right) always points to the nearest golden
  leaf, then to the gate once all three are in hand.
- **Lantern oil burns away** as you walk, so a wrong turn costs light:
  when the oil runs dry your glow shrinks and you slow down. Oil
  flasks hidden in dead ends refill it.
- **Firefly guide** (F, or the button): three times per garden,
  fireflies trace the true route to your next leaf or the gate.
- Every run is **timed and counted** — time, steps, leaves and oil
  all feed your score. Gardens grow larger, with fewer loops through
  the hedges and faster-burning oil.
- P pauses, R restarts the garden, M mutes the synthesized sounds.

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # then open http://localhost:8080
```

or open `game/index.html` in a desktop browser. Node 22.18+ runs the
hand-in program: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Layout

- `game/index.html` — the page (1280×720 canvas)
- `game/src/maze-generator.js` — hedge-maze carving, braiding, BFS
  pathfinding, treasure placement
- `game/src/level-designs.js` — the five gardens
- `game/src/game-state.js` — the run: walking, leaves, oil, guide, score
- `game/src/garden-renderer.js` — dusk garden, lantern glow, HUD, minimap
- `game/src/player-input.js` — keyboard, mouse, touch
- `game/src/lantern-audio.js` — synthesized WebAudio sounds
- `game/src/boot.js` — wiring, frame loop, screenshot scenes
- `tests/` — node logic tests and the Chromium click-through/screenshots

MIT licensed. Built for the make.fun
[best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
