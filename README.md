# Trowel & Thyme — a year in the garden

A complete gardening game that plays offline in a desktop browser from static files.
Till the beds, plant five crops, water them with your can, pull weeds, shoo snails,
harvest when ripe, and sell at the market — through four seasons of seven days each,
from the first spring thaw to the Harvest Festival. Earn 300 coins before winter ends.

## How to play

Open `game/index.html` from any static server (or run `node serve.ts` and open
http://localhost:8080). No network request, no build step, no library: plain
JavaScript ES modules and a `<canvas>`.

| Key / click | Does |
| --- | --- |
| Arrow keys / WASD | Move the gardener between plots (hold to repeat) |
| Click a plot | Move there and use the selected tool |
| `1`–`5` or toolbar click | Pick a tool: Hoe, Seeds, Watering can, Sickle, Weeding fork |
| `Space` / click | Use the selected tool on the cursor plot |
| `Q` / `Tab` | Cycle the seed pouch (tomato, carrot, pumpkin, sunflower, lettuce) |
| `B` | Buy one seed of the selected crop |
| `M` | Sell everything in the harvest basket at the market |
| `Enter` | End the day (crops grow overnight) |
| `P` / `Esc` | Pause |

## The rules

- **Till** bare grass with the hoe before anything grows there.
- **Plant** a seed from your pouch; seeds cost coins, buy more with `B`.
- **Water** every day: a watered crop grows a stage overnight. Rain waters everything free.
- Crops grow **twice as fast in their own season** (carrot and lettuce love spring,
  tomato and sunflower love summer, pumpkin loves autumn). Nothing grows in winter.
- **Weeds** slow a bed and **snails** move in on ripe crops — clear them with the fork.
- Each action costs 1 energy (24 a day); ending the day restores it.
- **Harvest** ripe crops with the sickle, then sell the basket with `M`. The goal is
  **300 coins earned** by the end of day 28, when the Harvest Festival judges your year.

## Screenshots

The four shots in `screenshots/` are real renders of this game's own code, staged
deterministically with `?shot=…&seed=1` (see `shots.json` and `game/src/shots.js`):

1. `1-start.jpg` — the title over a young spring garden
2. `2-play.jpg` — mid-summer: beds at every growth stage, can in hand
3. `3-harvest.jpg` — autumn: ripe pumpkins and tomatoes, basket full
4. `4-festival.jpg` — the Harvest Festival at the end of the year

## Layout

```
main.ts            hands the game in (copies game/ + screenshots/, writes dossier.json)
serve.ts           tiny static server for local play
vendor/            makefun-game.ts, copied from the kit unchanged
game/
  index.html       the page
  src/
    config.js      tuning, crops, seasons, palette
    random.js      seeded RNG (mulberry32)
    world.js       rules and state: plots, growth, market, days, seasons
    render.js      drawing: beds, crops at four stages, gardener, HUD, calendar
    input.js       keyboard and pointer
    audio.js       procedural WebAudio blips
    shots.js       deterministic screenshot scenes
    main.js        boot and the fixed-step loop
screenshots/        1-start, 2-play, 3-harvest, 4-festival
```

## Handing it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`. All art, sounds, music (procedural blips) and names are original,
drawn and written for this game.
