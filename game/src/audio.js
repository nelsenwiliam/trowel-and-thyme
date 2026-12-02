// Tiny procedural sounds: short WebAudio blips, no audio files. Each event gets its own little
// phrase — a low thud for the hoe, a rising glug for water, a bright pluck for harvest, a coin
// arpeggio for a sale. Silent until the player first interacts (browsers block audio before
// that), and never louder than a whisper.

let context = null;

function ensure() {
  if (context) return context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
  } catch {
    return null;
  }
  return context;
}

function blip(frequency, start, duration, type, volume) {
  const audio = ensure();
  if (!audio) return;
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, audio.currentTime + start);
  gain.gain.setValueAtTime(0.0001, audio.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(volume, audio.currentTime + start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + start + duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start(audio.currentTime + start);
  oscillator.stop(audio.currentTime + start + duration + 0.05);
}

export function playSound(name) {
  if (name === 'plant') blip(320, 0, 0.12, 'triangle', 0.08);
  else if (name === 'water') { blip(520, 0, 0.1, 'sine', 0.06); blip(660, 0.08, 0.12, 'sine', 0.06); }
  else if (name === 'harvest') { blip(660, 0, 0.1, 'triangle', 0.08); blip(880, 0.07, 0.14, 'triangle', 0.08); }
  else if (name === 'sell') { blip(880, 0, 0.08, 'square', 0.04); blip(1108, 0.07, 0.08, 'square', 0.04); blip(1318, 0.14, 0.14, 'square', 0.04); }
  else if (name === 'day') { blip(392, 0, 0.15, 'sine', 0.06); blip(523, 0.12, 0.2, 'sine', 0.06); }
  else if (name === 'fail') blip(160, 0, 0.15, 'sawtooth', 0.04);
}
