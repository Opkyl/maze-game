// Rendering for Lantern Labyrinth: an autumn garden at dusk, drawn
// entirely with canvas shapes. The whole maze is always on screen —
// explored ground in full colour, unexplored hedges dimmed under
// twilight — with the lantern's glow, the moon gate, the filling
// minimap and a broadcast-style HUD around it.

import { tileHash } from './seeded-random.js';
import { formatClock, STATE_TITLE, STATE_PAUSED, STATE_LEVEL_DONE, STATE_GAME_DONE } from './game-state.js';
import { LEAVES_PER_GARDEN, OIL_FULL } from './level-designs.js';

export const VIEW = { width: 1280, height: 720 };
export const MAZE_AREA = { x: 24, y: 84, width: 876, height: 612 };
export const PANEL = { x: 920, y: 84, width: 336 };
export const MINIMAP = { x: 936, y: 122, width: 304, height: 252 };
export const GUIDE_BUTTON = { x: 936, y: 560, width: 304, height: 44 };
// Direction pad in the right panel, for mouse and touch players.
export const DPAD = [
  { dx: 0, dy: -1, label: '▲', x: 1046, y: 614, width: 52, height: 40 },
  { dx: -1, dy: 0, label: '◀', x: 988, y: 656, width: 52, height: 40 },
  { dx: 0, dy: 1, label: '▼', x: 1046, y: 656, width: 52, height: 40 },
  { dx: 1, dy: 0, label: '▶', x: 1104, y: 656, width: 52, height: 40 },
];

const CREAM = '#f5ead2';
const GOLD = '#f2b63c';
const VERMILION = '#c73e2e';

export function mazeGeometry(maze) {
  const tile = Math.floor(Math.min(MAZE_AREA.width / maze.width, MAZE_AREA.height / maze.height));
  const width = tile * maze.width;
  const height = tile * maze.height;
  return {
    tile,
    originX: MAZE_AREA.x + (MAZE_AREA.width - width) / 2,
    originY: MAZE_AREA.y + (MAZE_AREA.height - height) / 2,
    width,
    height,
  };
}

export function tileCenter(geometry, tileX, tileY) {
  return {
    x: geometry.originX + (tileX + 0.5) * geometry.tile,
    y: geometry.originY + (tileY + 0.5) * geometry.tile,
  };
}

export function pixelToTile(geometry, pixelX, pixelY) {
  return {
    x: Math.floor((pixelX - geometry.originX) / geometry.tile),
    y: Math.floor((pixelY - geometry.originY) / geometry.tile),
  };
}

export function drawGame(ctx, game) {
  drawDuskBackdrop(ctx, game.clock);
  const geometry = mazeGeometry(game.maze);
  drawMazeGround(ctx, game, geometry);
  drawGuideTrail(ctx, game, geometry);
  drawTreasures(ctx, game, geometry);
  drawMoonGate(ctx, game, geometry);
  drawLanternBearer(ctx, game, geometry);
  drawTwilightVeil(ctx, game, geometry);
  drawFallingLeaves(ctx, game.clock);
  drawHudBar(ctx, game);
  drawSidePanel(ctx, game);
  drawMessageBanner(ctx, game);
  if (game.state === STATE_TITLE) drawTitleScreen(ctx, game);
  if (game.state === STATE_PAUSED) drawPausedScreen(ctx);
  if (game.state === STATE_LEVEL_DONE) drawLevelDoneScreen(ctx, game);
  if (game.state === STATE_GAME_DONE) drawGameDoneScreen(ctx, game);
}

