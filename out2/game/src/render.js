// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 garden
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Crops are
// drawn as flat shapes that change with their stage — seed dots, sprouts, leafy plants, then the
// ripe vegetable itself — so growth is visible at a glance. Text that holds a number is rebuilt
// only when the number changes, so a frame allocates nothing.
import {
  BEDS, CROPS, CROP_ORDER, DAYS_PER_SEASON, DAYS_PER_YEAR, DAY_SECONDS,
  ENERGY_MAX, FIELD, FONT, GOAL_COINS, PALETTE, SEASONS, STAGE_COUNT, TOOLS, TOOL_NAMES,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DAY = 'day';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const TOOLBAR = { x: 92, y: 636, w: 150, h: 56, gap: 12 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function plotRect(row, col) {
  return {
    x: BEDS.x0 + col * (BEDS.plot + BEDS.gapX),
    y: BEDS.y0 + row * (BEDS.plot + BEDS.gapY),
    w: BEDS.plot,
    h: BEDS.plot,
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('🪙 ');
  const energyLabel = cachedLabel('⚡ ');
  const dayLabel = cachedLabel('');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  /** One crop, drawn for its stage: dots, sprout, leafy plant, ripe vegetable. */
  function drawCrop(plot, rect) {
    const crop = CROPS[plot.crop];
    const cx = rect.x + rect.w / 2;
    const base = rect.y + rect.h - 16;
    if (plot.stage === 0) {
      context.fillStyle = crop.color;
      for (const [dx, dy] of [[-14, -6], [0, -12], [14, -6], [-7, -14], [7, -14]]) {
        context.beginPath();
        context.arc(cx + dx, base + dy, 4, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    // Stem and leaves, taller with the stage.
    const height = plot.stage === 1 ? 22 : plot.stage === 2 ? 42 : 58;
    context.strokeStyle = crop.leaf;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(cx, base);
    context.lineTo(cx, base - height);
    context.stroke();
    context.fillStyle = crop.leaf;
    for (const side of [-1, 1]) {
      context.beginPath();
      context.ellipse(cx + side * 14, base - height * 0.55, 15, 7, side * 0.5, 0, Math.PI * 2);
      context.fill();
    }
    if (plot.stage === 1) return;
    if (plot.stage === 2) {
      context.fillStyle = crop.color;
      context.globalAlpha = 0.45;
      context.beginPath();
      context.arc(cx - 10, base - height + 8, 6, 0, Math.PI * 2);
      context.arc(cx + 10, base - height + 6, 6, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      return;
    }
    // Mature: the ripe vegetable, drawn per crop.
    context.fillStyle = crop.color;
    if (plot.crop === 'tomato') {
      for (const [dx, dy, r] of [[-14, -58, 11], [12, -62, 11], [0, -48, 12]]) {
        context.beginPath(); context.arc(cx + dx, base + dy, r, 0, Math.PI * 2); context.fill();
      }
    } else if (plot.crop === 'carrot') {
      context.beginPath();
      context.moveTo(cx - 9, base - 46); context.lineTo(cx + 9, base - 46);
      context.lineTo(cx, base - 12); context.closePath(); context.fill();
    } else if (plot.crop === 'pumpkin') {
      context.beginPath(); context.ellipse(cx, base - 26, 24, 19, 0, 0, Math.PI * 2); context.fill();
      context.strokeStyle = '#7f4f24'; context.lineWidth = 2;
      context.beginPath(); context.moveTo(cx, base - 44); context.lineTo(cx, base - 10); context.stroke();
    } else if (plot.crop === 'sunflower') {
      context.fillStyle = '#ffbf00';
      for (let petal = 0; petal < 8; petal += 1) {
        const a = (petal / 8) * Math.PI * 2;
        context.beginPath();
        context.ellipse(cx + Math.cos(a) * 15, base - 58 + Math.sin(a) * 15, 9, 5, a, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#7f4f24';
      context.beginPath(); context.arc(cx, base - 58, 11, 0, Math.PI * 2); context.fill();
    } else {
      // Lettuce: a leafy head.
      context.fillStyle = crop.color;
      for (const [dx, dy, r] of [[-12, -34, 12], [12, -34, 12], [0, -42, 14]]) {
        context.beginPath(); context.arc(cx + dx, base + dy, r, 0, Math.PI * 2); context.fill();
      }
    }
  }

  function drawPlot(plot, row, col, cursor) {
    const rect = plotRect(row, col);
    const isCursor = cursor.row === row && cursor.col === col;
    // Untilled grass, tilled soil (dark and wet when watered).
    context.fillStyle = plot.tilled ? (plot.watered ? PALETTE.soilWet : PALETTE.soilDry) : PALETTE.soilUntilled;
    roundRect(rect.x, rect.y, rect.w, rect.h, 12);
    context.fill();
    if (plot.tilled) {
      context.strokeStyle = 'rgba(0,0,0,0.18)';
      context.lineWidth = 3;
      for (let line = 1; line <= 3; line += 1) {
        const y = rect.y + (rect.h / 4) * line;
        context.beginPath(); context.moveTo(rect.x + 10, y); context.lineTo(rect.x + rect.w - 10, y); context.stroke();
      }
    }
    if (plot.crop) drawCrop(plot, rect);
    if (plot.watered && plot.crop) {
      // Water drops on a watered plot.
      context.fillStyle = PALETTE.water;
      for (const [dx, dy] of [[-34, 12], [30, 20], [8, 30]]) {
        context.beginPath(); context.arc(rect.x + rect.w / 2 + dx, rect.y + rect.h - dy, 3.5, 0, Math.PI * 2); context.fill();
      }
    }
    if (plot.weed) {
      // Weed tufts: short blades fanning out from three spots.
      context.strokeStyle = '#386641';
      context.lineWidth = 3;
      context.lineCap = 'round';
      for (const [tx, ty] of [[-26, 24], [0, 18], [26, 24]]) {
        const x = rect.x + rect.w / 2 + tx;
        const y = rect.y + ty;
        context.beginPath();
        context.moveTo(x, y); context.lineTo(x - 6, y - 13);
        context.moveTo(x, y); context.lineTo(x, y - 16);
        context.moveTo(x, y); context.lineTo(x + 6, y - 13);
        context.stroke();
      }
    }
    if (plot.snail) {
      context.fillStyle = '#bc6c25';
      context.beginPath(); context.arc(rect.x + rect.w - 26, rect.y + 24, 10, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#dda15e';
      context.beginPath(); context.arc(rect.x + rect.w - 26, rect.y + 24, 5, 0, Math.PI * 2); context.fill();
    }
    if (isCursor) {
      context.strokeStyle = '#fff';
      context.lineWidth = 4;
      roundRect(rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 14);
      context.stroke();
      context.strokeStyle = PALETTE.coin;
      context.lineWidth = 2;
      roundRect(rect.x - 7, rect.y - 7, rect.w + 14, rect.h + 14, 16);
      context.stroke();
    }
  }

  /** The gardener, standing beside the cursor plot, watering can in hand when it is selected. */
  function drawGardener(state) {
    const rect = plotRect(state.cursor.row, state.cursor.col);
    const x = rect.x - 46;
    const y = rect.y + rect.h - 8;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath(); context.ellipse(x + 14, y + 4, 26, 7, 0, 0, Math.PI * 2); context.fill();
    // Body: straw hat, face, apron.
    context.fillStyle = '#e9c46a';
    context.beginPath(); context.ellipse(x + 14, y - 52, 24, 7, 0, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#f4d35e';
    context.beginPath(); context.arc(x + 14, y - 52, 13, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#ffdbac';
    context.beginPath(); context.arc(x + 14, y - 40, 11, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#588157';
    roundRect(x + 2, y - 32, 24, 32, 7);
    context.fill();
    // Legs.
    context.strokeStyle = '#5c3d2e';
    context.lineWidth = 6;
    context.beginPath(); context.moveTo(x + 8, y - 2); context.lineTo(x + 6, y + 2); context.moveTo(x + 20, y - 2); context.lineTo(x + 22, y + 2); context.stroke();
    if (state.tool === 'water') {
      // The watering can, tilted over the plot, with drops falling.
      context.fillStyle = '#4cc9f0';
      roundRect(x + 28, y - 30, 22, 16, 4);
      context.fill();
      context.fillRect(x + 48, y - 28, 14, 4);
      context.fillStyle = '#90e0ef';
      for (const [dx, dy] of [[66, -18], [72, -8], [62, -2]]) {
        context.beginPath(); context.arc(x + dx, y + dy, 3, 0, Math.PI * 2); context.fill();
      }
    } else if (state.tool === 'harvest') {
      context.strokeStyle = '#adb5bd';
      context.lineWidth = 3;
      context.beginPath(); context.arc(x + 40, y - 22, 10, -0.4, 2.2); context.stroke();
    }
  }

  function drawCalendar(state) {
    const x0 = 860;
    const y0 = 24;
    const cell = 15;
    context.fillStyle = 'rgba(255,248,231,0.92)';
    roundRect(x0 - 10, y0 - 8, 410, 92, 10);
    context.fill();
    text('Year calendar', x0, y0 + 12, 14, PALETTE.muted, 'left');
    const today = state.season * DAYS_PER_SEASON + state.day;
    for (let day = 1; day <= DAYS_PER_YEAR; day += 1) {
      const season = Math.floor((day - 1) / DAYS_PER_SEASON);
      const cx = x0 + ((day - 1) % 14) * (cell + 4);
      const cy = y0 + 20 + Math.floor((day - 1) / 14) * (cell + 4);
      context.fillStyle = SEASONS[season].color;
      roundRect(cx, cy, cell, cell, 3);
      context.fill();
      if (day === today) {
        context.strokeStyle = '#2b2118';
        context.lineWidth = 2.5;
        roundRect(cx - 2, cy - 2, cell + 4, cell + 4, 4);
        context.stroke();
      }
    }
    text(`${SEASONS[state.season].name} · Day ${state.day} of ${DAYS_PER_SEASON}`, x0, y0 + 76, 15, PALETTE.text, 'left');
  }

  function drawHud(state) {
    // Sky and grass.
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = state.weather === 'rainy' ? '#8ecae6' : PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, 118);
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 118, FIELD.width, FIELD.height - 118);
    // Sun or clouds, and the day's light.
    if (state.weather === 'sunny') {
      context.fillStyle = '#ffd60a';
      context.beginPath(); context.arc(80, 56, 30, 0, Math.PI * 2); context.fill();
    } else {
      context.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [cx, cy] of [[70, 52], [100, 44], [130, 54]]) {
        context.beginPath(); context.arc(cx, cy, 18, 0, Math.PI * 2); context.fill();
      }
    }
    // Fence along the top of the beds.
    context.fillStyle = PALETTE.fence;
    context.fillRect(60, 122, FIELD.width - 120, 8);
    // Coins, energy, weather and the goal.
    context.fillStyle = 'rgba(255,248,231,0.92)';
    roundRect(150, 14, 690, 92, 10);
    context.fill();
    text(coinsLabel(state.coins), 168, 48, 26, PALETTE.text, 'left');
    text(energyLabel(`${state.energy}/${ENERGY_MAX}`), 168, 84, 22, PALETTE.energy, 'left');
    text(`Weather: ${state.weather}`, 330, 48, 22, PALETTE.text, 'left');
    text(dayLabel(`Goal ${GOAL_COINS} coins · earned ${state.earned}`), 330, 84, 22, PALETTE.muted, 'left');
    // Day progress bar (the sun sets when it fills).
    context.fillStyle = '#e0d6c2';
    roundRect(560, 30, 260, 12, 6);
    context.fill();
    context.fillStyle = '#f4a261';
    roundRect(560, 30, 260 * Math.min(1, state.dayTime / DAY_SECONDS), 12, 6);
    context.fill();
    text('daylight', 560, 62, 14, PALETTE.muted, 'left');
    drawCalendar(state);
  }

  function drawInventory(state) {
    const x0 = 700;
    const y0 = 148;
    context.fillStyle = PALETTE.panel;
    roundRect(x0, y0, 160, 470, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x0, y0, 160, 470, 12);
    context.stroke();
    text('Seeds', x0 + 16, y0 + 30, 20, PALETTE.text, 'left');
    CROP_ORDER.forEach((key, index) => {
      const y = y0 + 58 + index * 34;
      const selected = state.crop === key;
      if (selected) {
        context.fillStyle = '#fde68a';
        roundRect(x0 + 8, y - 20, 144, 28, 6);
        context.fill();
      }
      context.fillStyle = CROPS[key].color;
      context.beginPath(); context.arc(x0 + 20, y - 8, 7, 0, Math.PI * 2); context.fill();
      text(`${CROPS[key].name}`, x0 + 34, y, 16, PALETTE.text, 'left');
      text(`×${state.seeds[key]}`, x0 + 150, y, 16, PALETTE.text, 'right');
    });
    text('Harvest basket', x0 + 16, y0 + 246, 20, PALETTE.text, 'left');
    CROP_ORDER.forEach((key, index) => {
      const y = y0 + 274 + index * 30;
      context.fillStyle = CROPS[key].color;
      context.beginPath(); context.arc(x0 + 20, y - 8, 6, 0, Math.PI * 2); context.fill();
      text(`${CROPS[key].name}`, x0 + 34, y, 15, PALETTE.text, 'left');
      text(`×${state.harvest[key]}`, x0 + 150, y, 15, PALETTE.text, 'right');
    });
    text('M: sell basket', x0 + 16, y0 + 446, 15, PALETTE.muted, 'left');
  }

  function drawToolbar(state) {
    TOOLS.forEach((tool, index) => {
      const x = TOOLBAR.x + index * (TOOLBAR.w + TOOLBAR.gap);
      const selected = state.tool === tool;
      context.fillStyle = selected ? '#fde68a' : PALETTE.panel;
      roundRect(x, TOOLBAR.y, TOOLBAR.w, TOOLBAR.h, 10);
      context.fill();
      context.strokeStyle = selected ? '#b45309' : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 2;
      roundRect(x, TOOLBAR.y, TOOLBAR.w, TOOLBAR.h, 10);
      context.stroke();
      text(`${index + 1}`, x + 10, TOOLBAR.y + 20, 14, PALETTE.muted, 'left');
      text(TOOL_NAMES[tool], x + 10, TOOLBAR.y + 42, 17, PALETTE.text, 'left');
    });
    // End day button.
    const bx = TOOLBAR.x + 5 * (TOOLBAR.w + TOOLBAR.gap);
    context.fillStyle = '#e76f51';
    roundRect(bx, TOOLBAR.y, 170, TOOLBAR.h, 10);
    context.fill();
    text('End day (Enter)', bx + 14, TOOLBAR.y + 36, 17, '#fff', 'left');
    if (state.message) text(state.message, 92, 626, 18, '#fff8e7', 'left');
  }

  function drawField(state) {
    for (let row = 0; row < BEDS.rows; row += 1) {
      for (let col = 0; col < BEDS.cols; col += 1) {
        drawPlot(state.beds[row * BEDS.cols + col], row, col, state.cursor);
      }
    }
    drawGardener(state);
  }

  function drawPanel(title, lines, prompt, yShift) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2 + (yShift ?? 0);
    context.fillStyle = 'rgba(20,26,18,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(x, y, PANEL.width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 44, PALETTE.title, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, '#b45309', 'center');
  }

  /** Paint one frame: the garden, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHud(state);
    drawField(state);
    if (screen !== SCREEN_TITLE && screen !== SCREEN_OVER) drawInventory(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'Trowel & Thyme',
        ['A year in the garden: till, plant, water, harvest.', 'Watered crops grow a stage each day — in season they grow twice as fast.', 'Sell your harvest at the market. Earn 300 coins before winter ends.', `Best harvest yet: ${best} coins earned.`],
        'Press Space or click to start',
        70,
      );
      return;
    }
    if (screen === SCREEN_PLAY) drawToolbar(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden waits for you.'], 'Press P to keep gardening');
    } else if (screen === SCREEN_DAY) {
      drawPanel(
        `Day ${state.day} of ${SEASONS[state.season].name}`,
        [state.message, `Coins: ${state.coins} · earned so far: ${state.earned}`, `Harvested: ${state.harvested} crops · planted: ${state.planted}`],
        'Press Space to start the new day',
      );
    } else if (screen === SCREEN_OVER) {
      const won = state.earned >= GOAL_COINS;
      const title = won ? 'Harvest Festival!' : 'The year is over';
      const rank = state.earned >= 500 ? 'Master Gardener' : state.earned >= GOAL_COINS ? 'Fine Gardener' : 'Sprout Gardener';
      drawPanel(
        title,
        [won ? `You earned ${state.earned} coins — the village feasts!` : `You earned ${state.earned} of ${GOAL_COINS} coins — next year, then.`, `Rank: ${rank} · harvested ${state.harvested} crops`, `Best harvest yet: ${best} coins earned.`],
        'Press Space or click to play again',
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, plotRect };
}
