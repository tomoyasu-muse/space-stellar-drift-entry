// Stellar Drift — synthesised WebAudio only: no audio files, everything is
// oscillators and filtered noise built at runtime. Created lazily on the
// first user gesture, so browsers never autoplay-block it.
export function createAudio() {
  return {
    ctx: null, master: null, muted: false,
    thrustGain: null, thrustFilter: null, thrustOsc: null,
    droneOsc1: null, droneOsc2: null, droneGain: null,
  };
}

function ensure(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return true;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  const ctx = new AC();
  audio.ctx = ctx;
  audio.master = ctx.createGain();
  audio.master.gain.value = 0.5;
  audio.master.connect(ctx.destination);

  // Engine hum: a low sawtooth through a low-pass, gain follows thrust.
  audio.thrustOsc = ctx.createOscillator();
  audio.thrustOsc.type = 'sawtooth';
  audio.thrustOsc.frequency.value = 52;
  audio.thrustFilter = ctx.createBiquadFilter();
  audio.thrustFilter.type = 'lowpass';
  audio.thrustFilter.frequency.value = 320;
  audio.thrustGain = ctx.createGain();
  audio.thrustGain.gain.value = 0;
  audio.thrustOsc.connect(audio.thrustFilter);
  audio.thrustFilter.connect(audio.thrustGain);
  audio.thrustGain.connect(audio.master);
  audio.thrustOsc.start();

  // Ambient drone: two detuned sines, very quiet, slow breathing.
  audio.droneOsc1 = ctx.createOscillator();
  audio.droneOsc1.type = 'sine';
  audio.droneOsc1.frequency.value = 55;
  audio.droneOsc2 = ctx.createOscillator();
  audio.droneOsc2.type = 'sine';
  audio.droneOsc2.frequency.value = 55.7;
  audio.droneGain = ctx.createGain();
  audio.droneGain.gain.value = 0.035;
  audio.droneOsc1.connect(audio.droneGain);
  audio.droneOsc2.connect(audio.droneGain);
  audio.droneGain.connect(audio.master);
  audio.droneOsc1.start();
  audio.droneOsc2.start();
  return true;
}

export function unlockAudio(audio) {
  ensure(audio);
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.5;
}

export function setThrust(audio, level, boost) {
  if (!audio.ctx || !audio.thrustGain) return;
  const t = audio.ctx.currentTime;
  audio.thrustGain.gain.setTargetAtTime(level * (boost ? 0.16 : 0.09), t, 0.08);
  audio.thrustOsc.frequency.setTargetAtTime(52 + level * (boost ? 60 : 28), t, 0.1);
  audio.thrustFilter.frequency.setTargetAtTime(280 + level * (boost ? 900 : 420), t, 0.1);
}

function blip(audio, freq, start, dur, type, vol) {
  if (!audio.ctx) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  gain.gain.setValueAtTime(0, ctx.currentTime + start);
  gain.gain.linearRampToValueAtTime(vol || 0.18, ctx.currentTime + start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + dur + 0.05);
}

export function playScanTick(audio) {
  if (!ensure(audio)) return;
  blip(audio, 880, 0, 0.09, 'sine', 0.1);
}

export function playDiscovery(audio) {
  if (!ensure(audio)) return;
  blip(audio, 523.25, 0, 0.22, 'sine', 0.2);
  blip(audio, 659.25, 0.09, 0.22, 'sine', 0.2);
  blip(audio, 783.99, 0.18, 0.4, 'sine', 0.22);
}

export function playMine(audio) {
  if (!ensure(audio)) return;
  blip(audio, 220, 0, 0.12, 'triangle', 0.16);
  blip(audio, 330, 0.07, 0.14, 'triangle', 0.14);
}

export function playDock(audio) {
  if (!ensure(audio)) return;
  blip(audio, 196, 0, 0.18, 'triangle', 0.2);
  blip(audio, 147, 0.1, 0.3, 'triangle', 0.18);
}

export function playAlarm(audio) {
  if (!ensure(audio)) return;
  blip(audio, 440, 0, 0.16, 'square', 0.07);
  blip(audio, 349, 0.16, 0.16, 'square', 0.07);
}

export function playWin(audio) {
  if (!ensure(audio)) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => blip(audio, f, i * 0.13, 0.5, 'sine', 0.2));
}

export function playLose(audio) {
  if (!ensure(audio)) return;
  [392, 311, 233].forEach((f, i) => blip(audio, f, i * 0.2, 0.5, 'triangle', 0.18));
}

export function playClick(audio) {
  if (!ensure(audio)) return;
  blip(audio, 660, 0, 0.06, 'sine', 0.12);
}
