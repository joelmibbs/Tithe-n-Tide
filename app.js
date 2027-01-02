// Draws the game and turns taps into moves. The rules live in game.js.

const FORECAST_SHOWN = 5;
const $ = (id) => document.getElementById(id);
const format = (number) => number.toLocaleString("en-US");
const titleCase = (text) => text[0].toUpperCase() + text.slice(1);

let game;
let bestBefore;
let chosenMode = "free";
let incomingRelic = null; // the relic waiting for a place on a full altar
let talliedResult = null; // the last result whose score has been counted up

// The Undertow has its own music, whichever mode the run began in.
function tuneFor(game) {
  if ($("idolDialog").open) return TITLE_TUNE;
  if (game.phase === "ended") return ENDED_TUNE;
  return TUNES[game.day >= MONTH_LENGTH ? "undertow" : game.mode][game.phase];
}

function startRun(idol) {
  const seed = chosenMode === "daily" ? `daily-${todayKey()}` : undefined;
  const character = CHARACTERS.find((item) => item.id === records.progress.selectedCharacter) ?? CHARACTERS[0];
  game = newGame({
    idol, character, mode: chosenMode, seed,
    perks: records.progress.perkRanks,
    residents: records.progress.residents,
  });
  bestBefore = bestFor(recordKey(game));
  incomingRelic = null;
  render();
}

function act(move, sound) {
  move(game);
  if (sound) SOUNDS[sound]();
  render();
}

// --- Drawing -----------------------------------------------------------------

function render() {
  const focused = document.activeElement?.id;
  const twist = twistOf(game);
  const best = bestFor(recordKey(game));
  $("modeLabel").textContent = game.mode === "daily" ? `Daily Tide · ${game.seed.slice(6)}` : "The Undertow awaits";
  $("dayLabel").textContent = `Day ${game.day + 1}`;
  $("characterLabel").textContent = game.character.name;
  $("moonLabel").textContent = MOONS[game.day % MONTH_LENGTH];
  $("titheValue").textContent = format(titheOf(game));
  $("appetiteValue").textContent = appetiteOf(game);
  $("followerValue").textContent = followerCount(game);
  $("failureValue").textContent = `${game.failures} / ${MAX_FAILURES}`;
  $("totalValue").textContent = format(game.total);
  $("bestValue").textContent = best ? `Day ${best.day}` : "–";
  $("bestValue").title = best ? `${format(best.total)} points` : "";
  $("levelValue").textContent = records.progress.level;
  $("phaseLabel").textContent = titleCase(game.phase);
  $("actionTitle").textContent = game.phase === "ended" ? "Run Ended" : titleCase(game.phase);
  $("holdCount").textContent = `${game.hold.length} / ${HOLD_LIMIT}`;
  $("idolButton").textContent = `Idol: ${game.idol.name}`;
  $("idolButton").disabled = idolLocked();
  $("idolButton").title = idolLocked() ? "The idol is fixed once the run begins." : "Choose a starting idol";
  $("soundButton").textContent = `Sound: ${records.muted ? "off" : "on"}`;
  $("musicButton").textContent = `Music: ${records.musicOff ? "off" : "on"}`;
  playMusic(tuneFor(game));
  $("twist").className = `twist ${twist.id}`;
  $("twist").innerHTML = `<strong>${twist.name}</strong><span>${twist.description}</span>`;
  $("powers").innerHTML = [game.idol, ...game.relics]
    .map((power) => `<div class="power"><strong>${power.name}</strong><span>${power.description}</span></div>`)
    .join("");
  document.body.dataset.mood = game.phase === "ended" ? "drowned" : game.failures || twist === RECKONING ? "uneasy" : "calm";

  const result = calculateResult(game, selectedCards(game));
  renderGrid(game.phase === "ritual" && game.selected.size ? result.tide : 0);
  renderPlacement();
  renderHand();
  renderAction(result);
  $("devotionPreview").textContent = result.devotion;
  $("dreadPreview").textContent = result.dread;
  $("scorePreview").textContent = format(result.score);
  if (focused) $(focused)?.focus({ preventScroll: true });
}

function idolLocked() {
  return game.day > 0 || game.phase !== "sail" || game.sailDrawCount > 0;
}