function drawDuskBackdrop(ctx, clock) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#241a3f');
  sky.addColorStop(0.55, '#33204a');
  sky.addColorStop(1, '#1a1229');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // A low moon and a scatter of early stars.
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#f7e8bd';
  ctx.beginPath();
  ctx.arc(1218, 40, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a3f';
  ctx.beginPath();
  ctx.arc(1227, 34, 15, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 60; i += 1) {
    const x = tileHash(i, 7, 3) * VIEW.width;
    const y = tileHash(i, 11, 5) * 150;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(clock * 0.7 + i));
    ctx.fillStyle = '#fff6dd';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function drawMazeGround(ctx, game, geometry) {
  const { maze } = game;
  const { tile } = geometry;
  // Garden bed behind the maze.
  ctx.fillStyle = '#20301f';
  roundRect(ctx, geometry.originX - 10, geometry.originY - 10, geometry.width + 20, geometry.height + 20, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,182,60,.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let y = 0; y < maze.height; y += 1) {
    for (let x = 0; x < maze.width; x += 1) {
      const px = geometry.originX + x * tile;
      const py = geometry.originY + y * tile;
      if (maze.tiles[y * maze.width + x] === 1) drawHedgeTile(ctx, px, py, tile, x, y);
      else drawPathTile(ctx, px, py, tile, x, y);
    }
  }
}

function drawPathTile(ctx, px, py, tile, x, y) {
  const shade = tileHash(x, y, 1);
  ctx.fillStyle = shade > 0.5 ? '#cdb488' : '#c2a87c';
  ctx.fillRect(px, py, tile, tile);
  ctx.strokeStyle = 'rgba(90,70,40,.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
  // Fallen maple leaves resting on the stones.
  if (tileHash(x, y, 2) > 0.62) {
    const lx = px + tile * (0.25 + tileHash(x, y, 3) * 0.5);
    const ly = py + tile * (0.25 + tileHash(x, y, 4) * 0.5);
    drawLeafShape(ctx, lx, ly, tile * 0.16, tileHash(x, y, 5) * Math.PI, tileHash(x, y, 6) > 0.5 ? '#b6542e' : '#cf7a2e');
  }
}

function drawHedgeTile(ctx, px, py, tile, x, y) {
  const shade = tileHash(x, y, 7);
  ctx.fillStyle = shade > 0.5 ? '#2e5d3a' : '#285233';
  ctx.fillRect(px, py, tile, tile);
  // Leafy crown: overlapping blobs with a lit top edge.
  const blobs = 4;
  for (let i = 0; i < blobs; i += 1) {
    const bx = px + tile * (0.2 + tileHash(x, y, 10 + i) * 0.6);
    const by = py + tile * (0.2 + tileHash(x, y, 20 + i) * 0.6);
    const r = tile * (0.2 + tileHash(x, y, 30 + i) * 0.14);
    ctx.fillStyle = i % 2 ? '#3a6e45' : '#34663f';
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(150,210,140,.35)';
  ctx.fillRect(px, py, tile, Math.max(2, tile * 0.08));
  // A few autumn berries / turning leaves in the hedge.
  if (tileHash(x, y, 8) > 0.7) {
    ctx.fillStyle = '#d98a3a';
    ctx.beginPath();
    ctx.arc(px + tile * tileHash(x, y, 9), py + tile * tileHash(x, y, 12), Math.max(1.6, tile * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGuideTrail(ctx, game, geometry) {
  if (!game.guidePath) return;
  ctx.save();
  game.guidePath.forEach((step, i) => {
    const { x, y } = tileCenter(geometry, step.x, step.y);
    const pulse = 0.55 + 0.45 * Math.sin(game.clock * 6 - i * 0.55);
    ctx.globalAlpha = 0.35 + 0.6 * pulse;
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2.5, geometry.tile * 0.13) * pulse + 1.5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawTreasures(ctx, game, geometry) {
  const { tile } = geometry;
  for (const flask of game.flasks) {
    if (flask.taken) continue;
    const { x, y } = tileCenter(geometry, flask.x, flask.y);
    drawOilFlask(ctx, x, y, tile);
  }
  for (const leaf of game.leaves) {
    if (leaf.taken) continue;
    const { x, y } = tileCenter(geometry, leaf.x, leaf.y);
    const bob = Math.sin(game.clock * 2.6 + leaf.x) * tile * 0.06;
    const glow = ctx.createRadialGradient(x, y + bob, 1, x, y + bob, tile * 0.85);
    glow.addColorStop(0, 'rgba(255,205,80,.75)');
    glow.addColorStop(1, 'rgba(255,205,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y + bob, tile * 0.85, 0, Math.PI * 2);
    ctx.fill();
    drawLeafShape(ctx, x, y + bob, tile * 0.34, Math.sin(game.clock * 1.8 + leaf.y) * 0.5, GOLD);
    ctx.strokeStyle = '#9a6414';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y + bob - tile * 0.3);
    ctx.lineTo(x, y + bob + tile * 0.34);
    ctx.stroke();
  }
}

function drawOilFlask(ctx, x, y, tile) {
  const w = tile * 0.34;
  const h = tile * 0.52;
  ctx.save();
  ctx.fillStyle = 'rgba(255,170,60,.28)';
  ctx.beginPath();
  ctx.arc(x, y, tile * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a1e';
  roundRect(ctx, x - w / 2, y - h / 2 + h * 0.22, w, h * 0.78, w * 0.3);
  ctx.fill();
  ctx.fillStyle = '#e8a33d';
  roundRect(ctx, x - w / 2 + 2, y - h / 2 + h * 0.42, w - 4, h * 0.52, w * 0.25);
  ctx.fill();
  ctx.fillStyle = '#5d3c12';
  ctx.fillRect(x - w * 0.18, y - h / 2, w * 0.36, h * 0.24);
  ctx.restore();
}

function drawMoonGate(ctx, game, geometry) {
  const { tile } = geometry;
  const { x, y } = tileCenter(geometry, game.gate.x, game.gate.y);
  const open = game.gateOpen;
  ctx.save();
  // Moonlight spilling from the gate.
  const spill = ctx.createRadialGradient(x, y, 2, x, y, tile * (open ? 2.1 : 1.2));
  spill.addColorStop(0, open ? 'rgba(255,240,190,.85)' : 'rgba(200,205,235,.4)');
  spill.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = spill;
  ctx.beginPath();
  ctx.arc(x, y, tile * (open ? 2.1 : 1.2), 0, Math.PI * 2);
  ctx.fill();
  // Torii-style pillars and double crossbeam.
  const pillarW = Math.max(4, tile * 0.16);
  const pillarH = tile * 1.15;
  ctx.fillStyle = open ? VERMILION : '#8e4438';
  ctx.fillRect(x - tile * 0.42 - pillarW / 2, y - pillarH / 2, pillarW, pillarH);
  ctx.fillRect(x + tile * 0.42 - pillarW / 2, y - pillarH / 2, pillarW, pillarH);
  roundRect(ctx, x - tile * 0.72, y - pillarH / 2 - tile * 0.14, tile * 1.44, tile * 0.17, tile * 0.07);
  ctx.fill();
  ctx.fillRect(x - tile * 0.52, y - pillarH / 2 + tile * 0.2, tile * 1.04, tile * 0.11);
  // The moon disc between the pillars.
  const moonR = tile * (open ? 0.34 + Math.sin(game.clock * 3) * 0.015 : 0.3);
  ctx.fillStyle = open ? '#fff3c4' : '#cfd3e8';
  ctx.beginPath();
  ctx.arc(x, y + tile * 0.08, moonR, 0, Math.PI * 2);
  ctx.fill();
  if (!open) {
    // Sealed: crossed chains and a padlock.
    ctx.strokeStyle = '#3a3f52';
    ctx.lineWidth = Math.max(2, tile * 0.07);
    ctx.beginPath();
    ctx.moveTo(x - tile * 0.42, y - tile * 0.3);
    ctx.lineTo(x + tile * 0.42, y + tile * 0.42);
    ctx.moveTo(x + tile * 0.42, y - tile * 0.3);
    ctx.lineTo(x - tile * 0.42, y + tile * 0.42);
    ctx.stroke();
    ctx.fillStyle = '#565d78';
    roundRect(ctx, x - tile * 0.13, y + tile * 0.02, tile * 0.26, tile * 0.3, 3);
    ctx.fill();
    ctx.fillStyle = '#22263a';
    ctx.beginPath();
    ctx.arc(x, y + tile * 0.16, tile * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLanternBearer(ctx, game, geometry) {
  const { tile } = geometry;
  const x = geometry.originX + (game.player.px + 0.5) * tile;
  const y = geometry.originY + (game.player.py + 0.5) * tile;
  const walking = game.walkQueue.length > 0;
  const bob = walking ? Math.abs(Math.sin(game.clock * 11)) * tile * 0.07 : Math.sin(game.clock * 2) * tile * 0.02;
  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(20,14,8,.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + tile * 0.34, tile * 0.3, tile * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#31517d';
  ctx.beginPath();
  ctx.moveTo(x, y - tile * 0.42 - bob);
  ctx.quadraticCurveTo(x + tile * 0.34, y - tile * 0.05 - bob, x + tile * 0.3, y + tile * 0.36);
  ctx.lineTo(x - tile * 0.3, y + tile * 0.36);
  ctx.quadraticCurveTo(x - tile * 0.34, y - tile * 0.05 - bob, x, y - tile * 0.42 - bob);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#3d639b';
  ctx.beginPath();
  ctx.arc(x, y - tile * 0.3 - bob, tile * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2cf9f';
  ctx.beginPath();
  ctx.arc(x + game.player.facing * tile * 0.05, y - tile * 0.28 - bob, tile * 0.13, 0, Math.PI * 2);
  ctx.fill();
  // Scarf.
  ctx.fillStyle = VERMILION;
  roundRect(ctx, x - tile * 0.16, y - tile * 0.16 - bob, tile * 0.32, tile * 0.11, tile * 0.05);
  ctx.fill();
  // The lantern, held out front.
  const lx = x + game.player.facing * tile * 0.36;
  const ly = y + tile * 0.05 - bob;
  const flicker = 0.9 + Math.sin(game.clock * 13) * 0.06 + Math.sin(game.clock * 29) * 0.04;
  const glowR = tile * (game.lanternDim ? 1.1 : 2.6) * flicker;
  const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, glowR);
  glow.addColorStop(0, game.lanternDim ? 'rgba(255,190,90,.5)' : 'rgba(255,205,110,.8)');
  glow.addColorStop(0.4, 'rgba(255,180,80,.28)');
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a3418';
  ctx.lineWidth = Math.max(1.6, tile * 0.05);
  ctx.beginPath();
  ctx.moveTo(x + game.player.facing * tile * 0.2, y - tile * 0.05 - bob);
  ctx.lineTo(lx, ly - tile * 0.2);
  ctx.stroke();
  ctx.fillStyle = '#5d3c12';
  roundRect(ctx, lx - tile * 0.13, ly - tile * 0.2, tile * 0.26, tile * 0.4, tile * 0.06);
  ctx.fill();
  ctx.fillStyle = game.lanternDim ? '#c98d45' : '#ffd98a';
  roundRect(ctx, lx - tile * 0.09, ly - tile * 0.15, tile * 0.18, tile * 0.3, tile * 0.05);
  ctx.fill();
  ctx.restore();
}

// Twilight over the unexplored garden: the maze stays readable, but
// ground you have walked is warm and clear while the rest sits dim.
function drawTwilightVeil(ctx, game, geometry) {
  const { maze } = game;
  const { tile } = geometry;
  ctx.save();
  ctx.fillStyle = 'rgba(24,20,54,.42)';
  for (let y = 0; y < maze.height; y += 1) {
    for (let x = 0; x < maze.width; x += 1) {
      if (game.explored.has(`${x},${y}`)) continue;
      ctx.fillRect(geometry.originX + x * tile, geometry.originY + y * tile, tile, tile);
    }
  }
  // Soft darkness at the frame edges, deeper when the oil is gone.
  const vignette = ctx.createRadialGradient(462, 390, 320, 462, 390, 760);
  vignette.addColorStop(0, 'rgba(10,6,24,0)');
  vignette.addColorStop(1, game.lanternDim ? 'rgba(10,6,24,.55)' : 'rgba(10,6,24,.32)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 64, 920, VIEW.height - 64);
  ctx.restore();
}

function drawFallingLeaves(ctx, clock) {
  ctx.save();
  for (let i = 0; i < 26; i += 1) {
    const speed = 14 + tileHash(i, 3, 40) * 22;
    const x = ((tileHash(i, 5, 41) * 1400 + Math.sin(clock * 0.9 + i * 1.7) * 26) % 1320) - 20;
    const y = ((tileHash(i, 9, 42) * 760 + clock * speed) % 760) - 20;
    ctx.globalAlpha = 0.5;
    drawLeafShape(ctx, x, y, 7 + tileHash(i, 2, 43) * 5, clock * (0.6 + tileHash(i, 4, 44)) + i, i % 3 ? '#c96a2e' : '#a84a28');
  }
  ctx.restore();
}

export function drawLeafShape(ctx, x, y, size, rotation, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(size * 0.85, -size * 0.25, size * 0.45, size * 0.55);
  ctx.quadraticCurveTo(size * 0.18, size * 0.95, 0, size);
  ctx.quadraticCurveTo(-size * 0.18, size * 0.95, -size * 0.45, size * 0.55);
  ctx.quadraticCurveTo(-size * 0.85, -size * 0.25, 0, -size);
  ctx.fill();
  ctx.restore();
}

function drawHudBar(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(22,15,40,.88)';
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.fillStyle = 'rgba(242,182,60,.5)';
  ctx.fillRect(0, 63, VIEW.width, 1.5);
  ctx.textBaseline = 'middle';

  ctx.fillStyle = CREAM;
  ctx.font = 'bold 25px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Lantern Labyrinth', 24, 33);

  hudStat(ctx, 318, 'GARDEN', `${game.levelIndex + 1} · ${game.design.name}`);
  hudStat(ctx, 560, 'TIME', formatClock(game.time));
  hudStat(ctx, 664, 'STEPS', String(game.steps));

  // Golden leaves held.
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillStyle = 'rgba(245,234,210,.65)';
  ctx.fillText('GOLDEN LEAVES', 764, 17);
  for (let i = 0; i < LEAVES_PER_GARDEN; i += 1) {
    const held = i < game.leavesHeld;
    drawLeafShape(ctx, 782 + i * 34, 42, 13, held ? 0.3 : -0.2, held ? GOLD : 'rgba(160,150,130,.35)');
  }
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillStyle = CREAM;
  ctx.fillText(`${game.leavesHeld}/${LEAVES_PER_GARDEN}`, 884, 43);

  // Lantern oil.
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillStyle = 'rgba(245,234,210,.65)';
  ctx.fillText('LANTERN OIL', 946, 17);
  ctx.fillStyle = 'rgba(245,234,210,.16)';
  roundRect(ctx, 946, 30, 118, 15, 7);
  ctx.fill();
  const oilShare = game.oil / OIL_FULL;
  ctx.fillStyle = oilShare > 0.3 ? '#e8a33d' : '#d8542e';
  if (oilShare > 0.01) {
    roundRect(ctx, 946, 30, Math.max(12, 118 * oilShare), 15, 7);
    ctx.fill();
  }

  drawCompass(ctx, game, 1152, 32, 25);
  ctx.restore();
}

function hudStat(ctx, x, label, value) {
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillStyle = 'rgba(245,234,210,.65)';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, 17);
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillStyle = CREAM;
  ctx.fillText(value, x, 43);
}

function drawCompass(ctx, game, cx, cy, radius) {
  const target = game.compassTarget();
  const angle = Math.atan2(target.y - game.player.py, target.x - game.player.px);
  ctx.save();
  ctx.fillStyle = '#2c2145';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(245,234,210,.8)';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - radius + 9);
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = target.kind === 'gate' ? '#fff3c4' : GOLD;
  ctx.beginPath();
  ctx.moveTo(radius - 5, 0);
  ctx.lineTo(-4, -6);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(245,234,210,.75)';
  ctx.font = '11px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(target.kind === 'gate' ? 'to the gate' : 'to a leaf', cx - radius - 7, cy + 1);
}

function drawSidePanel(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(30,21,52,.82)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, 612, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,182,60,.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = CREAM;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Garden map', MINIMAP.x, 104);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = 'rgba(245,234,210,.7)';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(game.exploredShare() * 100)}% explored`, MINIMAP.x + MINIMAP.width, 104);
  drawMinimap(ctx, game);

  // Legend.
  ctx.textAlign = 'left';
  ctx.font = '14.5px Georgia, serif';
  const legend = [
    ['#fff3c4', 'Moon gate — exit, sealed until 3 leaves'],
    [GOLD, 'Golden leaf — collect all three'],
    ['#e8a33d', 'Oil flask — refills your lantern'],
    ['#7fb2e5', 'You, and the ground you have walked'],
  ];
  legend.forEach(([colour, text], i) => {
    const y = 404 + i * 26;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(MINIMAP.x + 8, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(245,234,210,.88)';
    ctx.fillText(text, MINIMAP.x + 24, y);
  });

  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = 'rgba(245,234,210,.72)';
  ctx.fillText('Arrows / WASD walk · click a path to stroll there', MINIMAP.x, 518);
  ctx.fillText('F firefly guide · P pause · R restart · M mute', MINIMAP.x, 540);

  // Firefly guide button.
  const ready = game.guideUsesLeft > 0;
  ctx.fillStyle = ready ? '#4a3a17' : 'rgba(70,62,80,.5)';
  roundRect(ctx, GUIDE_BUTTON.x, GUIDE_BUTTON.y, GUIDE_BUTTON.width, GUIDE_BUTTON.height, 10);
  ctx.fill();
  ctx.strokeStyle = ready ? GOLD : 'rgba(245,234,210,.25)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = ready ? '#ffe9a3' : 'rgba(245,234,210,.45)';
  ctx.font = 'bold 16.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`✦ Firefly guide (${game.guideUsesLeft} left)`, GUIDE_BUTTON.x + GUIDE_BUTTON.width / 2, GUIDE_BUTTON.y + GUIDE_BUTTON.height / 2 + 1);

  // Direction pad.
  for (const button of DPAD) {
    ctx.fillStyle = 'rgba(245,234,210,.1)';
    roundRect(ctx, button.x, button.y, button.width, button.height, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,234,210,.3)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = CREAM;
    ctx.font = '16px Georgia, serif';
    ctx.fillText(button.label, button.x + button.width / 2, button.y + button.height / 2 + 1);
  }
  ctx.restore();
}

function drawMinimap(ctx, game) {
  const { maze } = game;
  ctx.save();
  ctx.fillStyle = '#e9dcc0';
  roundRect(ctx, MINIMAP.x, MINIMAP.y, MINIMAP.width, MINIMAP.height, 8);
  ctx.fill();
  const tile = Math.min(MINIMAP.width / maze.width, MINIMAP.height / maze.height);
  const originX = MINIMAP.x + (MINIMAP.width - tile * maze.width) / 2;
  const originY = MINIMAP.y + (MINIMAP.height - tile * maze.height) / 2;
  // Only explored ground is inked in — the map fills as you walk.
  for (let y = 0; y < maze.height; y += 1) {
    for (let x = 0; x < maze.width; x += 1) {
      if (!game.explored.has(`${x},${y}`)) continue;
      ctx.fillStyle = maze.tiles[y * maze.width + x] === 1 ? '#3c6b47' : '#f7efdb';
      ctx.fillRect(originX + x * tile, originY + y * tile, tile + 0.6, tile + 0.6);
    }
  }
  const dot = (tx, ty, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(originX + (tx + 0.5) * tile, originY + (ty + 0.5) * tile, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const leaf of game.leaves) {
    if (!leaf.taken && game.explored.has(`${leaf.x},${leaf.y}`)) dot(leaf.x, leaf.y, GOLD, 4.5);
  }
  // The gate is marked from the start — worth finding, hard to reach.
  dot(game.gate.x, game.gate.y, VERMILION, 6);
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(originX + (game.gate.x + 0.5) * tile, originY + (game.gate.y + 0.5) * tile, 8.5, 0, Math.PI * 2);
  ctx.stroke();
  dot(game.player.px, game.player.py, '#2c6fd6', 5.5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(originX + (game.player.px + 0.5) * tile, originY + (game.player.py + 0.5) * tile, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawMessageBanner(ctx, game) {
  if (!game.message || game.clock > game.messageUntil) return;
  ctx.save();
  ctx.font = 'italic 19px Georgia, serif';
  const width = Math.min(840, ctx.measureText(game.message).width + 44);
  const x = MAZE_AREA.x + (MAZE_AREA.width - width) / 2;
  ctx.fillStyle = 'rgba(22,15,40,.86)';
  roundRect(ctx, x, 650, width, 40, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,182,60,.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffeec4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.message, x + width / 2, 671);
  ctx.restore();
}

function overlayPanel(ctx, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,10,32,.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = (VIEW.width - width) / 2;
  const y = (VIEW.height - height) / 2;
  ctx.fillStyle = 'rgba(34,24,58,.96)';
  roundRect(ctx, x, y, width, height, 18);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  return { x, y, width, height };
}

function drawTitleScreen(ctx, game) {
  const panel = overlayPanel(ctx, 720, 470);
  const cx = VIEW.width / 2;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawLeafShape(ctx, cx - 250, panel.y + 74, 20, -0.5, GOLD);
  drawLeafShape(ctx, cx + 250, panel.y + 74, 20, 0.5, GOLD);
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('Lantern Labyrinth', cx, panel.y + 78);
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillStyle = '#e8cf9e';
  ctx.fillText('an autumn garden maze at dusk', cx, panel.y + 124);
  ctx.font = '18.5px Georgia, serif';
  ctx.fillStyle = 'rgba(245,234,210,.92)';
  const lines = [
    'Carry your lantern through five hedge gardens.',
    'Gather the 3 golden leaves in each to unseal the moon gate,',
    'then slip out beneath the moon.',
    '',
    'Your map inks itself in as you walk. The compass points',
    'to the nearest leaf. Lantern oil burns away — a wrong turn',
    'costs light, so grab the oil flasks in the dead ends.',
    'Fireflies will trace the true route, three times a garden.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, panel.y + 172 + i * 27));
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillStyle = GOLD;
  const pulse = 0.75 + 0.25 * Math.sin(game.clock * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('Click, tap, or press Enter to begin', cx, panel.y + 428);
  ctx.restore();
}

function drawPausedScreen(ctx) {
  overlayPanel(ctx, 420, 190);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('Paused', VIEW.width / 2, VIEW.height / 2 - 28);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = 'rgba(245,234,210,.85)';
  ctx.fillText('The lantern waits. Press P to walk on.', VIEW.width / 2, VIEW.height / 2 + 24);
  ctx.restore();
}

function statRows(ctx, cx, top, rows) {
  ctx.save();
  ctx.font = '19px Georgia, serif';
  rows.forEach(([label, value], i) => {
    const y = top + i * 34;
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(245,234,210,.75)';
    ctx.fillText(label, cx - 14, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(value, cx + 14, y);
    ctx.font = '19px Georgia, serif';
  });
  ctx.restore();
}

function drawLevelDoneScreen(ctx, game) {
  const panel = overlayPanel(ctx, 600, 430);
  const cx = VIEW.width / 2;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawLeafShape(ctx, cx - 190, panel.y + 62, 17, -0.5, GOLD);
  drawLeafShape(ctx, cx + 190, panel.y + 62, 17, 0.5, GOLD);
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('Through the moon gate!', cx, panel.y + 66);
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = '#e8cf9e';
  ctx.fillText(`${game.design.name} cleared`, cx, panel.y + 106);
  ctx.restore();
  statRows(ctx, cx, panel.y + 152, [
    ['Time', formatClock(game.time)],
    ['Steps', String(game.steps)],
    ['Garden explored', `${Math.round(game.exploredShare() * 100)}%`],
    ['Oil to spare', `${Math.round(game.oil)}%`],
    ['Garden score', game.levelScore.toLocaleString('en-US')],
    ['Total score', game.totalScore.toLocaleString('en-US')],
  ]);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillStyle = GOLD;
  ctx.fillText(`Click or press Enter for garden ${game.levelIndex + 2}`, cx, panel.y + 392);
  ctx.restore();
}

function drawGameDoneScreen(ctx, game) {
  const panel = overlayPanel(ctx, 640, 460);
  const cx = VIEW.width / 2;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = -2; i <= 2; i += 1) {
    drawLeafShape(ctx, cx + i * 64, panel.y + 56, 16, i * 0.35, GOLD);
  }
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('All five gardens walked', cx, panel.y + 112);
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = '#e8cf9e';
  ctx.fillText('The lantern comes home under a full moon.', cx, panel.y + 150);
  ctx.restore();
  statRows(ctx, cx, panel.y + 202, [
    ['Total time', formatClock(game.totalTime)],
    ['Total steps', String(game.totalSteps)],
    ['Golden leaves', `${LEAVES_PER_GARDEN * 5} of ${LEAVES_PER_GARDEN * 5}`],
    ['Final score', game.totalScore.toLocaleString('en-US')],
  ]);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('Click or press Enter to walk the gardens again', cx, panel.y + 418);
  ctx.restore();
}

export function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}
