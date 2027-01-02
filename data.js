// Everything a designer would tune: days, idols, relics, moon twists, buildings.

const GRID_SIZE = 5;
const IDOL_CELL = 12;
const HOLD_LIMIT = 7;
const RELIC_LIMIT = 4;
const MAX_FAILURES = 2;
const MONTH_LENGTH = 4;
const TRADES = ["Fisher", "Mason", "Cook"];
const CATCH_NAMES = ["", "Minnow", "Crab", "Gloam eel", "Leviathan bone", "Nameless thing"];
const MOONS = ["Waxing Moon", "Half Moon", "Gibbous Moon", "New Moon"];

const FIRST_MONTH = [
  { tithe: 60, appetite: 5 },
  { tithe: 100, appetite: 6 },
  { tithe: 140, appetite: 7 },
  { tithe: 220, appetite: 8 },
];
// After the first month the tithe compounds and Appetite creeps up.
const UNDERTOW_GROWTH = 1.4;

// Widow's Net grows with every loss, so it keeps pace with the compounding tithe.
const WIDOW_SCORE_PER_LOSS = 0.3;

const IDOLS = [
  { name: "Honest Scale", description: "Match Appetite exactly to triple your score." },
  { name: "Widow's Net", description: `Each follower lost adds +${WIDOW_SCORE_PER_LOSS * 100}% score for the rest of the run, and up to 3 extra catches next day.` },
  { name: "Barnacled Crown", description: "Flooded buildings keep working." },
];

const RELICS = [
  { id: "bell", name: "Drowned Bell", description: "+2 Devotion for every flooded square without a building." },
  { id: "ledger", name: "Hungry Ledger", description: "Score ×2, but Appetite falls by 1 each day." },
  { id: "hook", name: "Glass Hook", description: "See the next catch before you draw it." },
  { id: "candle", name: "Black Candle", description: "A second Omen doubles its own Dread instead of costing your deepest catch." },
  { id: "chair", name: "Empty Chair", description: "+3 Devotion for every follower lost this run." },
  { id: "stone", name: "Tidewall Stone", description: "The tide rises 2 fewer squares each day." },
  { id: "line", name: "Long Line", description: "Draw up to 2 extra catches each day." },
  { id: "thumb", name: "Mason's Thumb", description: "Raise one extra building each day." },
  { id: "choir", name: "Choir of Bones", description: "Score ×1.5 when your ritual forms a named hand." },
];

const CALM = { id: "calm", name: "Calm Water", description: "No twist today." };
const RECKONING = { id: "reckoning", name: "The Reckoning", description: "This tithe must be paid. Miss it and the run ends." };
const TWISTS = [
  { id: "odd", name: "Odd Waters", description: "Only odd depths count toward Dread." },
  { id: "restless", name: "Restless Tide", description: "The tide rises 2 extra squares today." },
  { id: "deep", name: "Deep Pull", description: "Catches of depth 4 or 5 give +2 Dread." },
  { id: "crowd", name: "Gathered Shore", description: "Each follower played gives +1 Devotion." },
  { id: "fast", name: "The Fast", description: "You may play only 4 cards today." },
  { id: "swell", name: "Generous Swell", description: "Draw up to 2 extra catches today." },
];

// Squares are [x, y] offsets from the square the player taps.
const BUILDINGS = {
  Hut: { squares: [[0, 0], [1, 0]], description: "Adds a random follower." },
  Chapel: { squares: [[0, 0], [1, 0], [0, 1]], description: "+8 Devotion while you have 2 working Huts." },
  Smokehouse: { squares: [[0, 0], [1, 0], [2, 0]], description: "+5 Dread while you also have a working Dock." },
  Dock: { squares: [[0, 0], [1, 0]], description: "Must touch the shore. Powers the Smokehouse." },
  Shrine: { squares: [[0, 0]], description: "+3 Devotion." },
};
const DIE = ["Hut", "Hut", "Chapel", "Smokehouse", "Dock", "Shrine"];
const NEIGHBOUR_DEVOTION = 2;
