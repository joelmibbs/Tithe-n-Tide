// Plays the tunes in tunes.js on synthesised instruments, one bar at a time.

const MUSIC_VOLUME = 0.7;
const PHRASE_BARS = 4;
const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// With a decay the note is plucked and fades by itself; without one it sings for its full length.
const INSTRUMENTS = {
  concertina: { level: 0.07, attack: 0.03, cutoff: 1900, partials: [["sawtooth", 1, 1, -7], ["sawtooth", 1, 1, 7]] },
  whistle: { level: 0.15, attack: 0.04, cutoff: 5000, partials: [["triangle", 1, 1, 0], ["sine", 2, 0.25, 4]] },
  reed: { level: 0.11, attack: 0.07, cutoff: 1100, partials: [["sawtooth", 1, 1, -4], ["square", 0.5, 0.5, 4]] },
  musicbox: { level: 0.17, attack: 0.003, decay: 1.3, cutoff: 7000, partials: [["sine", 1, 1, 0], ["sine", 4, 0.22, 0]] },
  harp: { level: 0.055, attack: 0.004, decay: 0.7, cutoff: 2400, partials: [["triangle", 1, 1, 0]] },
  drone: { level: 0.018, attack: 0.3, cutoff: 800, partials: [["sawtooth", 1, 1, -6], ["sawtooth", 1, 1, 6]] },
  bass: { level: 0.2, attack: 0.008, decay: 0.6, cutoff: 700, partials: [["triangle", 1, 1, 0], ["sine", 2, 0.3, 0]] },
  hammer: { level: 0.035, attack: 0.002, decay: 0.12, cutoff: 6000, partials: [["sine", 1, 1, 0], ["sine", 2.76, 0.6, 0]] },
};

let musicOut = null; // everything musical goes through here
let wantedTune = null;
let playing = null;
const phraseReached = new Map(); // so a tune picks up at the phrase it was left on

// --- Reading the score ---------------------------------------------------------

