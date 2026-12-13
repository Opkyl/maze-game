// Game state for Lantern Labyrinth: the lantern-bearer, the garden,
// the golden leaves, the moon gate, and the oil that makes a wrong
// turn cost something. Rendering and input live in their own files;
// this class only advances the run.

import { makeSeededRandom } from './seeded-random.js';
import { generateMaze, isPath, findPath, placeTreasures } from './maze-generator.js';
import { LEVEL_DESIGNS, LEAVES_PER_GARDEN, OIL_FULL, OIL_PER_FLASK, GUIDE_USES_PER_GARDEN } from './level-designs.js';

export const STATE_TITLE = 'title';
export const STATE_PLAYING = 'playing';
export const STATE_PAUSED = 'paused';
export const STATE_LEVEL_DONE = 'level-done';
export const STATE_GAME_DONE = 'game-done';

const WALK_TILES_PER_SECOND = 7.5;
const DIM_WALK_FACTOR = 0.62;

export class LanternGame {
  constructor(seed = 20261213) {
    this.baseSeed = seed;
    this.state = STATE_TITLE;
    this.levelIndex = 0;
    this.totalScore = 0;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.message = '';
    this.messageUntil = 0;
    this.clock = 0;
    this.loadLevel(0);
  }

  loadLevel(levelIndex) {
    this.levelIndex = levelIndex;
    this.design = LEVEL_DESIGNS[levelIndex];
    const random = makeSeededRandom(this.baseSeed + levelIndex * 7919);
    this.maze = generateMaze(random, this.design.cellsWide, this.design.cellsHigh, this.design.braid);
    this.start = { x: 1, y: 1 };
    const treasures = placeTreasures(random, this.maze, this.start, LEAVES_PER_GARDEN, this.design.flasks);
    this.gate = treasures.gate;
    this.leaves = treasures.leaves;
    this.flasks = treasures.flasks;
    this.player = { x: this.start.x, y: this.start.y, px: this.start.x, py: this.start.y, facing: 1 };
    this.walkQueue = [];
    this.heldDirection = null;
    this.explored = new Set();
    this.time = 0;
    this.steps = 0;
    this.oil = OIL_FULL;
    this.leavesHeld = 0;
    this.gateOpen = false;
    this.guideUsesLeft = GUIDE_USES_PER_GARDEN;
    this.guidePath = null;
    this.guideUntil = 0;
    this.levelScore = 0;
    this.celebration = 0;
    this.markExplored();
  }

  startRun() {
    this.totalScore = 0;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.loadLevel(0);
    this.state = STATE_PLAYING;
    this.say('Find 3 golden leaves to open the moon gate.');
  }

  nextLevel() {
    if (this.levelIndex + 1 >= LEVEL_DESIGNS.length) {
      this.state = STATE_GAME_DONE;
      return;
    }
    this.loadLevel(this.levelIndex + 1);
    this.state = STATE_PLAYING;
    this.say(`${this.design.name} — the hedges grow taller.`);
  }

  say(text, seconds = 3.2) {
    this.message = text;
    this.messageUntil = this.clock + seconds;
  }

  get lanternDim() {
    return this.oil <= 0;
  }

  // The compass always points at the nearest leaf still out there,
  // or at the moon gate once every leaf is in hand.
  compassTarget() {
    const remaining = this.leaves.filter((leaf) => !leaf.taken);
    if (remaining.length === 0) return { ...this.gate, kind: 'gate' };
    let best = null;
    let bestLength = Infinity;
    for (const leaf of remaining) {
      const path = findPath(this.maze, this.player.x, this.player.y, leaf.x, leaf.y);
      const length = path ? path.length : Infinity;
      if (length < bestLength) {
        bestLength = length;
        best = leaf;
      }
    }
    return { x: best.x, y: best.y, kind: 'leaf' };
  }

  // Firefly guide: a limited tool that lights the true route for a
  // few seconds. Spending it early or saving it is a real choice.
  useGuide(audio) {
    if (this.state !== STATE_PLAYING) return false;
    if (this.guideUsesLeft <= 0) {
      this.say('The fireflies are spent for this garden.');
      return false;
    }
    const target = this.compassTarget();
    const path = findPath(this.maze, this.player.x, this.player.y, target.x, target.y);
    if (!path || path.length === 0) return false;
    this.guideUsesLeft -= 1;
    this.guidePath = path;
    this.guideUntil = this.clock + 3.5;
    this.say(target.kind === 'gate' ? 'Fireflies trace the way to the moon gate.' : 'Fireflies trace the way to a golden leaf.');
    if (audio) audio.guideSound();
    return true;
  }

  // Queue a walk to a clicked tile (mouse / touch), or step one tile
  // in a held direction (keyboard / direction pad).
  walkTo(tileX, tileY) {
    if (this.state !== STATE_PLAYING) return false;
    const path = findPath(this.maze, this.player.x, this.player.y, tileX, tileY);
    if (!path) return false;
    this.walkQueue = path;
    return true;
  }

