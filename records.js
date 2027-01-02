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
records.progress ??= {};
Object.assign(records.progress, {
  xp: 0,
  level: 1,
  perkPoints: 0,
  perkRanks: {},
  unlockedCharacters: ["ferryman"],
  selectedCharacter: "ferryman",
  residents: [],
  endings: [],
  ...records.progress,
});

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

function levelForXp(xp) {
  let level = 1;
  while (xp >= 50 * level * (level + 1)) level++;
  return level;
}

function recordVoyage(game) {
  if (game.progressRewarded) return null;
  game.progressRewarded = true;
  const profile = records.progress;
  const baseXp = game.day * 20 + game.history.filter(Boolean).length * 12 + 15;
  const bonusRate = (profile.perkRanks.legacy ?? 0) * 0.05 + (profile.residents.includes("storyteller") ? 0.2 : 0);
  const earned = Math.round(baseXp * (1 + bonusRate));
  const oldLevel = profile.level;
  profile.xp += earned;
  profile.level = levelForXp(profile.xp);
  profile.perkPoints += profile.level - oldLevel;
  for (const character of CHARACTERS) {
    if (profile.level >= character.unlockLevel && !profile.unlockedCharacters.includes(character.id)) {
      profile.unlockedCharacters.push(character.id);
    }
  }
  for (const resident of RESIDENTS) {
    if (profile.level >= resident.level && !profile.residents.includes(resident.id)) profile.residents.push(resident.id);
  }
  if (game.ending && !profile.endings.some((ending) => ending.id === game.ending.id)) profile.endings.push(game.ending);
  saveRecords();
  return { earned, oldLevel, level: profile.level, points: profile.perkPoints };
}

function buyPerk(trackId) {
  const profile = records.progress;
  const track = PERK_TRACKS.find((item) => item.id === trackId);
  if (!track || profile.perkPoints < 1) return false;
  const rank = profile.perkRanks[trackId] ?? 0;
  if (rank >= track.perks.length) return false;
  profile.perkRanks[trackId] = rank + 1;
  profile.perkPoints--;
  saveRecords();
  return true;
}

function shareText(game) {
  const title = game.mode === "daily" ? `Daily Tide ${game.seed.slice(6)}, attempt ${records[game.seed].attempts}` : "Free Voyage";
  return [
    `Tithe & Tide · ${title}`,
    `Reached Day ${game.day + 1} · ${game.total.toLocaleString("en-US")} points · ${game.character.name} · ${game.ending?.title ?? "The voyage continues"}`,
    game.history.map((paid) => (paid ? "🔔" : "🌊")).join(""),
  ].join("\n");
}