function midiOf(note) {
  const [, letter, accidental, octave] = note.match(/^([A-G])([#b]?)(\d)$/);
  return 12 * (Number(octave) + 1) + SEMITONES[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0);
}

const hertz = (midi) => 440 * 2 ** ((midi - 69) / 12);
// The note of this pitch class within the octave starting at `lowest`.
const lift = (midi, lowest) => lowest + ((((midi - lowest) % 12) + 12) % 12);

function readBar(text) {
  const [chord, ...notes] = text.trim().split(/\s+/);
  const minor = chord.endsWith("m");
  const root = midiOf(`${minor ? chord.slice(0, -1) : chord}2`);
  let step = 0;
  const melody = [];
  for (const note of notes) {
    const [name, length = "1"] = note.split(":");
    if (name !== "-") melody.push({ midi: midiOf(name), step, length: Number(length) });
    step += Number(length);
  }
  return { root, chord: [root, root + (minor ? 3 : 4), root + 7], melody, steps: step };
}

const readBars = (tune) => tune.bars.split("|").map(readBar);

// --- Instruments -----------------------------------------------------------------

function playNote(out, instrument, midi, at, seconds) {
  const { level, attack, decay, cutoff, partials } = INSTRUMENTS[instrument];
  const end = decay ? at + decay : at + seconds;
  const filter = new BiquadFilterNode(out.context, { type: "lowpass", frequency: cutoff });
  const volume = new GainNode(out.context, { gain: 0 });
  volume.gain.setValueAtTime(0, at);
  volume.gain.linearRampToValueAtTime(level, at + attack);
  if (decay) {
    volume.gain.exponentialRampToValueAtTime(0.0001, end);
  } else {
    volume.gain.setTargetAtTime(level * 0.75, at + attack, 0.2);
    volume.gain.setTargetAtTime(0, end - 0.05, 0.03);
  }
  filter.connect(volume).connect(out);
  for (const [type, ratio, share, detune] of partials) {
    const tone = new OscillatorNode(out.context, { type, detune, frequency: hertz(midi) * ratio });
    tone.connect(new GainNode(out.context, { gain: share })).connect(filter);
    tone.start(at);
    tone.stop(end + 0.15);
  }
}

function playDrum(out, hit, at) {
  if (hit === "h") playNote(out, "hammer", 86, at);
  if (hit !== "k" && hit !== "s") return;
  const volume = new GainNode(out.context, { gain: 0 });
  volume.gain.setValueAtTime(hit === "k" ? 0.26 : 0.03, at);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + (hit === "k" ? 0.22 : 0.07));
  if (hit === "k") {
    const skin = new OscillatorNode(out.context, { frequency: 120 });
    skin.frequency.setValueAtTime(120, at);
    skin.frequency.exponentialRampToValueAtTime(52, at + 0.14);
    skin.connect(volume).connect(out);
    skin.start(at);
    skin.stop(at + 0.25);
  } else {
    const shaker = new AudioBufferSourceNode(out.context, { buffer: noiseBuffer });
    shaker.connect(new BiquadFilterNode(out.context, { type: "highpass", frequency: 5000 })).connect(volume).connect(out);
    shaker.start(at, 0, 0.1);
  }
}

// Schedules one bar starting at `at` and returns when the next one begins.
function playBar(out, tune, bar, lead, at) {
  const step = 60 / tune.pace;
  for (const note of bar.melody) playNote(out, lead, note.midi, at + note.step * step, note.length * step * 0.94);
  for (let i = 0; i < tune.beats; i++) {
    const now = at + i * step;
    if (tune.bass[i] === "R") playNote(out, "bass", lift(bar.root, 40), now);
    if (tune.bass[i] === "5") playNote(out, "bass", lift(bar.root + 7, 40), now);
    if (tune.strum[i] === "x") bar.chord.forEach((midi, string) => playNote(out, "harp", lift(midi, 55), now + string * 0.012));
    if (tune.strum[i] === "-") bar.chord.forEach((midi) => playNote(out, "drone", lift(midi, 55), now, (tune.beats - i) * step));
    playDrum(out, tune.drum[i], now);
  }
  return at + tune.beats * step;
}

// --- The player --------------------------------------------------------------------

// A short echo gives the dry tones some sea air, and the compressor stops them clipping.
function setupMusic(context) {
  musicOut = new GainNode(context, { gain: MUSIC_VOLUME });
  const echo = new DelayNode(context, { delayTime: 0.31 });
  const feedback = new GainNode(context, { gain: 0.28 });
  const wet = new GainNode(context, { gain: 0.3 });
  const limiter = new DynamicsCompressorNode(context, { threshold: -14, ratio: 4 });
  musicOut.connect(limiter).connect(context.destination);
  musicOut.connect(echo).connect(wet).connect(limiter);
  echo.connect(feedback).connect(echo);
}

// Safe to call on every redraw: nothing happens while the same tune is wanted.
function playMusic(tune) {
  wantedTune = tune;
  const target = records.musicOff ? null : tune;
  if (!musicOut || playing?.tune === target) return;
  const now = audio.currentTime;
  if (playing) {
    const { out } = playing;
    out.gain.setTargetAtTime(0, now, 0.15);
    setTimeout(() => out.disconnect(), 1500);
  }
  playing = target && {
    tune: target,
    bars: readBars(target),
    bar: phraseReached.get(target) ?? 0,
    nextAt: now + 0.25,
    out: new GainNode(audio),
  };
  playing?.out.connect(musicOut);
}

// Keeps the next bar ready just before it is due.
function keepPlaying() {
  if (!playing || audio.state !== "running" || playing.nextAt > audio.currentTime + 0.5) return;
  const { tune, bars, bar, out } = playing;
  const lead = tune.lead[Math.floor(bar / bars.length) % tune.lead.length];
  playing.nextAt = playBar(out, tune, bars[bar % bars.length], lead, Math.max(playing.nextAt, audio.currentTime + 0.05));
  phraseReached.set(tune, bar - (bar % PHRASE_BARS));
  playing.bar++;
}

function toggleMusic() {
  records.musicOff = !records.musicOff;
  saveRecords();
  playMusic(wantedTune);
}
