const DAYS = [
  { tithe: 60, appetite: 5 },
  { tithe: 100, appetite: 6 },
  { tithe: 140, appetite: 7 },
  { tithe: 220, appetite: 8 },
];

const MOONS = ["Waxing Moon", "Half Moon", "Gibbous Moon", "New Moon"];

const IDOLS = [
  { name: "Honest Scale", description: "Match Appetite exactly to triple your score." },
  { name: "Widow's Net", description: "After losing a follower, draw up to 3 extra catches next day." },
  { name: "Barnacled Crown", description: "Flooded buildings keep working." },
];

const state = {
  day: 0,
  phase: "sail",
  followers: { Fisher: 3, Mason: 1, Cook: 1 },
  hold: [],
  deck: [],
  selected: new Set(),
  omenDrawn: false,
  sailDrawCount: 0,
  failures: 0,
  bonusDraws: 0,
  cookUsed: false,
  masonRerollUsed: false,
  idol: IDOLS[0],
  grid: Array.from({ length: 25 }, () => ({ flooded: false, building: null })),
  log: "The island has a dry edge and one ancient idol.",
};

const $ = (id) => document.getElementById(id);
const catchNames = ["", "Minnow", "Crab", "Gloam eel", "Leviathan bone", "Nameless thing"];

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeDeck() {
  const cards = [];
  for (let depth = 1; depth <= 5; depth++) {
    for (let copy = 1; copy <= 4; copy++) {
      cards.push({ id: `catch-${depth}-${copy}-${Math.random()}`, type: "catch", depth, omen: depth >= 4 });
    }
  }
  return shuffle(cards);
}

function followerCount() {
  return state.followers.Fisher + state.followers.Mason + state.followers.Cook;
}

function followerCards() {
  const cards = [];
  for (const trade of ["Fisher", "Mason", "Cook"]) {
    for (let i = 0; i < state.followers[trade]; i++) {
      cards.push({ id: `follower-${trade}-${i}`, type: "follower", trade, devotion: 4 });
    }
  }
  return cards;
}

function allCards() {
  return [...followerCards(), ...state.hold];
}

function idolLocked() {
  return state.day > 0 || state.phase !== "sail" || state.sailDrawCount > 0 || state.hold.length > 0;
}

function activeBuilding(name) {
  return state.grid.some((cell) => cell.building?.name === name && (state.idol.name === "Barnacled Crown" || !cell.flooded));
}

function render() {
  const day = DAYS[state.day];
  $("dayLabel").textContent = `Day ${state.day + 1}`;
  $("moonLabel").textContent = MOONS[state.day] ?? "New Moon";
  $("titheValue").textContent = day.tithe;
  $("appetiteValue").textContent = day.appetite;
  $("followerValue").textContent = followerCount();
  $("failureValue").textContent = `${state.failures} / 2`;
  $("phaseLabel").textContent = state.phase[0].toUpperCase() + state.phase.slice(1);
  $("idolButton").textContent = `Idol: ${state.idol.name}`;
  $("idolButton").disabled = idolLocked();
  $("idolButton").title = idolLocked() ? "The idol is fixed once the run begins." : "Choose a starting idol";
  $("holdCount").textContent = `${state.hold.length} / 7`;
  $("actionTitle").textContent = state.phase === "ended" ? "Run Ended" : state.phase[0].toUpperCase() + state.phase.slice(1);
  renderGrid();
  renderHand();
  renderAction();
  updatePreview();
}

function renderGrid() {
  const grid = $("islandGrid");
  grid.replaceChildren();
  state.grid.forEach((cell, index) => {
    const el = document.createElement("div");
    el.className = "cell";
    if (cell.flooded) el.classList.add("flooded");
    if (index === 12) {
      el.classList.add("building");
      el.dataset.building = "Idol";
      el.title = "Idol";
    } else if (cell.building) {
      el.classList.add("building");
      el.dataset.building = cell.building.name;
      el.title = `${cell.building.name}${cell.flooded ? " (flooded)" : ""}`;
    }
    grid.appendChild(el);
  });
}

function renderHand() {
  const hand = $("hand");
  hand.replaceChildren();
  for (const card of allCards()) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = `game-card ${card.type}-card${state.selected.has(card.id) ? " selected" : ""}`;
    el.innerHTML = card.type === "catch"
      ? `<span class="kind">Catch · Depth ${card.depth}${card.omen ? " · Omen" : ""}</span><strong>${catchNames[card.depth]}</strong><span class="value">${card.depth} Dread</span>`
      : `<span class="kind">Follower</span><strong>${card.trade}</strong><span class="value">4 Devotion</span>`;
    el.addEventListener("click", () => {
      if (state.phase !== "ritual") return;
      if (state.selected.has(card.id)) state.selected.delete(card.id);
      else if (state.selected.size < 5) state.selected.add(card.id);
      render();
    });
    hand.appendChild(el);
  }
}

