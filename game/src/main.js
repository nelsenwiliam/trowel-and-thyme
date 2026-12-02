// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, day summary and year-end festival.
//
// ?seed=N fixes the weather and pests. ?shot=start|play|harvest|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, BEDS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY, EVENT_FAIL, EVENT_HARVEST, EVENT_PLANT, EVENT_SELL, EVENT_WATER, EVENT_YEAR } from './world.js';
import {
  ACTION_BUY, ACTION_CYCLE_CROP, ACTION_END_DAY, ACTION_PAUSE, ACTION_SELL, ACTION_USE,
  createInput,
} from './input.js';
import { playSound } from './audio.js';
import { createRenderer, SCREEN_DAY, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** How fast holding a direction key repeats the cursor step, in seconds. */
const CURSOR_REPEAT = 0.16;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best harvest then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** Which plot, if any, sits under canvas coordinates x, y (in the 1280x720 field). */
function plotAtPoint(x, y) {
  for (let row = 0; row < BEDS.rows; row += 1) {
    for (let col = 0; col < BEDS.cols; col += 1) {
      const rect = renderer.plotRect(row, col);
      if (x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h) return { row, col };
    }
  }
  return null;
}

function runGame() {
  const input = createInput(
    canvas,
    (x, y) => {
      const plot = plotAtPoint(x, y);
      if (plot) {
        world.state.cursor = plot;
        useTool();
      }
    },
    (x) => {
      // Toolbar: five tools of 150px plus gaps, then the End day button.
      const index = Math.floor((x - 92) / 162);
      if (index >= 0 && index < 5) world.selectTool(index);
      else if (x >= 92 + 5 * 162 && x < 92 + 5 * 162 + 170) endDay();
    },
  );
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let cursorTimer = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Till a bed, plant seeds, water them, harvest when ripe.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    announce(world.state.earned >= 300 ? 'Harvest Festival! You won.' : 'The year is over.');
  }

  function endDay() {
    if (screen !== SCREEN_PLAY) return;
    const events = world.endDay();
    playSound('day');
    if (events & EVENT_YEAR) endGame();
    else {
      screen = SCREEN_DAY;
      announce(world.state.message);
    }
  }

  function useTool() {
    if (screen !== SCREEN_PLAY) return;
    const events = world.useTool();
    if (events & EVENT_PLANT) playSound('plant');
    else if (events & EVENT_WATER) playSound('water');
    else if (events & EVENT_HARVEST) playSound('harvest');
    else if (events & EVENT_FAIL) playSound('fail');
    announce(world.state.message);
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    if (toolKey >= 0) world.selectTool(toolKey);
    if (actions & ACTION_CYCLE_CROP) {
      world.cycleCrop(1);
      announce(`Seeds: ${world.state.crop}.`);
    }
    if (actions & ACTION_BUY && screen === SCREEN_PLAY) {
      world.buySeed();
      announce(world.state.message);
    }
    if (actions & ACTION_SELL && screen === SCREEN_PLAY) {
      const events = world.sellHarvest();
      if (events & EVENT_SELL) playSound('sell');
      else playSound('fail');
      announce(world.state.message);
    }
    if (actions & ACTION_USE && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_USE && screen === SCREEN_DAY) {
      screen = SCREEN_PLAY;
      announce('A new day in the garden.');
    } else if (actions & ACTION_USE && screen === SCREEN_PLAY) useTool();
    else if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) endDay();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_USE) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function stepCursor(dt) {
    const direction = input.direction();
    if (direction.row === 0 && direction.col === 0) {
      cursorTimer = 0;
      return;
    }
    cursorTimer -= dt;
    if (cursorTimer > 0) return;
    cursorTimer = CURSOR_REPEAT;
    world.moveCursor(direction.row, direction.col);
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    stepCursor(STEP);
    const events = world.step(STEP, false);
    if (events & EVENT_YEAR) endGame();
    else if (events & EVENT_DAY) screen = SCREEN_DAY;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      step();
      accumulator -= STEP;
    }
    if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) accumulator = 0;
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the sun set unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Trowel and Thyme. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
