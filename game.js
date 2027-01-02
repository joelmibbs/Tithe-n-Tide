// The rules of the game. Nothing here touches the page, so runs can be simulated.

// --- Seeded randomness -------------------------------------------------------
// Each day has its own stream per purpose, so two players on the same Daily Tide
// meet the same deck, dice and relics whatever choices they made before.

function randomFrom(text) {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return () => {
    hash = (hash + 0x6d2b79f5) | 0;
    let t = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// --- Starting a run and a day ------------------------------------------------

function newGame({
  idol = IDOLS[0], character = CHARACTERS[0], mode = "free", seed = String(Math.random()),
  perks = {}, residents = [],
} = {}) {
  const game = {
    idol,
    character,
    perks: { ...perks },
    residents: [...residents],
    mode,
    seed,
    day: 0,
    followers: { Fisher: 3 + Math.floor((perks.resolve ?? 0) / 5), Mason: 1, Cook: 1 },
    followersLost: 0,
    relics: [],
    ledgerDebt: 0,
    hold: [],
    nextCardId: 0,
    nextBuildingId: 0,
    failures: 0,
    bonusDraws: 0,
    total: 0,
    history: [],
    grid: Array.from({ length: GRID_SIZE ** 2 }, () => ({ flooded: false, building: null })),
    tideOrder: makeTideOrder(randomFrom(`${seed}:tide`)),
    twistOrder: shuffle(TWISTS, randomFrom(`${seed}:twists`)),
  };
  startDay(game);
  game.log = "The island has a dry edge and one ancient idol.";
  return game;
}

function startDay(game) {
  const stream = (purpose) => randomFrom(`${game.seed}:${game.day}:${purpose}`);
  game.random = { deck: stream("deck"), dice: stream("dice"), hut: stream("hut"), relics: stream("relics") };
  game.phase = "sail";
  game.deck = makeDeck(game);
  game.sailDrawCount = 0;
  game.omenDrawn = false;
  game.cookUsed = false;
  game.masonRerollUsed = false;
  game.buildsLeft = 1 + (hasRelic(game, "thumb") ? 1 : 0)
    + (game.character.id === "shipwright" ? 1 : 0)
    + Math.floor((game.perks.building ?? 0) / 3);
  game.pending = null;
  game.selected = new Set();
  game.relicOffer = [];
  game.result = null;
  game.log = "A new day begins at low tide.";
}

function makeDeck(game) {
  const cards = [];
  for (let depth = 1; depth <= 5; depth++) {
    for (let copy = 0; copy < 4; copy++) {
      cards.push({
        id: `catch-${game.nextCardId++}`, type: "catch", depth,
        dread: depth + Math.floor((game.perks.dread ?? 0) / 3),
        omen: depth >= 4,
      });
    }
  }
  return shuffle(cards, game.random.deck);
}

// The shore floods first, then the inner ring. The idol never floods.
function makeTideOrder(random) {
  const shore = [];
  const inland = [];
  for (let i = 0; i < GRID_SIZE ** 2; i++) {
    if (i !== IDOL_CELL) (isShore(i) ? shore : inland).push(i);
  }
  return [...shuffle(shore, random), ...shuffle(inland, random)];
}

function isShore(index) {
  const x = index % GRID_SIZE;
  const y = Math.floor(index / GRID_SIZE);
  return x === 0 || y === 0 || x === GRID_SIZE - 1 || y === GRID_SIZE - 1;
}

// --- Reading the state -------------------------------------------------------

const hasRelic = (game, id) => game.relics.some((relic) => relic.id === id);
const followerCount = (game) => TRADES.reduce((sum, trade) => sum + game.followers[trade], 0);

function twistOf(game) {
  const dayOfMonth = game.day % MONTH_LENGTH;
  if (dayOfMonth === MONTH_LENGTH - 1) return RECKONING;
  if (game.day === 0) return CALM;
  const twistDays = game.day - 1 - Math.floor(game.day / MONTH_LENGTH);
  return game.twistOrder[twistDays % game.twistOrder.length];
}

function titheOf(game) {
  if (game.day < FIRST_MONTH.length) return FIRST_MONTH[game.day].tithe;
  const daysPast = game.day - FIRST_MONTH.length + 1;
  return Math.round((FIRST_MONTH.at(-1).tithe * UNDERTOW_GROWTH ** daysPast) / 10) * 10;
}

function appetiteOf(game) {
  const base = game.day < FIRST_MONTH.length
    ? FIRST_MONTH[game.day].appetite
    : FIRST_MONTH.at(-1).appetite + Math.ceil((game.day - FIRST_MONTH.length + 1) / 2);
  return Math.max(1, base - game.ledgerDebt - Math.floor((game.perks.appetite ?? 0) / 4));
}

function drawLimit(game) {
  return 4
    + (game.followers.Fisher > 0 ? 1 : 0)
    + game.bonusDraws
    + (hasRelic(game, "line") ? 2 : 0)
    + (twistOf(game).id === "swell" ? 2 : 0)
    + (game.character.id === "ferryman" ? 1 : 0)
    + Math.floor((game.perks.sailing ?? 0) / 3)
    + (game.residents.includes("netmaker") ? 1 : 0);
}

const playLimit = (game) => (twistOf(game).id === "fast" ? 4 : 5);
const canDraw = (game) => game.sailDrawCount < drawLimit(game) && game.hold.length < HOLD_LIMIT;
const canCook = (game) => game.followers.Cook > 0 && game.hold.length > 0 && !game.cookUsed;
const canReroll = (game) => Boolean(game.pending) && game.followers.Mason > 0 && !game.masonRerollUsed;

function allCards(game) {
  const followers = TRADES.flatMap((trade) =>
    Array.from({ length: game.followers[trade] }, (_, i) => ({
      id: `follower-${trade}-${i}`, type: "follower", trade,
      devotion: 4 + Math.floor((game.perks.devotion ?? 0) / 2)
        + (game.character.id === "bellkeeper" || game.residents.includes("cook") ? 1 : 0),
    })));
  return [...followers, ...game.hold];
}

const selectedCards = (game) => allCards(game).filter((card) => game.selected.has(card.id));

// A building works while at least one of its squares is dry.
function workingBuildings(game) {
  const crowned = game.idol.name === "Barnacled Crown";
  const found = new Map();
  for (const cell of game.grid) {
    if (cell.building && (crowned || !cell.flooded)) found.set(cell.building.id, cell.building);
  }
  return [...found.values()];
}

// Pairs of working buildings of different kinds that share an edge.
function neighbourPairs(game) {
  const working = new Set(workingBuildings(game).map((building) => building.id));
  const pairs = new Set();
  game.grid.forEach((cell, index) => {
    if (!cell.building) return;
    const neighbours = [];
    if (index % GRID_SIZE < GRID_SIZE - 1) neighbours.push(game.grid[index + 1]);
    if (index + GRID_SIZE < game.grid.length) neighbours.push(game.grid[index + GRID_SIZE]);
    for (const { building } of neighbours) {
      if (!building || building.name === cell.building.name) continue;
      if (!working.has(building.id) || !working.has(cell.building.id)) continue;
      pairs.add([building.id, cell.building.id].sort((a, b) => a - b).join("-"));
    }
  });
  return pairs.size;
}

const emptyWaterCount = (game) => game.grid.filter((cell) => cell.flooded && !cell.building).length;
const tideForecast = (game) => game.tideOrder.filter((index) => !game.grid[index].flooded);

// --- Scoring -----------------------------------------------------------------

function calculateResult(game, cards) {
  const twist = twistOf(game).id;
  const followers = cards.filter((card) => card.type === "follower");
  const catches = cards.filter((card) => card.type === "catch");
  const depths = catches.map((card) => card.depth).sort((a, b) => a - b);
  const names = [];
  const bonuses = [];
  let devotion = 0;
  let dread = 0;
  let score = 1;
  const add = (label, extraDevotion, extraDread) => {
    if (!extraDevotion && !extraDread) return;
    devotion += extraDevotion;
    dread += extraDread;
    const parts = [];
    if (extraDevotion) parts.push(`+${extraDevotion} Devotion`);
    if (extraDread) parts.push(`+${extraDread} Dread`);
    bonuses.push(`${label}: ${parts.join(", ")}`);
  };
  const multiply = (label, factor) => {
    score *= factor;
    bonuses.push(`${label}: score ×${factor}`);
  };

  devotion += followers.reduce((sum, card) => sum + card.devotion, 0);
  dread += catches
    .filter((card) => twist !== "odd" || card.depth % 2 === 1)
    .reduce((sum, card) => sum + card.dread, 0);

  if (followers.length >= 3 && followers.every((card) => card.trade === followers[0].trade)) {
    names.push("Congregation");
    add("Congregation", 10, 0);
  }
  if (depths.length >= 3 && depths.every((depth) => depth === depths[0])) {
    names.push("Full Net");
    add("Full Net", 0, 5);
  }
  if (depths.length >= 3 && depths.every((depth, i) => i === 0 || depth === depths[i - 1] + 1)) {
    names.push("Procession");
    add("Procession", 6, 3);
  }
  if (followers.length >= 4 && depths.includes(5)) names.push("Last Supper");

  if (twist === "deep") add("Deep Pull", 0, 2 * depths.filter((depth) => depth >= 4).length);
  if (twist === "crowd") add("Gathered Shore", followers.length, 0);

  const working = workingBuildings(game);
  const has = (name) => working.some((building) => building.name === name);
  if (has("Shrine")) add("Shrine", 3, 0);
  if (has("Chapel") && working.filter((building) => building.name === "Hut").length >= 2) add("Chapel", 8, 0);
  if (has("Smokehouse") && has("Dock")) add("Smokehouse", 0, 5);
  add("Neighbours", NEIGHBOUR_DEVOTION * neighbourPairs(game), 0);
  add("Old Craft", Math.floor((game.perks.craft ?? 0) / 2) * working.length, 0);

  if (hasRelic(game, "bell")) add("Drowned Bell", 2 * emptyWaterCount(game), 0);
  if (hasRelic(game, "chair")) add("Empty Chair", 3 * game.followersLost, 0);

  if (names.includes("Last Supper")) multiply("Last Supper", 2);
  if (game.idol.name === "Honest Scale" && dread === appetiteOf(game)) multiply("Honest Scale", 3);
  if (game.idol.name === "Widow's Net" && game.followersLost) {
    multiply("Widow's Net", 1 + Math.round(WIDOW_SCORE_PER_LOSS * 100 * game.followersLost) / 100);
  }
  if (hasRelic(game, "ledger")) multiply("Hungry Ledger", 2);
  if (hasRelic(game, "choir") && names.length) multiply("Choir of Bones", 1.5);

  return { devotion, dread, score: Math.floor(devotion * dread * score), names, bonuses, tide: tideRise(game, dread) };
}

function tideRise(game, dread) {
  const rise = Math.max(0, dread - appetiteOf(game))
    + (twistOf(game).id === "restless" ? 2 : 0)
    - (hasRelic(game, "stone") ? 2 : 0)
    - (game.character.id === "cartographer" || game.residents.includes("diver") ? 1 : 0)
    - Math.floor((game.perks.tide ?? 0) / 3);
  return Math.min(Math.max(0, rise), tideForecast(game).length);
}

function makeEnding(game, cause) {
  const drowned = game.grid.filter((cell) => cell.flooded).length;
  const causeText = cause === "reckoning" ? "the New Moon Reckoning" : "two unpaid tithes";
  const waterBand = drowned > 12 ? 2 : drowned > 5 ? 1 : 0;
  const fate = waterBand === 2 ? "The old idol vanished beneath the deep." : waterBand === 1
    ? "The harbor bells still rang from the flooded roofs." : "The island's highest path stayed above the waves.";
  const legacy = followerCount(game) > 4
    ? "The surviving congregation carried the island's customs elsewhere."
    : followerCount(game) > 0 ? "A handful of survivors kept the old rites alive." : "No living voice remained to remember the rites.";
  const characterFates = {
    ferryman: "The Ferryman took one final passenger beyond the horizon.",
    bellkeeper: "The Bellkeeper rang a last, unanswered note across the water.",
    cartographer: "The Cartographer marked this place as a new and shifting sea.",
    shipwright: "The Shipwright's unfinished vessel became the island's final monument.",
  };
  const names = {
    ferryman: ["The Last Crossing", "The Lantern Wake", "The Passage Below"],
    bellkeeper: ["The Unanswered Chime", "The Drowned Bell", "The Last Resonance"],
    cartographer: ["The Vanishing Shore", "The Map of Rain", "The Uncharted Deep"],
    shipwright: ["The Harbor's Last Vessel", "The Floodmark Fleet", "The Ship Beneath"],
  };
  const title = `${game.character.name} · ${names[game.character.id][waterBand]} · ${cause === "reckoning" ? "Reckoning" : "Undertow"}`;
  const text = `${characterFates[game.character.id]} ${fate} ${legacy} The voyage ended with ${game.total.toLocaleString("en-US")} points after ${game.day + 1} days.`;
  return {
    id: `${game.character.id}-${cause}-${waterBand}-${game.day + 1}-${game.total}-${followerCount(game)}`,
    title,
    text,
    cause: causeText,
  };
}

// --- Sail --------------------------------------------------------------------

function takeFromDeck(game) {
  if (!game.deck.length) game.deck = makeDeck(game);
  return game.deck.pop();
}

function drawCatch(game) {
  if (!canDraw(game)) return;
  const card = takeFromDeck(game);
  game.hold.push(card);
  game.sailDrawCount++;
  if (!card.omen) {
    game.log = `Haul: ${CATCH_NAMES[card.depth]}.`;
  } else if (!game.omenDrawn) {
    game.omenDrawn = true;
    game.log = "An Omen marks the water. A second Omen will end the sail.";
  } else {
    game.sailDrawCount = drawLimit(game);
    if (hasRelic(game, "candle")) {
      card.dread *= 2;
      game.log = `A second Omen rose. The Black Candle doubled it: ${CATCH_NAMES[card.depth]}, ${card.dread} Dread.`;
    } else {
      const deepest = [...game.hold].sort((a, b) => b.dread - a.dread)[0];
      game.hold = game.hold.filter((item) => item !== deepest);
      game.log = `A second Omen rose. The deepest catch was lost: ${CATCH_NAMES[deepest.depth]}.`;
    }
  }
}

function cookSwap(game) {
  if (!canCook(game)) return;
  const discarded = game.hold.pop();
  const replacement = takeFromDeck(game);
  game.deck.unshift(discarded);
  game.hold.push(replacement);
  game.cookUsed = true;
  game.log = `The Cook traded your newest catch for a ${CATCH_NAMES[replacement.depth]}.`;
}

function returnToShore(game) {
  game.bonusDraws = 0;
  game.phase = "build";
  game.log = "The boat is ashore. What will you raise?";
}

// --- Build -------------------------------------------------------------------

function rollBuilding(game) {
  if (game.pending || game.buildsLeft < 1) return;
  game.buildsLeft--;
  setPending(game, DIE[Math.floor(game.random.dice() * DIE.length)]);
}

// A reroll replaces the building waiting to be placed, always with another kind.
function rerollBuilding(game) {
  if (!canReroll(game)) return;
  const others = DIE.filter((name) => name !== game.pending.name);
  game.masonRerollUsed = true;
  setPending(game, others[Math.floor(game.random.dice() * others.length)]);
}

function setPending(game, name) {
  game.pending = { name, squares: BUILDINGS[name].squares, anchor: null };
  const fits = [0, 1, 2, 3].some((turns) => {
    let squares = game.pending.squares;
    for (let i = 0; i < turns; i++) squares = turnSquares(squares);
    return game.grid.some((_, index) => footprint(game, index, squares));
  });
  game.log = fits
    ? `You rolled a ${name}. Tap a marked square to place it.`
    : `You rolled a ${name}, but no dry ground can hold it.`;
}

const turnSquares = (squares) => squares.map(([x, y]) => [-y, x]);

function rotatePending(game) {
  game.pending.squares = turnSquares(game.pending.squares);
  if (game.pending.anchor !== null && !footprint(game, game.pending.anchor)) game.pending.anchor = null;
}

// The squares the pending building would cover from this anchor, or null if it can't go there.
function footprint(game, anchor, squares = game.pending.squares) {
  const x = anchor % GRID_SIZE;
  const y = Math.floor(anchor / GRID_SIZE);
  const indices = [];
  for (const [dx, dy] of squares) {
    if (x + dx < 0 || x + dx >= GRID_SIZE || y + dy < 0 || y + dy >= GRID_SIZE) return null;
    const index = (y + dy) * GRID_SIZE + x + dx;
    if (index === IDOL_CELL || game.grid[index].flooded || game.grid[index].building) return null;
    indices.push(index);
  }
  if (game.pending.name === "Dock" && !indices.some(isShore)) return null;
  return indices;
}

function placeBuilding(game) {
  const { name, anchor } = game.pending;
  const indices = anchor === null ? null : footprint(game, anchor);
  if (!indices) return;
  const building = { id: game.nextBuildingId++, name };
  for (const index of indices) game.grid[index].building = building;
  game.pending = null;
  game.log = `The ${name} stands.`;
  if (name === "Hut") {
    const trade = TRADES[Math.floor(game.random.hut() * TRADES.length)];
    game.followers[trade]++;
    game.log += ` A ${trade} moved in.`;
  }
}

function beginRitual(game) {
  game.pending = null;
  game.selected.clear();
  game.phase = "ritual";
  game.log = "The idol is listening.";
}

// --- Ritual and aftermath ----------------------------------------------------

function toggleCard(game, id) {
  if (game.phase !== "ritual") return;
  if (game.selected.has(id)) game.selected.delete(id);
  else if (game.selected.size < playLimit(game)) game.selected.add(id);
}

function loseFollower(game) {
  const trade = TRADES.find((name) => game.followers[name] > 0);
  if (!trade) return null;
  game.followers[trade]--;
  game.followersLost++;
  if (game.idol.name === "Widow's Net") game.bonusDraws = 3;
  return trade;
}

function playRitual(game) {
  const cards = selectedCards(game);
  if (!cards.length) return;
  const tithe = titheOf(game);
  const result = calculateResult(game, cards);
  result.tithe = tithe;
  result.paid = result.score >= tithe;
  game.result = result;
  game.total += result.score;
  game.history.push(result.paid);
  game.hold = game.hold.filter((card) => !game.selected.has(card.id));
  game.selected.clear();

  const notes = [];
  if (result.names.includes("Last Supper")) notes.push(`The Last Supper claimed a ${loseFollower(game)}.`);

  if (result.paid) {
    game.failures = 0;
    notes.push("The tithe was met.");
  } else {
    game.failures++;
    const reckoning = twistOf(game).id === "reckoning";
    if (reckoning || game.failures >= MAX_FAILURES) {
      game.phase = "ended";
      notes.push(reckoning ? "The Reckoning went unpaid. The sea takes the island." : "Two tithes in a row went unpaid. The sea takes the island.");
      game.log = notes.join(" ");
      game.ending = makeEnding(game, reckoning ? "reckoning" : "undertow");
      return;
    }
    notes.push("The tithe went unpaid.");
    const lost = loseFollower(game);
    if (lost) notes.push(`A ${lost} was taken instead.`);
  }

  for (const index of tideForecast(game).slice(0, result.tide)) game.grid[index].flooded = true;
  notes.push(result.tide ? `The tide rose ${result.tide} square${result.tide === 1 ? "" : "s"}.` : "The island held the water.");
  if (game.day === MONTH_LENGTH - 1) notes.push("You survived the month. Beyond it lies the Endless Undertow.");

  if (result.paid) {
    const unowned = shuffle(RELICS, game.random.relics).filter((relic) => !hasRelic(game, relic.id));
    game.relicOffer = unowned.slice(0, Math.min(5, 3 + Math.floor((game.perks.fortune ?? 0) / 2)));
  }
  game.phase = "aftermath";
  game.log = notes.join(" ");
}

// With a full altar, the relic named by dropId makes room for the new one.
function takeRelic(game, id, dropId) {
  const relic = game.relicOffer.find((offer) => offer.id === id);
  if (!relic) return;
  if (game.relics.length >= RELIC_LIMIT) {
    if (!hasRelic(game, dropId)) return;
    game.relics = game.relics.filter((owned) => owned.id !== dropId);
    if (dropId === "ledger") game.ledgerDebt = 0;
  }
  game.relics.push(relic);
  game.relicOffer = [];
}

function nextDay(game) {
  game.day++;
  if (hasRelic(game, "ledger")) game.ledgerDebt++;
  startDay(game);
}
