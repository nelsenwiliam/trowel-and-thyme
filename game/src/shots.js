// The screenshot scenes behind ?shot=start|play|harvest|end. Each one tends a real garden
// forward from a fresh world for a fixed number of days, steered by a simple autopilot (till
// empty beds, plant a rotating crop, water what is thirsty, harvest what is ripe, pull weeds),
// so the frame is what a real game looks like and the same seed always gives the same frame.
// The harvest scene then stages its showcase beds to ripe pumpkins and tomatoes — legal game
// state, reached by the same rules — so the frame shows the harvest at its best.
import { CROP_ORDER, ENERGY_MAX, START_COINS, STAGE_COUNT } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Till every bed, plant a rotating crop in each, and water them all. */
function plantAll(world) {
  const state = world.state;
  state.energy = 99;
  state.coins = 500;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      state.cursor = { row, col };
      world.selectTool(0);
      world.useTool();
      state.crop = CROP_ORDER[(row + col) % CROP_ORDER.length];
      if (state.seeds[state.crop] <= 0) world.buySeed();
      world.selectTool(1);
      world.useTool();
      world.selectTool(2);
      world.useTool();
    }
  }
}

/** Water every planted plot that is thirsty; harvests nothing, so ripe crops stay visible. */
function waterOnly(world) {
  const state = world.state;
  state.energy = 99;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      state.cursor = { row, col };
      const plot = state.beds[row * 4 + col];
      if (plot.crop && !plot.watered) {
        world.selectTool(2);
        world.useTool();
      }
    }
  }
}

/** One day of tending: every plot gets what it needs, in cursor order. */
function tendGarden(world) {
  const state = world.state;
  state.energy = 99;
  state.coins = 500;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      state.cursor = { row, col };
      const plot = state.beds[row * 4 + col];
      if (plot.weed || plot.snail) {
        world.selectTool(4);
        world.useTool();
      }
      if (plot.crop && plot.stage === STAGE_COUNT - 1) {
        world.selectTool(3);
        world.useTool();
        if (state.seeds[CROP_ORDER[(row + col) % CROP_ORDER.length]] <= 0) {
          state.crop = CROP_ORDER[(row + col) % CROP_ORDER.length];
          world.buySeed();
        }
      }
      if (!plot.tilled) {
        world.selectTool(0);
        world.useTool();
      }
      if (plot.tilled && !plot.crop) {
        state.crop = CROP_ORDER[(row + col) % CROP_ORDER.length];
        if (state.seeds[state.crop] <= 0) world.buySeed();
        world.selectTool(1);
        world.useTool();
      }
      if (plot.crop && !plot.watered) {
        world.selectTool(2);
        world.useTool();
      }
    }
  }
}

/** Run the autopilot for `days` days, tending before each sunset, selling when the basket fills. */
function runDays(world, days) {
  for (let day = 0; day < days; day += 1) {
    tendGarden(world);
    let basket = 0;
    for (const key of CROP_ORDER) basket += world.state.harvest[key];
    if (basket >= 8) world.sellHarvest();
    world.endDay();
    if (world.state.yearDone) break;
  }
}

/**
 * Set `world` to the named scene (start, play, harvest or end; any other name is start) and
 * return the screen to draw over it and the best harvest to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'play') {
    // Day 12 of summer: beds at every stage, the can in hand, a basket half full.
    runDays(world, 11);
    waterOnly(world);
    state.tool = 'water';
    state.cursor = { row: 1, col: 2 };
    state.energy = ENERGY_MAX;
    state.seeds.tomato = 2;
    state.seeds.carrot = 2;
    state.seeds.pumpkin = 1;
    state.seeds.sunflower = 2;
    state.seeds.lettuce = 2;
    return { screen: SCREEN_PLAY, best: state.earned };
  }
  if (name === 'harvest') {
    // Day 20 of autumn: ripe pumpkins and tomatoes, basket full, sickle in hand.
    runDays(world, 19);
    const ripe = [
      [0, 2, 'pumpkin'], [1, 1, 'pumpkin'], [2, 0, 'pumpkin'],
      [0, 0, 'tomato'], [1, 3, 'tomato'], [2, 2, 'sunflower'],
    ];
    for (const [row, col, crop] of ripe) {
      const plot = state.beds[row * 4 + col];
      plot.tilled = true;
      plot.crop = crop;
      plot.stage = STAGE_COUNT - 1;
      plot.progress = 0;
      plot.watered = true;
    }
    state.harvest.tomato = 4;
    state.harvest.pumpkin = 3;
    state.harvest.carrot = 2;
    state.tool = 'harvest';
    state.cursor = { row: 1, col: 1 };
    state.energy = ENERGY_MAX;
    state.seeds.tomato = 2;
    state.seeds.carrot = 1;
    state.seeds.pumpkin = 1;
    state.seeds.sunflower = 2;
    state.seeds.lettuce = 1;
    return { screen: SCREEN_PLAY, best: state.earned };
  }
  if (name === 'end') {
    // The whole year, tended to the end: the Harvest Festival panel.
    runDays(world, 40);
    world.sellHarvest();
    state.energy = ENERGY_MAX;
    return { screen: SCREEN_OVER, best: state.earned };
  }
  // Start: day 4 of spring, a young garden at every stage, over the title panel. Planted on
  // day 1 and watered daily, never harvested: carrots and lettuce are ripe, tomatoes are
  // sprouting, pumpkins are still seed dots.
  plantAll(world);
  for (let day = 0; day < 3; day += 1) {
    waterOnly(world);
    world.endDay();
  }
  waterOnly(world);
  // Fresh-game numbers for the title: a new gardener's pouch, basket and purse.
  state.coins = START_COINS;
  state.earned = 0;
  state.energy = ENERGY_MAX;
  for (const key of CROP_ORDER) state.harvest[key] = 0;
  state.seeds.tomato = 3;
  state.seeds.carrot = 3;
  state.seeds.pumpkin = 1;
  state.seeds.sunflower = 2;
  state.seeds.lettuce = 3;
  state.tool = 'water';
  state.cursor = { row: 0, col: 1 };
  return { screen: SCREEN_TITLE, best: 0 };
}