  stepDirection(dx, dy, audio) {
    if (this.state !== STATE_PLAYING) return false;
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    if (!isPath(this.maze, nx, ny)) {
      if (audio) audio.bumpSound();
      return false;
    }
    this.walkQueue = [{ x: nx, y: ny }];
    return true;
  }

  update(dt, audio) {
    this.clock += dt;
    if (this.state !== STATE_PLAYING) return;
    this.time += dt;
    this.oil = Math.max(0, this.oil - this.design.oilDrainPerSecond * dt);
    if (this.guidePath && this.clock > this.guideUntil) this.guidePath = null;
    this.advanceWalker(dt, audio);
  }

  advanceWalker(dt, audio) {
    const speed = WALK_TILES_PER_SECOND * (this.lanternDim ? DIM_WALK_FACTOR : 1);
    let budget = speed * dt;
    while (budget > 0) {
      if (this.walkQueue.length === 0) {
        if (this.heldDirection) {
          const moved = this.stepDirection(this.heldDirection.dx, this.heldDirection.dy, null);
          if (!moved) break;
        } else break;
      }
      const target = this.walkQueue[0];
      const dx = target.x - this.player.px;
      const dy = target.y - this.player.py;
      const distance = Math.hypot(dx, dy);
      if (distance <= budget) {
        this.player.px = target.x;
        this.player.py = target.y;
        this.player.x = target.x;
        this.player.y = target.y;
        if (dx !== 0) this.player.facing = Math.sign(dx);
        this.walkQueue.shift();
        budget -= distance;
        this.onEnterTile(audio);
        if (this.state !== STATE_PLAYING) return;
      } else {
        this.player.px += (dx / distance) * budget;
        this.player.py += (dy / distance) * budget;
        if (dx !== 0) this.player.facing = Math.sign(dx);
        budget = 0;
      }
    }
    this.markExplored();
  }

  onEnterTile(audio) {
    this.steps += 1;
    this.oil = Math.max(0, this.oil - 0.05);
    if (audio && this.steps % 2 === 0) audio.stepSound();

    for (const leaf of this.leaves) {
      if (!leaf.taken && leaf.x === this.player.x && leaf.y === this.player.y) {
        leaf.taken = true;
        this.leavesHeld += 1;
        if (audio) audio.leafSound(this.leavesHeld);
        if (this.leavesHeld >= LEAVES_PER_GARDEN) {
          this.gateOpen = true;
          this.say('The moon gate swings open — follow the compass home!');
          if (audio) audio.gateOpenSound();
        } else {
          this.say(`Golden leaf ${this.leavesHeld} of ${LEAVES_PER_GARDEN}. The compass turns…`);
        }
      }
    }
    for (const flask of this.flasks) {
      if (!flask.taken && flask.x === this.player.x && flask.y === this.player.y) {
        flask.taken = true;
        this.oil = Math.min(OIL_FULL, this.oil + OIL_PER_FLASK);
        this.say('Lantern oil refilled — the garden brightens.');
        if (audio) audio.flaskSound();
      }
    }
    if (this.player.x === this.gate.x && this.player.y === this.gate.y) {
      if (this.gateOpen) this.finishLevel(audio);
      else {
        this.say(`The moon gate is sealed. ${LEAVES_PER_GARDEN - this.leavesHeld} golden leaf${LEAVES_PER_GARDEN - this.leavesHeld === 1 ? '' : 'ves'} still out there.`);
        if (audio) audio.lockedGateSound();
      }
    }
  }

  finishLevel(audio) {
    const timeBonus = Math.max(0, Math.round((this.design.parSeconds - this.time) * 10));
    const oilBonus = Math.round(this.oil * 5);
    this.levelScore = this.leavesHeld * 1000 + 2000 + timeBonus + oilBonus;
    this.totalScore += this.levelScore;
    this.totalTime += this.time;
    this.totalSteps += this.steps;
    this.celebration = 1;
    if (audio) audio.winSound();
    this.state = this.levelIndex + 1 >= LEVEL_DESIGNS.length ? STATE_GAME_DONE : STATE_LEVEL_DONE;
  }

  markExplored() {
    const radius = this.lanternDim ? 2.2 : 3.6;
    const cx = Math.round(this.player.px);
    const cy = Math.round(this.player.py);
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y += 1) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x += 1) {
        if (x < 0 || y < 0 || x >= this.maze.width || y >= this.maze.height) continue;
        if (Math.hypot(x - this.player.px, y - this.player.py) <= radius) {
          this.explored.add(`${x},${y}`);
        }
      }
    }
  }

  exploredShare() {
    let pathTiles = 0;
    for (const tile of this.maze.tiles) if (tile === 0) pathTiles += 1;
    let seen = 0;
    for (const key of this.explored) {
      const [x, y] = key.split(',').map(Number);
      if (this.maze.tiles[y * this.maze.width + x] === 0) seen += 1;
    }
    return pathTiles === 0 ? 0 : seen / pathTiles;
  }
}

export function formatClock(seconds) {
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
