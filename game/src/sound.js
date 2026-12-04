// Tiny synthesized sounds: no audio files, just the Web Audio oscillator, created lazily on the
// first user gesture (browsers block audio before one) and silent when audio is unavailable.

export function createSound() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(frequency, duration, type, gainValue) {
    const audio = ensure();
    if (audio === null) return;
    try {
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(gainValue, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + duration);
    } catch {
      // Sound is garnish: a failure here never breaks the game.
    }
  }

  return {
    survey() {
      tone(660, 0.16, 'sine', 0.12);
      setTimeout(() => tone(990, 0.22, 'sine', 0.12), 110);
    },
    hit() {
      tone(140, 0.25, 'square', 0.1);
    },
    win() {
      [523, 659, 784, 1047].forEach((frequency, index) => {
        setTimeout(() => tone(frequency, 0.3, 'sine', 0.12), index * 130);
      });
    },
    over() {
      tone(220, 0.5, 'sawtooth', 0.08);
    },
  };
}
