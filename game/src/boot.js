// Boot: wire the canvas, the game, the audio and the input together
// and run the frame loop. Also stages deterministic screenshot scenes
// (?shot=cover|leaves|level|finish&seed=N) by walking real routes
// through the real game logic, so screenshots are honest renders.

import { LanternGame, STATE_PLAYING, STATE_GAME_DONE } from './game-state.js';
import { LanternAudio } from './lantern-audio.js';
import { drawGame } from './garden-renderer.js';
import { attachInput } from './player-input.js';
import { findPath } from './maze-generator.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261213;

const game = new LanternGame(seed);
const audio = new LanternAudio();
attachInput(canvas, game, audio);

// Walk a route instantly (used only to stage screenshot scenes):
// every tile entered goes through the same onEnterTile logic a
// player's steps would, so leaves, oil, explored map and counters
// all end up exactly as a real walk would leave them.
function walkRouteInstantly(targetX, targetY, secondsPerStep = 1.15) {
  const path = findPath(game.maze, game.player.x, game.player.y, targetX, targetY);
  if (!path) return 0;
  for (const step of path) {
    game.player.x = step.x;
    game.player.y = step.y;
    game.player.px = step.x;
    game.player.py = step.y;
    game.time += secondsPerStep;
    game.oil = Math.max(0, game.oil - game.design.oilDrainPerSecond * secondsPerStep);
    game.onEnterTile(null);
    game.markExplored();
    if (game.state !== STATE_PLAYING) break;
  }
  return path.length;
}

// A staged walker who behaves like a player: when the oil runs low,
// detour to the nearest flask before carrying on.
function walkWithOilStops(targetX, targetY, secondsPerStep = 0.8) {
  if (game.oil < 45) {
    const flask = game.flasks
      .filter((f) => !f.taken)
      .sort((a, b) => Math.abs(a.x - game.player.x) + Math.abs(a.y - game.player.y)
        - (Math.abs(b.x - game.player.x) + Math.abs(b.y - game.player.y)))[0];
    if (flask) walkRouteInstantly(flask.x, flask.y, secondsPerStep);
  }
  walkRouteInstantly(targetX, targetY, secondsPerStep);
}

function stageCoverScene() {
  // Garden 2, mid-run: one leaf in hand, map partly inked, lantern lit.
  game.startRun();
  game.loadLevel(1);
  game.state = STATE_PLAYING;
  const nearest = game.compassTarget();
  walkWithOilStops(nearest.x, nearest.y, 0.8);
  const target = game.compassTarget();
  const onward = findPath(game.maze, game.player.x, game.player.y, target.x, target.y) || [];
  const partway = onward[Math.min(onward.length - 1, Math.floor(onward.length * 0.35))];
  if (partway) walkRouteInstantly(partway.x, partway.y, 0.8);
  game.say('Golden leaf 1 of 3. The compass turns…');
}

function stageLeavesScene() {
  // The moment the third leaf unseals the gate, fireflies lit.
  game.startRun();
  game.loadLevel(2);
  game.state = STATE_PLAYING;
  for (const leaf of [...game.leaves]) walkWithOilStops(leaf.x, leaf.y, 0.75);
  game.useGuide(null);
}

function stageLevelScene() {
  // The big fourth garden, early: long hedges, mostly unmapped.
  game.startRun();
  game.loadLevel(3);
  game.state = STATE_PLAYING;
  const target = game.compassTarget();
  const route = findPath(game.maze, game.player.x, game.player.y, target.x, target.y) || [];
  const partway = route[Math.min(route.length - 1, 26)];
  if (partway) walkRouteInstantly(partway.x, partway.y);
}

function stageFinishScene() {
  // Play all five gardens for real (instant walks), ending on the
  // game-complete screen with honest totals.
  game.startRun();
  for (let level = 0; level < 5; level += 1) {
    game.loadLevel(level);
    game.state = STATE_PLAYING;
    for (const leaf of [...game.leaves]) walkWithOilStops(leaf.x, leaf.y, 0.75);
    walkWithOilStops(game.gate.x, game.gate.y, 0.75);
  }
  game.message = '';
  game.state = STATE_GAME_DONE;
}

const shot = params.get('shot');
if (shot === 'cover') stageCoverScene();
else if (shot === 'leaves') stageLeavesScene();
else if (shot === 'level') stageLevelScene();
else if (shot === 'finish') stageFinishScene();

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  game.update(dt, audio);
  drawGame(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test/screenshot hook: lets the browser checks read real state.
window.__lantern = {
  game,
  state: () => game.state,
  summary: () => ({
    state: game.state,
    level: game.levelIndex + 1,
    leaves: game.leavesHeld,
    steps: game.steps,
    time: Math.round(game.time),
    oil: Math.round(game.oil),
    gateOpen: game.gateOpen,
    explored: Math.round(game.exploredShare() * 100),
    score: game.totalScore,
  }),
};
window.__ready = true;
