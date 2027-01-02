// Best runs and the sound and music settings, kept in this browser only.

const STORAGE_KEY = "tithe-and-tide";

function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

const records = loadRecords();

function saveRecords() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Storage can be blocked; the game still plays, it just won't remember.
  }
}

// Daily runs share one seed per UTC date, so everyone gets the same tide.
const todayKey = () => new Date().toISOString().slice(0, 10);

const recordKey = (game) => (game.mode === "daily" ? game.seed : "free");
const bestFor = (key) => records[key]?.best ?? null;
const beats = (run, best) => !best || run.day > best.day || (run.day === best.day && run.total > best.total);

// Called after every ritual, so closing the tab never loses a best run.
function recordRitual(game) {
  const key = recordKey(game);
  if (game.mode === "daily") {
    for (const old of Object.keys(records)) {
      if (old.startsWith("daily-") && old !== key) delete records[old];
    }
  }
  const entry = records[key] ?? { attempts: 0, best: null };
  if (game.history.length === 1) entry.attempts++;
  const run = { day: game.day + 1, total: game.total };
  if (beats(run, entry.best)) entry.best = run;
  records[key] = entry;
  saveRecords();
}

function shareText(game) {
  const title = game.mode === "daily" ? `Daily Tide ${game.seed.slice(6)}, attempt ${records[game.seed].attempts}` : "Free Voyage";
  return [
    `Tithe & Tide · ${title}`,
    `Reached Day ${game.day + 1} · ${game.total.toLocaleString("en-US")} points · ${game.idol.name}`,
    game.history.map((paid) => (paid ? "🔔" : "🌊")).join(""),
  ].join("\n");
}
