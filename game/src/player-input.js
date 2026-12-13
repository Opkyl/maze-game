// Player input: keyboard (arrows / WASD, held to keep walking),
// mouse (click a path tile to stroll there, click the guide button
// or direction pad), and touch (swipe to step, tap to stroll).

import { mazeGeometry, pixelToTile, GUIDE_BUTTON, DPAD } from './garden-renderer.js';
import { STATE_TITLE, STATE_PLAYING, STATE_PAUSED, STATE_LEVEL_DONE, STATE_GAME_DONE } from './game-state.js';

const KEY_DIRECTIONS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
};

export function attachInput(canvas, game, audio) {
  const heldKeys = new Set();
  let touchStart = null;

  function refreshHeldDirection() {
    const codes = [...heldKeys];
    game.heldDirection = codes.length > 0 ? KEY_DIRECTIONS[codes[codes.length - 1]] : null;
  }

  function advanceFromScreen() {
    if (game.state === STATE_TITLE || game.state === STATE_GAME_DONE) game.startRun();
    else if (game.state === STATE_LEVEL_DONE) game.nextLevel();
  }

  window.addEventListener('keydown', (event) => {
    audio.wake();
    if (KEY_DIRECTIONS[event.code]) {
      event.preventDefault();
      if (game.state === STATE_PLAYING) {
        heldKeys.add(event.code);
        refreshHeldDirection();
        game.walkQueue = [];
      }
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      advanceFromScreen();
    } else if (event.code === 'KeyF') {
      game.useGuide(audio);
    } else if (event.code === 'KeyP') {
      if (game.state === STATE_PLAYING) game.state = STATE_PAUSED;
      else if (game.state === STATE_PAUSED) game.state = STATE_PLAYING;
    } else if (event.code === 'KeyR') {
      if (game.state === STATE_PLAYING || game.state === STATE_PAUSED) {
        game.loadLevel(game.levelIndex);
        game.state = STATE_PLAYING;
        game.say('Back to the garden gate. The leaves wait again.');
      }
    } else if (event.code === 'KeyM') {
      game.say(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    }
  });

  window.addEventListener('keyup', (event) => {
    heldKeys.delete(event.code);
    refreshHeldDirection();
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const source = event.touches && event.touches[0] ? event.touches[0] : event;
    return {
      x: (source.clientX - rect.left) * (canvas.width / rect.width),
      y: (source.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function inside(point, rect) {
    return point.x >= rect.x && point.x <= rect.x + rect.width
      && point.y >= rect.y && point.y <= rect.y + rect.height;
  }

  function handleTap(point) {
    audio.wake();
    if (game.state !== STATE_PLAYING) {
      advanceFromScreen();
      return;
    }
    if (inside(point, GUIDE_BUTTON)) {
      game.useGuide(audio);
      return;
    }
    for (const button of DPAD) {
      if (inside(point, button)) {
        game.stepDirection(button.dx, button.dy, audio);
        return;
      }
    }
    const tile = pixelToTile(mazeGeometry(game.maze), point.x, point.y);
    if (!game.walkTo(tile.x, tile.y)) game.say('No path leads there — try a lit stone.');
  }

  canvas.addEventListener('mousedown', (event) => handleTap(canvasPoint(event)));
  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    touchStart = canvasPoint(event);
  }, { passive: false });
  canvas.addEventListener('touchend', (event) => {
    event.preventDefault();
    if (!touchStart) return;
    const end = canvasPoint(event.changedTouches[0] ? { touches: [event.changedTouches[0]] } : event);
    const dx = end.x - touchStart.x;
    const dy = end.y - touchStart.y;
    touchStart = null;
    audio.wake();
    if (Math.hypot(dx, dy) > 28 && game.state === STATE_PLAYING) {
      if (Math.abs(dx) > Math.abs(dy)) game.stepDirection(Math.sign(dx), 0, audio);
      else game.stepDirection(0, Math.sign(dy), audio);
    } else {
      handleTap(end);
    }
  }, { passive: false });
}
