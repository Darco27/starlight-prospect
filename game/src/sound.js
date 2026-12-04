// Tiny synthesized sounds: no audio files, just the Web Audio oscillator,
// created lazily on the first use (browsers block audio before a gesture)
// and silent whenever audio is unavailable.

export function createSound() {
  let audio = null;

  function ensure() {
    if (audio !== null) return audio;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      audio = new Ctor();
    } catch {
      return null;
    }
    return audio;
  }

  function tone(freq, seconds, kind, gainValue, delayMs) {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const startAt = ctx.currentTime + (delayMs || 0) / 1000;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainValue, startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + seconds);
    } catch {
      // Sound is garnish: a failure here never breaks the game.
    }
  }

  return {
    survey() {
      tone(660, 0.16, 'sine', 0.12, 0);
      tone(990, 0.22, 'sine', 0.12, 110);
    },
    hit() {
      tone(140, 0.25, 'square', 0.1, 0);
    },
    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => tone(freq, 0.3, 'sine', 0.12, i * 130));
    },
    over() {
      tone(220, 0.5, 'sawtooth', 0.08, 0);
    },
  };
}
