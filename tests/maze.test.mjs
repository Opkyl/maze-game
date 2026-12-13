// Node tests for Lantern Labyrinth's core logic: every garden is
// solvable, treasures are reachable, and a full play-through of all
// five gardens (walking real BFS routes tile by tile) wins the game.
// Run: node tests/maze.test.mjs

import { makeSeededRandom } from '../game/src/seeded-random.js';
import { generateMaze, isPath, findPath, bfsDistances, placeTreasures } from '../game/src/maze-generator.js';
import { LEVEL_DESIGNS, LEAVES_PER_GARDEN } from '../game/src/level-designs.js';
import { LanternGame, STATE_PLAYING, STATE_LEVEL_DONE, STATE_GAME_DONE, formatClock } from '../game/src/game-state.js';

let passed = 0;
let failed = 0;
function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`ok   ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// --- generation: solvable and fully connected for many seeds/levels ---
for (const [levelIndex, design] of LEVEL_DESIGNS.entries()) {
  let allSolvable = true;
  let allConnected = true;
  let treasuresReachable = true;
  for (let seed = 1; seed <= 40; seed += 1) {
    const random = makeSeededRandom(seed * 131 + levelIndex * 7919);
    const maze = generateMaze(random, design.cellsWide, design.cellsHigh, design.braid);
    const start = { x: 1, y: 1 };
    const { gate, leaves, flasks } = placeTreasures(random, maze, start, LEAVES_PER_GARDEN, design.flasks);
    if (!findPath(maze, start.x, start.y, gate.x, gate.y)) allSolvable = false;
    if (leaves.length !== LEAVES_PER_GARDEN) treasuresReachable = false;
    for (const spot of [...leaves, ...flasks]) {
      if (!isPath(maze, spot.x, spot.y) || !findPath(maze, start.x, start.y, spot.x, spot.y)) {
        treasuresReachable = false;
      }
    }
    // Every path tile reachable from the start (no sealed pockets).
    const distances = bfsDistances(maze, start.x, start.y);
    let pathTiles = 0;
    for (const tile of maze.tiles) if (tile === 0) pathTiles += 1;
    if (distances.size !== pathTiles) allConnected = false;
    // Border stays hedge all the way round.
    for (let x = 0; x < maze.width; x += 1) {
      if (isPath(maze, x, 0) || isPath(maze, x, maze.height - 1)) allConnected = false;
    }
  }
  check(`garden ${levelIndex + 1} (${design.name}): gate reachable, 40 seeds`, allSolvable);
  check(`garden ${levelIndex + 1}: leaves+flasks placed on reachable paths`, treasuresReachable);
  check(`garden ${levelIndex + 1}: maze fully connected, border sealed`, allConnected);
}

// --- determinism: same seed, same garden ---
{
  const a = generateMaze(makeSeededRandom(42), 13, 8, 0.2);
  const b = generateMaze(makeSeededRandom(42), 13, 8, 0.2);
  check('same seed grows the same garden', Buffer.from(a.tiles).equals(Buffer.from(b.tiles)));
}

// --- full play-through: walk real routes through all five gardens ---
function walkRoute(game, targetX, targetY) {
  const path = findPath(game.maze, game.player.x, game.player.y, targetX, targetY);
  if (!path) return false;
  for (const step of path) {
    game.player.x = step.x;
    game.player.y = step.y;
    game.player.px = step.x;
    game.player.py = step.y;
    game.time += 0.9;
    game.onEnterTile(null);
    game.markExplored();
    if (game.state !== STATE_PLAYING) break;
  }
  return true;
}

{
  const game = new LanternGame(20261213);
  game.startRun();
  let levelsCleared = 0;
  for (let level = 0; level < LEVEL_DESIGNS.length; level += 1) {
    check(`garden ${level + 1} starts playing`, game.state === STATE_PLAYING, game.state);
    // Gate is sealed before the leaves: walking there early must not finish.
    walkRoute(game, game.gate.x, game.gate.y);
    check(`garden ${level + 1}: sealed gate does not finish the level`, game.state === STATE_PLAYING);
    check(`garden ${level + 1}: gate still locked`, game.gateOpen === false);
    for (const leaf of [...game.leaves]) walkRoute(game, leaf.x, leaf.y);
    check(`garden ${level + 1}: 3 leaves collected`, game.leavesHeld === LEAVES_PER_GARDEN, String(game.leavesHeld));
    check(`garden ${level + 1}: gate opens on third leaf`, game.gateOpen === true);
    walkRoute(game, game.gate.x, game.gate.y);
    const expected = level + 1 < LEVEL_DESIGNS.length ? STATE_LEVEL_DONE : STATE_GAME_DONE;
    check(`garden ${level + 1}: reaching open gate finishes it`, game.state === expected, game.state);
    check(`garden ${level + 1}: steps and time counted`, game.steps > 20 && game.time > 10, `${game.steps} steps ${game.time}s`);
    check(`garden ${level + 1}: map filled while walking`, game.exploredShare() > 0.25, `${Math.round(game.exploredShare() * 100)}%`);
    levelsCleared += 1;
    if (game.state === STATE_LEVEL_DONE) game.nextLevel();
  }
  check('all five gardens cleared', levelsCleared === 5 && game.state === STATE_GAME_DONE);
  check('total score banked', game.totalScore > 15000, String(game.totalScore));
  check('total time and steps banked', game.totalTime > 0 && game.totalSteps > 100);
}

// --- oil, guide, compass mechanics ---
{
  const game = new LanternGame(777);
  game.startRun();
  const oilBefore = game.oil;
  game.update(10, null);
  check('oil burns while playing', game.oil < oilBefore, `${oilBefore} -> ${game.oil}`);
  const target = game.compassTarget();
  check('compass points at a leaf first', target.kind === 'leaf');
  check('firefly guide lights a route', game.useGuide(null) === true && game.guidePath.length > 0);
  check('guide uses are spent', game.guideUsesLeft === 2);
  game.guideUsesLeft = 0;
  check('spent guide refuses', game.useGuide(null) === false);
  game.oil = 0;
  check('empty oil dims the lantern', game.lanternDim === true);
  const flask = game.flasks[0];
  if (flask) {
    walkRoute(game, flask.x, flask.y);
    check('flask refills oil', game.oil > 0, String(game.oil));
  }
  check('clock formats as m:ss', formatClock(83) === '1:23' && formatClock(5) === '0:05');
}

// --- movement: held direction walks, walls block ---
{
  const game = new LanternGame(20261213);
  game.startRun();
  // Find an open neighbour of the start and hold toward it.
  const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => isPath(game.maze, 1 + dx, 1 + dy));
  game.heldDirection = { dx: open[0], dy: open[1] };
  for (let i = 0; i < 30; i += 1) game.update(1 / 30, null);
  check('held direction walks the bearer', game.steps >= 1, `${game.steps} steps`);
  const blocked = game.stepDirection(-game.player.x, -game.player.y, null);
  check('walking into the border hedge is refused', blocked === false || game.walkQueue.length === 0);
}

console.log(`\nnode: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