function selectedCards() {
  return allCards().filter((card) => state.selected.has(card.id));
}

function calculateResult(cards) {
  const followers = cards.filter((card) => card.type === "follower");
  const catches = cards.filter((card) => card.type === "catch");
  let devotion = followers.reduce((sum, card) => sum + card.devotion, 0);
  let dread = catches.reduce((sum, card) => sum + card.depth, 0);
  const names = [];

  const trades = followers.map((card) => card.trade);
  if (followers.length >= 3 && trades.every((trade) => trade === trades[0])) {
    devotion += 10;
    names.push("Congregation");
  }
  const depths = catches.map((card) => card.depth);
  if (catches.length >= 3 && depths.every((depth) => depth === depths[0])) {
    dread += 5;
    names.push("Full Net");
  }
  const sorted = [...depths].sort((a, b) => a - b);
  if (catches.length >= 3 && sorted.every((depth, i) => i === 0 || depth === sorted[i - 1] + 1)) {
    devotion += 6;
    dread += 3;
    names.push("Procession");
  }
  if (followers.length >= 4 && catches.some((card) => card.depth === 5)) {
    names.push("Last Supper");
  }

  if (activeBuilding("Shrine")) devotion += 3;
  if (activeBuilding("Chapel")) {
    const huts = new Set(
      state.grid
        .filter((cell) => cell.building?.name === "Hut" && (state.idol.name === "Barnacled Crown" || !cell.flooded))
        .map((cell) => cell.building),
    );
    const hutCount = huts.size;
    if (hutCount >= 2) devotion += 8;
  }
  if (activeBuilding("Smokehouse") && activeBuilding("Dock")) dread += 5;

  let score = devotion * dread;
  if (names.includes("Last Supper")) score *= 2;
  if (state.idol.name === "Honest Scale" && dread === DAYS[state.day].appetite) score *= 3;
  return { devotion, dread, score, names };
}

function updatePreview() {
  const result = calculateResult(selectedCards());
  $("devotionPreview").textContent = result.devotion;
  $("dreadPreview").textContent = result.dread;
  $("scorePreview").textContent = result.score;
}

function renderAction() {
  const body = $("actionBody");
  if (state.phase === "sail") {
    const limit = drawLimit();
    const canDraw = state.sailDrawCount < limit && state.hold.length < 7;
    const canCook = state.followers.Cook > 0 && state.hold.length > 0 && !state.cookUsed;
    body.innerHTML = `
      <p class="action-copy">Draw catch cards, risk a second Omen, and decide when to turn for shore.</p>
      <div class="stat-row">
        <div><span>Drawn</span><strong>${state.sailDrawCount} / ${limit}</strong></div>
        <div><span>Omens seen</span><strong>${state.omenDrawn ? "1+" : "0"}</strong></div>
        <div><span>Hold</span><strong>${state.hold.length} / 7</strong></div>
      </div>
      <div class="button-row">
        <button id="drawButton" class="primary-button" ${canDraw ? "" : "disabled"}>Draw Catch</button>
        <button id="cookButton" class="ghost-button" ${canCook ? "" : "disabled"}>${state.cookUsed ? "Cook Swap (used)" : "Cook Swap"}</button>
        <button id="toBuildButton" class="ghost-button">Return to shore</button>
      </div>
      <div class="log">${state.log}</div>`;
    $("drawButton").addEventListener("click", drawCatch);
    $("cookButton").addEventListener("click", cookSwap);
    $("toBuildButton").addEventListener("click", () => { state.bonusDraws = 0; state.phase = "build"; render(); });
  } else if (state.phase === "build") {
    body.innerHTML = `
      <p class="action-copy">Roll the die to raise a building. Placement is automatic, choosing the first fitting dry space.</p>
      <div class="button-row">
        <button id="rollButton" class="primary-button">Roll for Building</button>
        ${state.followers.Mason > 0 && !state.masonRerollUsed ? '<button id="rerollButton" class="ghost-button">Mason Reroll</button>' : ""}
        <button id="toRitualButton" class="ghost-button">Begin Ritual</button>
      </div>
      <div class="log">${state.log}</div>`;
    $("rollButton").addEventListener("click", () => rollBuilding(false));
    if ($("rerollButton")) $("rerollButton").addEventListener("click", () => rollBuilding(true));
    $("toRitualButton").addEventListener("click", () => { state.phase = "ritual"; state.selected.clear(); render(); });
  } else if (state.phase === "ritual") {
    const cards = selectedCards();
    const result = calculateResult(cards);
    body.innerHTML = `
      <p class="action-copy">${cards.length ? "Choose up to 5 cards." : "Select at least one card to play the ritual."} ${result.names.length ? `Detected: ${result.names.join(", ")}.` : "No ritual hand bonus yet."}</p>
      <div class="stat-row">
        <div><span>Devotion</span><strong>${result.devotion}</strong></div>
        <div><span>Dread</span><strong>${result.dread}</strong></div>
        <div><span>Predicted</span><strong>${result.score}</strong></div>
      </div>
      <div class="button-row">
        <button id="playRitualButton" class="primary-button" ${cards.length ? "" : "disabled"}>Play Ritual</button>
        <button id="clearSelectionButton" class="ghost-button">Clear Selection</button>
      </div>
      <div class="log">${state.log}</div>`;
    $("playRitualButton").addEventListener("click", playRitual);
    $("clearSelectionButton").addEventListener("click", () => { state.selected.clear(); render(); });
  } else if (state.phase === "aftermath") {
    body.innerHTML = `
      <p class="action-copy">${state.log}</p>
      <div class="button-row"><button id="nextDayButton" class="primary-button">Next Day</button></div>`;
    $("nextDayButton").addEventListener("click", nextDay);
  } else {
    body.innerHTML = `
      <p class="action-copy">${state.log}</p>
      <div class="button-row"><button id="restartButton" class="primary-button">Start Another Run</button></div>`;
    $("restartButton").addEventListener("click", resetRun);
  }
}