function renderGrid(rising) {
  const forecast = tideForecast(game);
  const shown = Math.max(FORECAST_SHOWN, rising);
  const ghost = game.pending && game.pending.anchor !== null ? footprint(game, game.pending.anchor) : [];
  $("islandGrid").replaceChildren(...game.grid.map((cell, index) => {
    const el = document.createElement("button");
    const name = index === IDOL_CELL ? "Idol" : cell.building?.name;
    const order = forecast.indexOf(index);
    const fits = Boolean(game.pending) && footprint(game, index) !== null;
    const notes = [name ?? (cell.flooded ? "Water" : "Dry ground")];
    el.type = "button";
    el.id = `cell-${index}`;
    el.className = "cell";
    el.disabled = !fits;
    if (name) {
      el.classList.add("building");
      el.dataset.building = name;
    }
    if (cell.flooded) {
      el.classList.add("flooded");
      if (name) notes.push("flooded");
    }
    if (order >= 0 && order < shown) {
      el.innerHTML = `<span class="tide-mark">${order + 1}</span>`;
      notes.push(`floods ${order + 1} from now`);
      if (order < rising) el.classList.add("rising");
    }
    if (fits) el.classList.add("fits");
    if (ghost.includes(index)) el.classList.add("ghost");
    el.title = notes.join(", ");
    el.setAttribute("aria-label", `Row ${Math.floor(index / GRID_SIZE) + 1}, column ${(index % GRID_SIZE) + 1}: ${el.title}`);
    el.addEventListener("click", () => act(() => { game.pending.anchor = index; }));
    return el;
  }));

  const built = [...new Set(game.grid.filter((cell) => cell.building).map((cell) => cell.building.name))];
  const pairs = neighbourPairs(game);
  $("buildingNotes").innerHTML = built.map((name) => `<b>${name}:</b> ${BUILDINGS[name].description}`).join("<br>")
    + (pairs ? `<br><b>Neighbours:</b> +${pairs * NEIGHBOUR_DEVOTION} Devotion.` : "");
}

// Sits under the island so the controls stay beside the squares on a phone.
function renderPlacement() {
  const { pending } = game;
  $("placement").innerHTML = pending
    ? `<p><b>${pending.name}</b> ${BUILDINGS[pending.name].description}</p>
      <div class="button-row">
        <button id="placeButton" class="primary-button" ${pending.anchor === null ? "disabled" : ""}>Build here</button>
        ${pending.squares.length > 1 ? '<button id="rotateButton" class="ghost-button">Rotate</button>' : ""}
      </div>`
    : "";
  onClick("placeButton", () => act(placeBuilding, "build"));
  onClick("rotateButton", () => act(rotatePending));
}

function renderHand() {
  $("hand").replaceChildren(...allCards(game).map((card) => {
    const el = document.createElement("button");
    const selected = game.selected.has(card.id);
    el.type = "button";
    el.id = card.id;
    el.className = `game-card ${card.type}-card${selected ? " selected" : ""}`;
    el.setAttribute("aria-pressed", selected);
    el.innerHTML = card.type === "catch"
      ? `<span class="kind">Catch · Depth ${card.depth}${card.omen ? " · Omen" : ""}</span><strong>${CATCH_NAMES[card.depth]}</strong><span class="value">${card.dread} Dread</span>`
      : `<span class="kind">Follower</span><strong>${card.trade}</strong><span class="value">${card.devotion} Devotion</span>`;
    el.addEventListener("click", () => act(() => toggleCard(game, card.id)));
    return el;
  }));
}

function onClick(id, handler) {
  $(id)?.addEventListener("click", handler);
}

function renderAction(result) {
  const views = { sail: renderSail, build: renderBuild, ritual: renderRitual, aftermath: renderAftermath, ended: renderEnded };
  views[game.phase](result);
}

const stat = (label, value) => `<div><span>${label}</span><strong>${value}</strong></div>`;
const logBox = () => `<div class="log" aria-live="polite">${game.log}</div>`;

