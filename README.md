# Tithe & Tide

A browser prototype of the **Tithe & Tide** paper-game loop.

## Run

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`.

## Code

- `data.js`: days, idols, relics, moon twists and buildings. Tune balance here.
- `game.js`: the rules. It never touches the page, so runs can be simulated in Node.
- `app.js`: draws the game and handles taps.
- `records.js`: best runs and the sound and music settings, saved in the browser.
- `tunes.js`: the melodies, one per section of the day for each kind of run.
- `music.js`: plays the tunes on synthesised instruments.
- `sound.js`: synthesised waves and bells.
