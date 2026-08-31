let audioContext;

export function enableAudio() {
  if (!audioContext) audioContext = new AudioContext();
  if (audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

export function hasAudioStarted() {
  return Boolean(audioContext);
}

export function playTone(from, to, duration, volume) {
  const audio = enableAudio();
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = "sawtooth";
  oscillator.frequency.setValueAtTime(from, audio.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(
    to,
    audio.currentTime + duration,
  );
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + duration);
}

export function playDefeatSound() {
  const audio = enableAudio();
  const gain = audio.createGain();
  const lowOsc = audio.createOscillator();
  const midOsc = audio.createOscillator();

  gain.gain.setValueAtTime(0.13, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 1.2);

  lowOsc.type = "sawtooth";
  midOsc.type = "triangle";
  lowOsc.frequency.setValueAtTime(130, audio.currentTime);
  lowOsc.frequency.exponentialRampToValueAtTime(45, audio.currentTime + 1.2);
  midOsc.frequency.setValueAtTime(90, audio.currentTime);
  midOsc.frequency.exponentialRampToValueAtTime(35, audio.currentTime + 1.2);

  lowOsc.connect(gain).connect(audio.destination);
  midOsc.connect(gain).connect(audio.destination);

  lowOsc.start();
  midOsc.start();
  lowOsc.stop(audio.currentTime + 1.2);
  midOsc.stop(audio.currentTime + 1.2);
}