function renderSail() {
  const next = game.deck.at(-1);
  $("actionBody").innerHTML = `
    <p class="action-copy">Draw catch cards, risk a second Omen, and decide when to turn for shore.</p>
    <div class="stat-row">
      ${stat("Drawn", `${game.sailDrawCount} / ${drawLimit(game)}`)}
      ${stat("Omens seen", game.omenDrawn ? "1+" : "0")}
      ${stat("Hold", `${game.hold.length} / ${HOLD_LIMIT}`)}
    </div>
    ${hasRelic(game, "hook") && next ? `<p class="hook">The Glass Hook shows: <b>${CATCH_NAMES[next.depth]}</b>, depth ${next.depth}${next.omen ? ", an Omen" : ""}.</p>` : ""}
    <div class="button-row">
      <button id="drawButton" class="primary-button" ${canDraw(game) ? "" : "disabled"}>Draw Catch</button>
      <button id="cookButton" class="ghost-button" ${canCook(game) ? "" : "disabled"}>${game.cookUsed ? "Cook Swap (used)" : "Cook Swap"}</button>
      <button id="toBuildButton" class="ghost-button">Return to shore</button>
    </div>
    ${logBox()}`;
  onClick("drawButton", () => act(drawCatch, next?.omen ? "omen" : "draw"));
  onClick("cookButton", () => act(cookSwap, "draw"));
  onClick("toBuildButton", () => act(returnToShore));
}

function renderBuild() {
  const canRoll = !game.pending && game.buildsLeft > 0;
  $("actionBody").innerHTML = `
    <p class="action-copy">Roll for a building, then place it on the island. Each pair of touching buildings of different kinds gives +${NEIGHBOUR_DEVOTION} Devotion. Numbered squares flood first.</p>
    <div class="button-row">
      <button id="rollButton" class="primary-button" ${canRoll ? "" : "disabled"}>Roll for Building (${game.buildsLeft} left)</button>
      ${canReroll(game) ? '<button id="rerollButton" class="ghost-button">Mason Reroll</button>' : ""}
      <button id="toRitualButton" class="ghost-button">${game.pending ? "Abandon it and begin Ritual" : "Begin Ritual"}</button>
    </div>
    ${logBox()}`;
  onClick("rollButton", () => act(rollBuilding, "build"));
  onClick("rerollButton", () => act(rerollBuilding, "build"));
  onClick("toRitualButton", () => act(beginRitual));
}

function renderRitual(result) {
  const empty = !game.selected.size;
  const appetite = appetiteOf(game);
  $("actionBody").innerHTML = `
    <p class="action-copy">${empty ? "Select at least one card to play the ritual." : `${game.selected.size} of ${playLimit(game)} cards chosen.`} ${result.names.length ? `Detected: ${result.names.join(", ")}.` : "No named hand yet."}</p>
    <div class="stat-row">
      ${stat("Score", format(result.score))}
      ${stat("Dread / Appetite", `${result.dread} / ${appetite}`)}
      ${stat("Tide will rise", empty ? "–" : result.tide)}
    </div>
    <ul class="bonuses">${result.bonuses.map((bonus) => `<li>${bonus}</li>`).join("")}</ul>
    <div class="button-row">
      <button id="playRitualButton" class="primary-button" ${empty ? "disabled" : ""}>Play Ritual</button>
      <button id="clearSelectionButton" class="ghost-button" ${empty ? "disabled" : ""}>Clear Selection</button>
    </div>
    ${logBox()}`;
  onClick("playRitualButton", () => {
    playRitual(game);
    recordRitual(game);
    if (game.phase === "ended") game.reward = recordVoyage(game);
    SOUNDS[game.result.paid ? "paid" : "unpaid"]();
    render();
  });
  onClick("clearSelectionButton", () => act(() => game.selected.clear()));
}

// --- After the ritual --------------------------------------------------------

function tallyMarkup() {
  const { devotion, dread, tithe } = game.result;
  return `
    <div class="tally">
      <span>${devotion} Devotion × ${dread} Dread</span>
      <strong id="tallyScore"></strong>
      <div class="tally-track"><div id="tallyBar"></div></div>
      <span>Tithe ${format(tithe)}</span>
    </div>`;
}

