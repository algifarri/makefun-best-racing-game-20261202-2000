// Every sound in the game, synthesised with WebAudio — no audio files.
// An engine hum that follows the car's speed, a skid hiss when the tyres
// let go, and short beeps for the countdown, the lap line and the finish.
export function makeAudio() {
  return {
    context: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    muted: false,
    started: false,
  };
}

function noiseBuffer(context) {
  const length = context.sampleRate;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Start the audio graph on the first user gesture (browsers demand one). */
export function startAudio(audio) {
  if (audio.started) return;
  try {
    const context = new (window.AudioContext || window.webkitAudioContext)();
    const engine = context.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 55;
    const engineGain = context.createGain();
    engineGain.gain.value = 0;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engine.connect(filter).connect(engineGain).connect(context.destination);
    engine.start();

    const skid = context.createBufferSource();
    skid.buffer = noiseBuffer(context);
    skid.loop = true;
    const skidFilter = context.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1400;
    const skidGain = context.createGain();
    skidGain.gain.value = 0;
    skid.connect(skidFilter).connect(skidGain).connect(context.destination);
    skid.start();

    audio.context = context;
    audio.engine = engine;
    audio.engineGain = engineGain;
    audio.skid = skid;
    audio.skidGain = skidGain;
    audio.started = true;
  } catch {
    // No audio on this browser: the game plays silent, nothing else breaks.
  }
}

/** Follow the player's car: engine pitch with speed, skid with sliding. */
export function updateAudio(audio, speed, throttle, drifting, offRoad, racing) {
  if (!audio.started || audio.muted) {
    if (audio.engineGain) audio.engineGain.gain.value = 0;
    if (audio.skidGain) audio.skidGain.gain.value = 0;
    return;
  }
  const target = racing ? 0.045 + throttle * 0.02 : 0;
  audio.engineGain.gain.setTargetAtTime(target, audio.context.currentTime, 0.08);
  audio.engine.frequency.setTargetAtTime(52 + speed * 0.42, audio.context.currentTime, 0.06);
  const skidLevel = drifting || offRoad ? 0.05 : 0;
  audio.skidGain.gain.setTargetAtTime(skidLevel, audio.context.currentTime, 0.05);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}

/** One short beep: `freq` Hz for `seconds`, at `volume`. */
export function beep(audio, freq, seconds, volume) {
  if (!audio.started || audio.muted) return;
  try {
    const context = audio.context;
    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
    osc.connect(gain).connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + seconds);
  } catch {
    // A failed beep is never worth stopping the race for.
  }
}
