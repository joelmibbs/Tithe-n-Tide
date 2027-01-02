// Waves and bells, synthesised so the game needs no audio files. Also wakes up the music.

let audio = null;
let noiseBuffer = null;
let effectsOut = null; // waves and bells go through here; the music has its own way out

function makeNoise(context) {
  const noise = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return noise;
}

// Browsers only allow sound after a tap, so this runs on every tap and does its work once.
function startSound() {
  if (audio) {
    if (audio.state !== "running") audio.resume();
    return;
  }
  audio = new AudioContext();
  noiseBuffer = makeNoise(audio);
  effectsOut = new GainNode(audio, { gain: records.muted ? 0 : 1 });
  effectsOut.connect(audio.destination);
  startWaves();
  setupMusic(audio);
  playMusic(wantedTune);
  setInterval(keepPlaying, 100);
}

function startWaves() {
  const waves = new AudioBufferSourceNode(audio, { buffer: noiseBuffer, loop: true });
  const filter = new BiquadFilterNode(audio, { type: "lowpass", frequency: 420 });
  const volume = new GainNode(audio, { gain: 0.05 });
  const swell = new OscillatorNode(audio, { frequency: 0.11 });
  const swellDepth = new GainNode(audio, { gain: 0.03 });
  waves.connect(filter).connect(volume).connect(effectsOut);
  swell.connect(swellDepth).connect(volume.gain);
  waves.start();
  swell.start();
}

function toggleSound() {
  records.muted = !records.muted;
  saveRecords();
  if (effectsOut) effectsOut.gain.value = records.muted ? 0 : 1;
}

// A hidden tab or a locked phone falls silent.
function listenForSound() {
  document.addEventListener("click", startSound);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) audio?.suspend();
    else audio?.resume();
  });
}

function ringBell(pitch, seconds = 2.5) {
  if (!audio || records.muted) return;
  const now = audio.currentTime;
  [1, 2.02, 2.76, 5.4].forEach((overtone, i) => {
    const tone = new OscillatorNode(audio, { frequency: pitch * overtone });
    const volume = new GainNode(audio, { gain: 0.12 / (i + 1) });
    volume.gain.exponentialRampToValueAtTime(0.0001, now + seconds / (i + 1));
    tone.connect(volume).connect(effectsOut);
    tone.start(now);
    tone.stop(now + seconds);
  });
}

const SOUNDS = {
  draw: () => ringBell(520, 0.35),
  omen: () => ringBell(138, 2),
  build: () => ringBell(210, 0.5),
  relic: () => ringBell(660, 1.8),
  paid: () => ringBell(330),
  unpaid: () => ringBell(82, 4),
};
