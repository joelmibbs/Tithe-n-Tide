// Waves and bells, synthesised so the game needs no audio files.

let audio = null;

// Browsers only allow sound after a tap, so this runs when a run begins.
function startSound() {
  if (records.muted) return;
  if (audio) {
    audio.resume();
    return;
  }
  audio = new AudioContext();
  const noise = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const waves = new AudioBufferSourceNode(audio, { buffer: noise, loop: true });
  const filter = new BiquadFilterNode(audio, { type: "lowpass", frequency: 420 });
  const volume = new GainNode(audio, { gain: 0.05 });
  const swell = new OscillatorNode(audio, { frequency: 0.11 });
  const swellDepth = new GainNode(audio, { gain: 0.03 });
  waves.connect(filter).connect(volume).connect(audio.destination);
  swell.connect(swellDepth).connect(volume.gain);
  waves.start();
  swell.start();
}

function toggleSound() {
  records.muted = !records.muted;
  saveRecords();
  if (records.muted) audio?.suspend();
  else startSound();
}

function ringBell(pitch, seconds = 2.5) {
  if (!audio || records.muted) return;
  const now = audio.currentTime;
  [1, 2.02, 2.76, 5.4].forEach((overtone, i) => {
    const tone = new OscillatorNode(audio, { frequency: pitch * overtone });
    const volume = new GainNode(audio, { gain: 0.12 / (i + 1) });
    volume.gain.exponentialRampToValueAtTime(0.0001, now + seconds / (i + 1));
    tone.connect(volume).connect(audio.destination);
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