// Counts the score up once per ritual; later redraws show the final number.
function runTally() {
  const { result } = game;
  const number = $("tallyScore");
  const bar = $("tallyBar");
  const show = (share) => {
    const score = Math.round(result.score * share);
    number.textContent = format(score);
    bar.style.width = `${Math.min(100, (score / result.tithe) * 100)}%`;
    bar.classList.toggle("paid", score >= result.tithe);
  };
  if (talliedResult === result || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    show(1);
    return;
  }
  talliedResult = result;
  show(0);
  const start = performance.now();
  const step = (now) => {
    if (!number.isConnected) return;
    const share = Math.min(1, Math.max(0, now - start) / 1100);
    show(1 - (1 - share) ** 3);
    if (share < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const relicButton = (relic, prefix) =>
  `<button id="${prefix}-${relic.id}" class="idol-choice"><strong>${relic.name}</strong><span>${relic.description}</span></button>`;

function relicMarkup() {
  if (incomingRelic) {
    return `<h3>Your altar is full. Give up a relic for the ${incomingRelic.name}?</h3>
      <div class="idol-choices">${game.relics.map((relic) => relicButton(relic, "drop")).join("")}</div>
      <div class="button-row"><button id="keepButton" class="ghost-button">Keep my relics</button></div>`;
  }
  if (!game.relicOffer.length) return "";
  return `<h3>The sea offers a relic. Choose one.</h3>
    <div class="idol-choices">${game.relicOffer.map((relic) => relicButton(relic, "relic")).join("")}</div>`;
}

function renderAftermath() {
  const offered = game.relicOffer.length > 0;
  $("actionBody").innerHTML = `
    ${tallyMarkup()}
    <p class="result-copy" aria-live="polite">${game.log}</p>
    ${relicMarkup()}
    ${incomingRelic ? "" : `<div class="button-row"><button id="nextDayButton" class="${offered ? "ghost-button" : "primary-button"}">${offered ? "Leave the relics" : "Next Day"}</button></div>`}`;
  runTally();
  for (const relic of game.relicOffer) {
    onClick(`relic-${relic.id}`, () => {
      if (game.relics.length < RELIC_LIMIT) {
        act(() => takeRelic(game, relic.id), "relic");
      } else {
        incomingRelic = relic;
        render();
      }
    });
  }
  if (incomingRelic) {
    for (const relic of game.relics) {
      onClick(`drop-${relic.id}`, () => {
        takeRelic(game, incomingRelic.id, relic.id);
        incomingRelic = null;
        SOUNDS.relic();
        render();
      });
    }
  }
  onClick("keepButton", () => { incomingRelic = null; render(); });
  onClick("nextDayButton", () => act(nextDay));
}

function renderEnded() {
  const isBest = beats({ day: game.day + 1, total: game.total }, bestBefore);
  $("actionBody").innerHTML = `
    ${tallyMarkup()}
    <div class="ending-card"><span>Voyage ending · ${game.ending.cause}</span><h3>${game.ending.title}</h3><p>${game.ending.text}</p></div>
    <p class="result-copy" aria-live="polite">${game.log}</p>
    <div class="stat-row">
      ${stat("Reached", `Day ${game.day + 1}`)}
      ${stat("Total score", format(game.total))}
      ${stat("Best", isBest ? "New best!" : `Day ${bestBefore.day}`)}
    </div>
    <p class="result-copy">The harbor gained ${game.reward?.earned ?? 0} XP${game.reward?.level > game.reward?.oldLevel ? ` and reached level ${game.reward.level}` : ""}.</p>
    <textarea id="shareText" class="share-text" rows="3" readonly aria-label="Result to share">${shareText(game)}</textarea>
    <div class="button-row">
      <button id="restartButton" class="primary-button">Start Another Run</button>
      <button id="shareButton" class="ghost-button">Copy Result</button>
    </div>`;
  runTally();
  onClick("restartButton", openStart);
  onClick("shareButton", async () => {
    try {
      await navigator.clipboard.writeText(shareText(game));
      $("shareButton").textContent = "Copied";
    } catch {
      $("shareText").select();
      $("shareButton").textContent = "Selected, now copy it";
    }
  });
}

// --- Starting a run ----------------------------------------------------------

function setMode(mode) {
  chosenMode = mode;
  $("freeMode").setAttribute("aria-pressed", mode === "free");
  $("dailyMode").setAttribute("aria-pressed", mode === "daily");
  const best = bestFor(mode === "daily" ? `daily-${todayKey()}` : "free");
  const record = best ? ` Your best: Day ${best.day}, ${format(best.total)} points.` : "";
  $("modeNote").textContent = (mode === "daily"
    ? "Everyone gets the same sea today. It changes at midnight UTC."
    : "A new random sea every run.") + record;
}

function openStart() {
  setMode(chosenMode);
  renderCharacterChoices();
  $("idolDialog").showModal();
  playMusic(tuneFor(game));
}

function renderCharacterChoices() {
  $("characterChoices").innerHTML = CHARACTERS.map((character) => {
    const unlocked = records.progress.unlockedCharacters.includes(character.id);
    const selected = records.progress.selectedCharacter === character.id;
    return `<button type="button" class="idol-choice${selected ? " selected-choice" : ""}" data-character="${character.id}" ${unlocked ? "" : "disabled"}>
      <strong>${character.name}${unlocked ? "" : ` · Harbor level ${character.unlockLevel}`}</strong><span>${character.quirk}</span></button>`;
  }).join("");
  $("characterChoices").querySelectorAll("[data-character]").forEach((button) => {
    button.addEventListener("click", () => {
      records.progress.selectedCharacter = button.dataset.character;
      saveRecords();
      renderCharacterChoices();
    });
  });
}

function renderProgression() {
  const profile = records.progress;
  const nextLevelXp = 50 * profile.level * (profile.level + 1);
  const levelStartXp = 50 * (profile.level - 1) * profile.level;
  const levelProgress = Math.max(0, Math.min(100, ((profile.xp - levelStartXp) / (nextLevelXp - levelStartXp)) * 100));
  const tracks = PERK_TRACKS.map((track) => {
    const rank = profile.perkRanks[track.id] ?? 0;
    const next = track.perks[rank];
    return `<article class="perk-track">
      <div><strong>${track.name} <span>Rank ${rank}/20</span></strong><p>${track.description}</p></div>
      <button type="button" class="ghost-button perk-buy" data-perk="${track.id}" ${!next || profile.perkPoints < 1 ? "disabled" : ""}>${next ? `Improve · ${next.name}` : "Mastered"}</button>
    </article>`;
  }).join("");
  const residents = RESIDENTS.map((resident) => {
    const joined = profile.residents.includes(resident.id);
    return `<article class="resident-card${joined ? "" : " locked-resident"}">
      <strong>${resident.name}${joined ? "" : ` · Level ${resident.level}`}</strong>
      <span>${joined ? `${resident.ship} · ${resident.attraction}` : "A new resident will bring a ship and a town attraction."}</span>
      <small>${joined ? resident.effect : "Not yet discovered"}</small>
    </article>`;
  }).join("");
  const chronicle = profile.endings.length
    ? profile.endings.slice().reverse().map((ending) => `<article class="ending-entry"><strong>${ending.title}</strong><span>${ending.cause}</span><p>${ending.text}</p></article>`).join("")
    : '<p class="mode-note">No endings recorded yet. Each voyage leaves its own mark on the chronicle.</p>';
  $("progressContent").innerHTML = `
    <section class="progress-summary">
      <div><strong>Level ${profile.level}</strong><span>${format(profile.xp)} lifetime XP · ${profile.perkPoints} perk points</span></div>
      <div class="level-track"><div style="width:${levelProgress}%"></div></div>
      <span>${format(profile.xp)} / ${format(nextLevelXp)} XP to level ${profile.level + 1}</span>
      <p>Every level grants a point. Ten tracks contain 200 individually ranked upgrades.</p>
    </section>
    <h3>Residents, ships &amp; attractions</h3>
    <div class="resident-list">${residents}</div>
    <h3>Voyage chronicle · ${profile.endings.length} unique ending${profile.endings.length === 1 ? "" : "s"}</h3>
    <div class="ending-list">${chronicle}</div>
    <h3>Perk constellation</h3>
    <div class="perk-list">${tracks}</div>`;
  $("progressContent").querySelectorAll("[data-perk]").forEach((button) => {
    button.addEventListener("click", () => {
      buyPerk(button.dataset.perk);
      renderProgression();
      $("levelValue").textContent = profile.level;
    });
  });
}

function setupStart() {
  $("idolChoices").innerHTML = IDOLS.map((idol, i) => relicButton({ ...idol, id: i }, "idol")).join("");
  renderCharacterChoices();
  IDOLS.forEach((idol, i) => onClick(`idol-${i}`, () => {
    $("idolDialog").close();
    startRun(idol);
  }));
  $("idolDialog").addEventListener("submit", (event) => event.preventDefault());
  onClick("freeMode", () => setMode("free"));
  onClick("dailyMode", () => setMode("daily"));
  onClick("idolButton", openStart);
  onClick("progressButton", () => {
    renderProgression();
    $("progressDialog").showModal();
  });
  $("idolDialog").addEventListener("close", () => playMusic(tuneFor(game)));
  onClick("soundButton", () => { toggleSound(); render(); });
  onClick("musicButton", () => { toggleMusic(); render(); });
}

listenForSound();
setupStart();
startRun(IDOLS[0]);
openStart();
