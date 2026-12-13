// Maze generation and pathfinding for the autumn gardens.
//
// A garden is a tile grid: hedge walls on the even coordinates, paths
// on the odd ones. Carving uses an iterative recursive-backtracker,
// then "braiding" knocks through a share of dead-end walls to make
// loops — fewer loops in later gardens, so wrong turns hurt more.

import { shuffleInPlace } from './seeded-random.js';

export const TILE_WALL = 1;
export const TILE_PATH = 0;

export function generateMaze(random, cellsWide, cellsHigh, braid) {
  const width = cellsWide * 2 + 1;
  const height = cellsHigh * 2 + 1;
  const tiles = new Uint8Array(width * height).fill(TILE_WALL);
  const at = (x, y) => y * width + x;
  const visited = new Set();
  const stack = [{ cx: 0, cy: 0 }];
  visited.add('0,0');
  tiles[at(1, 1)] = TILE_PATH;

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbours = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = current.cx + dx;
      const ny = current.cy + dy;
      if (nx < 0 || ny < 0 || nx >= cellsWide || ny >= cellsHigh) continue;
      if (visited.has(`${nx},${ny}`)) continue;
      neighbours.push({ cx: nx, cy: ny, dx, dy });
    }
    if (neighbours.length === 0) {
      stack.pop();
      continue;
    }
    const next = neighbours[Math.floor(random() * neighbours.length)];
    // Knock through the hedge between the two cells.
    tiles[at(current.cx * 2 + 1 + next.dx, current.cy * 2 + 1 + next.dy)] = TILE_PATH;
    tiles[at(next.cx * 2 + 1, next.cy * 2 + 1)] = TILE_PATH;
    visited.add(`${next.cx},${next.cy}`);
    stack.push({ cx: next.cx, cy: next.cy });
  }

  braidDeadEnds(random, tiles, width, height, braid);
  return { tiles, width, height, cellsWide, cellsHigh };
}

function braidDeadEnds(random, tiles, width, height, braid) {
  if (braid <= 0) return;
  const deadEnds = [];
  for (let y = 1; y < height - 1; y += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      if (countOpenNeighbours(tiles, width, x, y) === 1) deadEnds.push({ x, y });
    }
  }
  shuffleInPlace(random, deadEnds);
  const toOpen = Math.floor(deadEnds.length * braid);
  for (let i = 0; i < toOpen; i += 1) {
    const { x, y } = deadEnds[i];
    const walls = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const wx = x + dx;
      const wy = y + dy;
      if (wx <= 0 || wy <= 0 || wx >= width - 1 || wy >= height - 1) continue;
      if (tiles[wy * width + wx] === TILE_WALL && tiles[(y + dy * 2) * width + (x + dx * 2)] === TILE_PATH) {
        walls.push({ wx, wy });
      }
    }
    if (walls.length > 0) {
      const pick = walls[Math.floor(random() * walls.length)];
      tiles[pick.wy * width + pick.wx] = TILE_PATH;
    }
  }
}

export function isPath(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) return false;
  return maze.tiles[y * maze.width + x] === TILE_PATH;
}

export function countOpenNeighbours(tiles, width, x, y) {
  let open = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (tiles[(y + dy) * width + (x + dx)] === TILE_PATH) open += 1;
  }
  return open;
}

// Breadth-first distances over path tiles from a start tile.
// Returns a Map keyed "x,y" -> step distance.
export function bfsDistances(maze, startX, startY) {
  const distances = new Map();
  const queue = [{ x: startX, y: startY }];
  distances.set(`${startX},${startY}`, 0);
  for (let head = 0; head < queue.length; head += 1) {
    const { x, y } = queue[head];
    const d = distances.get(`${x},${y}`);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (!isPath(maze, nx, ny) || distances.has(key)) continue;
      distances.set(key, d + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return distances;
}

// Shortest path (list of tiles, start excluded) or null if unreachable.
export function findPath(maze, fromX, fromY, toX, toY) {
  if (!isPath(maze, toX, toY)) return null;
  const cameFrom = new Map();
  const queue = [{ x: fromX, y: fromY }];
  cameFrom.set(`${fromX},${fromY}`, null);
  for (let head = 0; head < queue.length; head += 1) {
    const { x, y } = queue[head];
    if (x === toX && y === toY) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (!isPath(maze, nx, ny) || cameFrom.has(key)) continue;
      cameFrom.set(key, { x, y });
      queue.push({ x: nx, y: ny });
    }
  }
  if (!cameFrom.has(`${toX},${toY}`)) return null;
  const path = [];
  let cursor = { x: toX, y: toY };
  while (cursor && !(cursor.x === fromX && cursor.y === fromY)) {
    path.push(cursor);
    cursor = cameFrom.get(`${cursor.x},${cursor.y}`);
  }
  return path.reverse();
}

// Choose where the moon gate, the golden leaves and the oil flasks go:
// the gate at the farthest cell from the start, leaves spread far
// apart so the route must cross the garden, flasks in dead ends.
export function placeTreasures(random, maze, start, leafCount, flaskCount) {
  const distances = bfsDistances(maze, start.x, start.y);
  const cells = [];
  for (let cy = 0; cy < maze.cellsHigh; cy += 1) {
    for (let cx = 0; cx < maze.cellsWide; cx += 1) {
      const x = cx * 2 + 1;
      const y = cy * 2 + 1;
      cells.push({ x, y, distance: distances.get(`${x},${y}`) ?? 0 });
    }
  }
  const byDistance = [...cells].sort((a, b) => b.distance - a.distance);
  const gate = { x: byDistance[0].x, y: byDistance[0].y };
  const taken = new Set([`${start.x},${start.y}`, `${gate.x},${gate.y}`]);

  const leaves = [];
  const leafCandidates = shuffleInPlace(random, cells.filter((c) => c.distance >= 8));
  leafCandidates.sort((a, b) => b.distance - a.distance);
  for (const candidate of leafCandidates) {
    if (leaves.length >= leafCount) break;
    const key = `${candidate.x},${candidate.y}`;
    if (taken.has(key)) continue;
    const tooClose = leaves.some((leaf) => Math.abs(leaf.x - candidate.x) + Math.abs(leaf.y - candidate.y) < 9);
    if (tooClose) continue;
    leaves.push({ x: candidate.x, y: candidate.y, taken: false });
    taken.add(key);
  }
  // Fallback if the spread rule starved us on a small garden.
  for (const candidate of byDistance) {
    if (leaves.length >= leafCount) break;
    const key = `${candidate.x},${candidate.y}`;
    if (taken.has(key)) continue;
    leaves.push({ x: candidate.x, y: candidate.y, taken: false });
    taken.add(key);
  }

  const deadEnds = shuffleInPlace(random, cells.filter(
    (c) => !taken.has(`${c.x},${c.y}`) && countOpenNeighbours(maze.tiles, maze.width, c.x, c.y) === 1,
  ));
  const flasks = [];
  for (const spot of deadEnds) {
    if (flasks.length >= flaskCount) break;
    flasks.push({ x: spot.x, y: spot.y, taken: false });
    taken.add(`${spot.x},${spot.y}`);
  }
  return { gate, leaves, flasks };
}