function drawLimit() {
  return 4 + (state.followers.Fisher > 0 ? 1 : 0) + state.bonusDraws;
}

function drawCatch() {
  const limit = drawLimit();
  if (state.sailDrawCount >= limit) {
    state.log = "The boat is full for today.";
  } else if (state.hold.length >= 7) {
    state.log = "The hold is full; turn back or play the Cook.";
  } else {
    if (!state.deck.length) state.deck = makeDeck();
    const card = state.deck.pop();
    state.hold.push(card);
    state.sailDrawCount++;
    if (card.omen) {
      if (state.omenDrawn) {
        const deepest = [...state.hold].sort((a, b) => b.depth - a.depth)[0];
        state.hold = state.hold.filter((item) => item.id !== deepest.id);
        state.log = `A second Omen rose. The deepest catch was lost: ${catchNames[deepest.depth]}.`;
        state.sailDrawCount = limit;
      } else {
        state.omenDrawn = true;
        state.log = "An Omen marks the water. A second Omen will end the sail.";
      }
    } else {
      state.log = `Haul: ${catchNames[card.depth]}.`;
    }
  }
  render();
}

function cookSwap() {
  if (state.followers.Cook < 1 || !state.hold.length || state.cookUsed) return;
  if (!state.deck.length) state.deck = makeDeck();
  state.cookUsed = true;
  const discarded = state.hold.pop();
  state.deck.unshift(discarded);
  state.hold.push(state.deck.pop());
  state.log = "The Cook traded the newest catch for a fresh draw.";
  render();
}

function rollBuilding(isReroll = false) {
  if (isReroll) state.masonRerollUsed = true;
  const roll = Math.floor(Math.random() * 6) + 1;
  const place = (dice) => {
    const definitions = {
      1: { name: "Hut", squares: [[0, 0], [1, 0]] },
      2: { name: "Hut", squares: [[0, 0], [1, 0]] },
      3: { name: "Chapel", squares: [[0, 0], [1, 0], [0, 1]] },
      4: { name: "Smokehouse", squares: [[0, 0], [1, 0], [2, 0]] },
      5: { name: "Dock", squares: [[0, 0], [1, 0]] },
      6: { name: "Shrine", squares: [[0, 0]] },
    };
    const definition = definitions[dice];
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 5; x++) {
        if (definition.name === "Dock" && x !== 0 && x !== 3 && y !== 0 && y !== 4) continue;
        if (definition.squares.some(([dx, dy]) => x + dx > 4 || y + dy > 4)) continue;
        const indices = definition.squares.map(([dx, dy]) => (y + dy) * 5 + x + dx);
        if (indices.every((index) => index !== 12 && !state.grid[index].flooded && !state.grid[index].building)) {
          indices.forEach((index) => { state.grid[index].building = definition; });
          if (definition.name === "Hut") {
            const trade = ["Fisher", "Mason", "Cook"][Math.floor(Math.random() * 3)];
            state.followers[trade]++;
            state.log = `Rolled ${dice}: a Hut was placed and added a ${trade}.`;
          } else {
            state.log = `Rolled ${dice}: a ${definition.name} was placed.`;
          }
          return true;
        }
      }
    }
    state.log = `Rolled ${dice}: no dry space could fit the ${definition.name}.`;
    return false;
  };
  place(roll);
  render();
}

