# Tithe & Tide

A browser prototype of the **Tithe & Tide** paper-game loop.

## Run

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`.

## Code

- `data.js`: days, idols, relics, moon twists, buildings and the Harbor's characters, residents and perk tracks. Tune balance here.
- `game.js`: the rules. It never touches the page, so runs can be simulated in Node.
- `app.js`: draws the game and handles taps.
- `records.js`: best runs, sound and music settings, plus persistent Harbor progression saved in the browser.
- `tunes.js`: the melodies, one per section of the day for each kind of run.
- `music.js`: plays the tunes on synthesised instruments.
- `sound.js`: synthesised waves and bells.

Voyages award Harbor XP when they end. Levels unlock playable voyagers and permanent residents (with ships and town attractions); each level also grants a point for one of 200 ranked upgrades across ten perk tracks. Character, resident and perk effects apply to new voyages. Voyage endings reflect the selected character and the island's final state and are recorded in the Harbor chronicle.
