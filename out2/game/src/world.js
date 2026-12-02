// The garden's rules and state, with no drawing and no browser in it: beds and plots, crops
// and their growth, watering and weeds, seeds and harvests, coins and energy, days and seasons,
// weather and the market. step() advances one fixed step and returns what happened as bit flags,
// so the caller can react without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns.

import {
  BEDS, CROPS, CROP_ORDER, DAYS_PER_SEASON, DAYS_PER_YEAR, DAY_SECONDS,
  ENERGY_MAX, GOAL_COINS, SEASONS, START_COINS, STAGE_COUNT, TOOLS, WEATHER,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_DAY = 16;
export const EVENT_YEAR = 32;
export const EVENT_WEED = 64;
export const EVENT_FAIL = 128;

const TOOL_ENERGY = { hoe: 1, seeds: 1, water: 1, harvest: 1, weed: 1 };

function plotAt(beds, row, col) {
  return beds[row * BEDS.cols + col];
}

export function createWorld(random) {
  const beds = [];
  for (let index = 0; index < BEDS.rows * BEDS.cols; index += 1) {
    beds.push({
      tilled: false, crop: null, stage: 0, progress: 0,
      watered: false, weed: false, snail: false, dry: false,
    });
  }
  const seeds = { tomato: 3, carrot: 3, pumpkin: 1, sunflower: 2, lettuce: 3 };
  const harvest = { tomato: 0, carrot: 0, pumpkin: 0, sunflower: 0, lettuce: 0 };
  const state = {
    beds, seeds, harvest,
    coins: START_COINS, energy: ENERGY_MAX,
    day: 1, season: 0, dayTime: 0, weather: 'sunny',
    tool: 'water', crop: 'tomato', cursor: { row: 1, col: 1 },
    earned: 0, harvested: 0, planted: 0, watered: 0,
    message: '', yearDone: false, festival: false,
  };

  function seasonName() {
    return SEASONS[state.season].name;
  }

  function isWinter() {
    return state.season === 3;
  }

  function weatherToday() {
    const roll = random();
    return roll < 0.55 ? 'sunny' : roll < 0.8 ? 'cloudy' : 'rainy';
  }

  function reset() {
    for (const plot of beds) {
      plot.tilled = false; plot.crop = null; plot.stage = 0; plot.progress = 0;
      plot.watered = false; plot.weed = false; plot.snail = false; plot.dry = false;
    }
    for (const key of CROP_ORDER) { seeds[key] = 0; harvest[key] = 0; }
    seeds.tomato = 3; seeds.carrot = 3; seeds.pumpkin = 1; seeds.sunflower = 2; seeds.lettuce = 3;
    state.coins = START_COINS; state.energy = ENERGY_MAX;
    state.day = 1; state.season = 0; state.dayTime = 0; state.weather = 'sunny';
    state.tool = 'water'; state.crop = 'tomato'; state.cursor = { row: 1, col: 1 };
    state.earned = 0; state.harvested = 0; state.planted = 0; state.watered = 0;
    state.message = ''; state.yearDone = false; state.festival = false;
  }

  /** Spend one energy; false when the gardener is too tired to act. */
  function spendEnergy() {
    if (state.energy <= 0) {
      state.message = 'Out of energy — end the day to rest.';
      return false;
    }
    state.energy -= 1;
    return true;
  }

  /** Apply the selected tool to the plot under the cursor. Returns event flags. */
  function useTool() {
    const plot = plotAt(beds, state.cursor.row, state.cursor.col);
    const tool = state.tool;
    if (tool === 'hoe') {
      if (plot.tilled) { state.message = 'Already tilled.'; return EVENT_FAIL; }
      if (!spendEnergy()) return EVENT_FAIL;
      plot.tilled = true;
      state.message = 'Tilled a fresh bed.';
      return 0;
    }
    if (tool === 'seeds') {
      if (isWinter()) { state.message = 'Too cold to plant in winter.'; return EVENT_FAIL; }
      if (!plot.tilled) { state.message = 'Till the soil first (Hoe).'; return EVENT_FAIL; }
      if (plot.crop) { state.message = 'Something already grows here.'; return EVENT_FAIL; }
      if (seeds[state.crop] <= 0) { state.message = `No ${CROPS[state.crop].name} seeds — buy more.`; return EVENT_FAIL; }
      if (!spendEnergy()) return EVENT_FAIL;
      seeds[state.crop] -= 1;
      plot.crop = state.crop; plot.stage = 0; plot.progress = 0;
      state.planted += 1;
      state.message = `Planted ${CROPS[state.crop].name}.`;
      return EVENT_PLANT;
    }
    if (tool === 'water') {
      if (!plot.tilled) { state.message = 'Nothing to water here.'; return EVENT_FAIL; }
      if (!plot.crop) { state.message = 'Water bare soil? Plant a seed first.'; return EVENT_FAIL; }
      if (plot.watered) { state.message = 'Already watered today.'; return EVENT_FAIL; }
      if (!spendEnergy()) return EVENT_FAIL;
      plot.watered = true;
      state.watered += 1;
      state.message = 'Watered — glug glug.';
      return EVENT_WATER;
    }
    if (tool === 'harvest') {
      if (!plot.crop || plot.stage < STAGE_COUNT - 1) { state.message = 'Nothing ripe to harvest.'; return EVENT_FAIL; }
      if (!spendEnergy()) return EVENT_FAIL;
      harvest[plot.crop] += 1;
      state.harvested += 1;
      state.message = `Harvested a ${CROPS[plot.crop].name}!`;
      plot.crop = null; plot.stage = 0; plot.progress = 0; plot.watered = false;
      return EVENT_HARVEST;
    }
    if (tool === 'weed') {
      if (!plot.weed && !plot.snail) { state.message = 'No weed or snail here.'; return EVENT_FAIL; }
      if (!spendEnergy()) return EVENT_FAIL;
      const hadSnail = plot.snail;
      plot.weed = false; plot.snail = false;
      state.message = hadSnail ? 'Shooed the snail away.' : 'Pulled the weed.';
      return EVENT_WEED;
    }
    return EVENT_FAIL;
  }

  /** Buy one seed of the selected crop. */
  function buySeed() {
    const crop = CROPS[state.crop];
    if (state.coins < crop.seedCost) {
      state.message = `Need ${crop.seedCost} coins for ${crop.name} seeds.`;
      return EVENT_FAIL;
    }
    state.coins -= crop.seedCost;
    seeds[state.crop] += 1;
    state.message = `Bought ${crop.name} seeds.`;
    return 0;
  }

  /** Sell everything in the harvest basket at the market stall. */
  function sellHarvest() {
    let total = 0;
    let count = 0;
    for (const key of CROP_ORDER) {
      total += harvest[key] * CROPS[key].price;
      count += harvest[key];
      harvest[key] = 0;
    }
    if (count === 0) {
      state.message = 'Basket is empty — harvest something first.';
      return EVENT_FAIL;
    }
    state.coins += total;
    state.earned += total;
    state.message = `Sold ${count} crops for ${total} coins!`;
    return EVENT_SELL;
  }

  /** One crop's growth for a watered day: in-season grows a full stage, out of season half. */
  function growPlot(plot) {
    if (!plot.crop || plot.stage >= STAGE_COUNT - 1) return;
    if (!plot.watered) return;
    const crop = CROPS[plot.crop];
    const rate = crop.season === state.season ? 1 : 0.5;
    plot.progress += rate / crop.days;
    if (plot.progress >= 1) {
      plot.progress = 0;
      plot.stage += 1;
    }
  }

  /** A weed or a snail may move in overnight on a random plot. */
  function overnightPests() {
    if (isWinter()) return;
    for (let count = 0; count < 2; count += 1) {
      if (random() < 0.45) {
        const plot = beds[Math.floor(random() * beds.length)];
        if (plot.crop && plot.stage >= STAGE_COUNT - 1 && !plot.snail) plot.snail = true;
        else if (plot.tilled && !plot.weed) plot.weed = true;
      }
    }
  }

  /** End the day: crops grow, pests arrive, the calendar turns, energy returns. */
  function endDay() {
    if (state.yearDone) return EVENT_YEAR;
    for (const plot of beds) growPlot(plot);
    for (const plot of beds) plot.watered = false;
    overnightPests();
    state.day += 1;
    if (state.day > DAYS_PER_SEASON) {
      state.day = 1;
      state.season += 1;
      if (state.season >= SEASONS.length) {
        state.season = SEASONS.length - 1;
        state.day = DAYS_PER_SEASON;
        state.yearDone = true;
        state.festival = true;
        state.message = 'The year is over — Harvest Festival!';
        return EVENT_YEAR;
      }
    }
    state.dayTime = 0;
    state.energy = ENERGY_MAX;
    state.weather = state.season === 3 ? 'snowy' : weatherToday();
    if (state.weather === 'rainy') {
      for (const plot of beds) if (plot.crop) plot.watered = true;
      state.message = `Day ${state.day} of ${seasonName()} — rain waters everything!`;
    } else {
      state.message = `Day ${state.day} of ${seasonName()} — ${state.weather}.`;
    }
    return EVENT_DAY;
  }

  /** Move the cursor one plot; stays inside the beds. */
  function moveCursor(dRow, dCol) {
    state.cursor.row = Math.min(BEDS.rows - 1, Math.max(0, state.cursor.row + dRow));
    state.cursor.col = Math.min(BEDS.cols - 1, Math.max(0, state.cursor.col + dCol));
  }

  function selectTool(index) {
    if (index >= 0 && index < TOOLS.length) state.tool = TOOLS[index];
  }

  function cycleCrop(step) {
    const index = CROP_ORDER.indexOf(state.crop);
    state.crop = CROP_ORDER[(index + step + CROP_ORDER.length) % CROP_ORDER.length];
  }

  function yearDay() {
    return state.season * DAYS_PER_SEASON + state.day;
  }

  function goalReached() {
    return state.earned + state.coins - START_COINS >= GOAL_COINS || state.earned >= GOAL_COINS;
  }

  /**
   * One fixed step. `actions` is a bit mask the caller builds from input; with `auto` set the
   * day never ends on its own (the title screen's backdrop garden). Returns event flags.
   */
  function step(dt, actions, auto) {
    let events = 0;
    if (state.yearDone) return events;
    state.dayTime += dt;
    if (!auto && state.dayTime >= DAY_SECONDS) events |= endDay();
    return events;
  }

  reset();
  return {
    state, reset, step, useTool, buySeed, sellHarvest, endDay,
    moveCursor, selectTool, cycleCrop, seasonName, isWinter, yearDay, goalReached,
  };
}