function playRitual() {
  const cards = selectedCards();
  if (!cards.length) {
    resolveAftermath(0, 0);
    return;
  }
  const result = calculateResult(cards);
  cards.filter((card) => card.type === "catch").forEach((card) => {
    state.hold = state.hold.filter((item) => item.id !== card.id);
  });
  if (result.names.includes("Last Supper") && followerCount() > 0) {
    const trade = ["Fisher", "Mason", "Cook"].find((name) => state.followers[name] > 0);
    state.followers[trade]--;
  }
  state.selected.clear();
  state.log = `${result.names.length ? result.names.join(", ") + ". " : ""}${result.devotion} Devotion × ${result.dread} Dread = ${result.score} against a Tithe of ${DAYS[state.day].tithe}.`;
  resolveAftermath(result.score, result.dread);
}

function resolveAftermath(score, dread) {
  const day = DAYS[state.day];
  if (score < day.tithe) {
    state.failures++;
    state.log += " The tithe went unpaid.";
    if (state.failures >= 2) {
      state.phase = "ended";
      state.log += " The final tithe was missed. The run ends.";
      render();
      return;
    }
    if (followerCount() > 0) {
      const trade = ["Fisher", "Mason", "Cook"].find((name) => state.followers[name] > 0);
      state.followers[trade]--;
      state.bonusDraws = state.idol.name === "Widow's Net" ? 3 : 0;
      state.log += ` A ${trade} was lost to survive.`;
    } else {
      state.log += " No follower was left to take the debt.";
    }
  } else {
    state.failures = 0;
    state.log += " The tithe was met.";
  }

  const excess = Math.max(0, dread - day.appetite);
  for (let i = 0; i < excess; i++) floodSquare();
  state.log += excess ? ` Tide rose ${excess} square${excess === 1 ? "" : "s"}.` : " The island held the water.";
  state.phase = "aftermath";
  render();
}

function floodSquare() {
  const edgeIndices = [];
  for (let i = 0; i < 25; i++) {
    const x = i % 5;
    const y = Math.floor(i / 5);
    if (x === 0 || y === 0 || x === 4 || y === 4) edgeIndices.push(i);
  }
  const dryEdges = edgeIndices.filter((index) => !state.grid[index].flooded && index !== 12);
  if (dryEdges.length) {
    state.grid[dryEdges[Math.floor(Math.random() * dryEdges.length)]].flooded = true;
    return;
  }
  const dryInland = state.grid.findIndex((cell, index) => !cell.flooded && index !== 12);
  if (dryInland >= 0) state.grid[dryInland].flooded = true;
}

function nextDay() {
  if (state.day >= DAYS.length - 1) {
    state.phase = "ended";
    state.log = "The final ritual is complete. The island survives another lunar month.";
    render();
    return;
  }
  state.day++;
  state.phase = "sail";
  state.sailDrawCount = 0;
  state.omenDrawn = false;
  state.selected.clear();
  state.deck = makeDeck();
  state.masonRerollUsed = false;
  state.cookUsed = false;
  state.log = "A new day begins at low tide.";
  render();
}

function resetRun() {
  state.day = 0;
  state.phase = "sail";
  state.followers = { Fisher: 3, Mason: 1, Cook: 1 };
  state.hold = [];
  state.deck = makeDeck();
  state.selected.clear();
  state.omenDrawn = false;
  state.sailDrawCount = 0;
  state.failures = 0;
  state.bonusDraws = 0;
  state.cookUsed = false;
  state.masonRerollUsed = false;
  state.idol = IDOLS[0];
  state.grid = Array.from({ length: 25 }, () => ({ flooded: false, building: null }));
  state.log = "The island has a dry edge and one ancient idol.";
  render();
}

function setupIdols() {
  $("idolChoices").replaceChildren();
  for (const idol of IDOLS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "idol-choice";
    button.innerHTML = `<strong>${idol.name}</strong><span>${idol.description}</span>`;
    button.addEventListener("click", () => {
      state.idol = idol;
      $("idolDialog").close();
      render();
    });
    $("idolChoices").appendChild(button);
  }
  $("idolButton").addEventListener("click", () => {
    if (!idolLocked()) $("idolDialog").showModal();
  });
}

state.deck = makeDeck();
setupIdols();
render();
$("idolDialog").showModal();
