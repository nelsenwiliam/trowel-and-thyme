// Every tuning number, crop and colour in one place. The garden is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A year is four seasons of seven days; winter rests the beds. */
export const SEASONS = [
  { name: 'Spring', color: '#7fb069', days: 7 },
  { name: 'Summer', color: '#e9c46a', days: 7 },
  { name: 'Autumn', color: '#e76f51', days: 7 },
  { name: 'Winter', color: '#8ecae6', days: 7 },
];
export const DAYS_PER_SEASON = 7;
export const DAYS_PER_YEAR = 28;

/** One in-game day lasts this long in real seconds before the sun sets on its own. */
export const DAY_SECONDS = 75;

export const ENERGY_MAX = 24;
export const START_COINS = 30;
export const GOAL_COINS = 300;

/** Beds: 4 rows x 4 plots, laid out by the renderer from these numbers. */
export const BEDS = { rows: 4, cols: 4, plot: 112, gapX: 30, gapY: 14, x0: 96, y0: 138 };

/** Growth stages every crop passes through: seed, sprout, growing, mature. */
export const STAGES = ['seed', 'sprout', 'growing', 'mature'];
export const STAGE_COUNT = 4;

/** Crops: days is watered days to grow one stage; price is coins per harvest. */
export const CROPS = {
  tomato:    { name: 'Tomato',    days: 1, price: 12, seedCost: 3, season: 1, color: '#e63946', leaf: '#588157' },
  carrot:    { name: 'Carrot',    days: 1, price: 8,  seedCost: 2, season: 0, color: '#f4842c', leaf: '#6a994e' },
  pumpkin:   { name: 'Pumpkin',   days: 2, price: 20, seedCost: 5, season: 2, color: '#f48c06', leaf: '#606c38' },
  sunflower: { name: 'Sunflower', days: 1, price: 10, seedCost: 3, season: 1, color: '#ffbf00', leaf: '#6a994e' },
  lettuce:   { name: 'Lettuce',   days: 1, price: 7,  seedCost: 2, season: 0, color: '#80b918', leaf: '#588157' },
};
export const CROP_ORDER = ['tomato', 'carrot', 'pumpkin', 'sunflower', 'lettuce'];

/** Tools, in toolbar order; keys 1-5 select them. */
export const TOOLS = ['hoe', 'seeds', 'water', 'harvest', 'weed'];
export const TOOL_NAMES = {
  hoe: 'Hoe', seeds: 'Seeds', water: 'Watering can', harvest: 'Sickle', weed: 'Weeding fork',
};

/** Weather for a day: rain waters every plot for free. */
export const WEATHER = ['sunny', 'cloudy', 'rainy'];

export const PALETTE = {
  backdrop: '#20261c',
  sky: '#bde0fe',
  grass: '#7fb069',
  grassDark: '#6a994e',
  soilDry: '#9c6644',
  soilWet: '#6f4a2f',
  soilUntilled: '#588157',
  fence: '#8a5a33',
  panel: '#fff8e7',
  panelEdge: '#5c3d2e',
  text: '#2b2118',
  muted: '#7a6a58',
  coin: '#e9c46a',
  energy: '#e76f51',
  water: '#4cc9f0',
  title: '#2b2118',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best harvest is kept between visits (this browser only). */
export const BEST_KEY = 'trowel-and-thyme.best';
