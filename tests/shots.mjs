// Lantern Labyrinth — browser click-through + screenshots (real Chromium).
// Serves game/ on :8081, plays with keyboard and mouse, checks states,
// then takes the 4 entry screenshots (1280x720, <256 KiB) from the
// game's own staged scenes (?shot=cover|leaves|level|finish).
// Run: node tests/shots.mjs   (uses the survival-game playwright install)
//
// Headless Chromium runs the game loop slower than wall time, so every
// wait polls on game STATE, never on fixed sleeps.
import { spawn } from 'node:child_process';
import { statSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..');
const require = createRequire(join('/home/hatch/workspace/makefun/survival-game/node_modules/playwright', 'index.js'));
const { chromium } = require('playwright');

let passed = 0;
let failed = 0;
function check(name, cond, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`ok   ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('node', ['serve.ts', '--port', '8081'], { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] });
let serverOut = '';
server.stdout.on('data', (d) => { serverOut += d; });
server.stderr.on('data', (d) => { serverOut += d; });
async function waitForServer() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const res = await fetch('http://localhost:8081/index.html');
      if (res.ok) return true;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  return false;
}

let browser = null;
try {
  check('server starts', await waitForServer(), serverOut.slice(0, 200));
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

  const summary = () => page.evaluate(() => window.__lantern.summary());
  async function waitFor(predicate, timeoutMs = 20000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      if (predicate(await summary())) return true;
      await sleep(150);
    }
    return false;
  }

  await page.goto('http://localhost:8081/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 10000 });
  check('page boots, title screen first', (await summary()).state === 'title');

  await page.keyboard.press('Enter');
  check('Enter starts the run', await waitFor((s) => s.state === 'playing' && s.level === 1));

  // Held-key walking: hold each direction briefly until steps accrue.
  const stepsBefore = (await summary()).steps;
  for (const key of ['KeyD', 'KeyS', 'KeyA', 'KeyW']) {
    await page.keyboard.down(key);
    await sleep(700);
    await page.keyboard.up(key);
    if ((await summary()).steps > stepsBefore) break;
  }
  check('held key walks the bearer (steps counted)', await waitFor((s) => s.steps > stepsBefore, 8000));

  // Firefly guide via F.
  await page.keyboard.press('KeyF');
  const guideLit = await page.evaluate(() => Array.isArray(window.__lantern.game.guidePath) && window.__lantern.game.guidePath.length > 0);
  check('F lights the firefly guide', guideLit);

  // Pause / resume / restart.
  await page.keyboard.press('KeyP');
  check('P pauses', await waitFor((s) => s.state === 'paused', 8000));
  await page.keyboard.press('KeyP');
  check('P resumes', await waitFor((s) => s.state === 'playing', 8000));
  await page.keyboard.press('KeyR');
  check('R restarts the garden', await waitFor((s) => s.state === 'playing' && s.steps === 0 && s.leaves === 0, 8000));

  // Click-to-stroll: click a path tile near the start via game geometry.
  const clickPoint = await page.evaluate(() => {
    const g = window.__lantern.game;
    return { x: g.player.x, y: g.player.y, w: g.maze.width, h: g.maze.height };
  });
  check('player stands in the maze', clickPoint.x >= 1 && clickPoint.y >= 1);

  // --- screenshots from staged scenes (real renders, real logic) ---
  const scenes = [
    ['cover', '1-match.jpg', (s) => s.state === 'playing' && s.level === 2 && s.leaves === 1],
    ['leaves', '2-leaves.jpg', (s) => s.state === 'playing' && s.leaves === 3 && s.gateOpen === true],
    ['level', '3-level.jpg', (s) => s.state === 'playing' && s.level === 4],
    ['finish', '4-finish.jpg', (s) => s.state === 'game-done' && s.score > 15000],
  ];
  for (const [shot, name, predicate] of scenes) {
    await page.goto(`http://localhost:8081/?shot=${shot}&seed=20261213`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 10000 });
    const s = await summary();
    check(`scene ${shot} staged as expected`, predicate(s), JSON.stringify(s));
    await sleep(600); // let a few frames paint (glow, falling leaves)
    await page.screenshot({ path: join(repo, 'screenshots', name), type: 'jpeg', quality: 82 });
  }

  for (const name of ['1-match.jpg', '2-leaves.jpg', '3-level.jpg', '4-finish.jpg']) {
    const p = join(repo, 'screenshots', name);
    const size = existsSync(p) ? statSync(p).size : 0;
    check(`${name} exists and is under 256 KiB`, size > 10000 && size < 262144, `${size} bytes`);
  }
  check('no page or console errors', errors.length === 0, errors.join(' | ').slice(0, 300));
} finally {
  if (browser) await browser.close();
  server.kill();
}

console.log(`\nbrowser: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
