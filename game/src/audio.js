// All sound is synthesized with WebAudio, no audio files: a low thrust hum while the engine
// burns, a blip for a scan pulse, a rising arpeggio when something is discovered, a thud on a
// rock strike. Nothing here runs until the player first presses a key or clicks, so a silent
// screenshot session never touches the audio hardware.
export function createSoundBank() {
  let context = null;
  let hum = null;
  let humGain = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      return true;
    } catch {
      return false;
    }
  }

  function tone(frequency, seconds, type, volume, when = 0) {
    if (!ensure() || context.state === 'suspended') return;
    try {
      const start = context.currentTime + when;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + seconds + 0.05);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    thrust(on) {
      if (!ensure()) return;
      try {
        if (on && !hum) {
          hum = context.createOscillator();
          humGain = context.createGain();
          hum.type = 'sawtooth';
          hum.frequency.setValueAtTime(52, context.currentTime);
          humGain.gain.setValueAtTime(0.0001, context.currentTime);
          humGain.gain.exponentialRampToValueAtTime(0.035, context.currentTime + 0.15);
          hum.connect(humGain);
          humGain.connect(context.destination);
          hum.start();
        } else if (!on && hum) {
          const old = hum;
          const oldGain = humGain;
          hum = null;
          humGain = null;
          oldGain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.12);
          old.stop(context.currentTime + 0.15);
        }
      } catch {
        hum = null;
        humGain = null;
      }
    },
    pulse() {
      tone(880, 0.25, 'sine', 0.08);
      tone(1320, 0.3, 'sine', 0.05, 0.06);
    },
    discover() {
      tone(523, 0.18, 'triangle', 0.12);
      tone(659, 0.18, 'triangle', 0.12, 0.09);
      tone(784, 0.3, 'triangle', 0.14, 0.18);
      tone(1047, 0.4, 'sine', 0.1, 0.28);
    },
    thud() {
      tone(90, 0.25, 'square', 0.12);
      tone(55, 0.3, 'sine', 0.16, 0.02);
    },
    win() {
      [523, 659, 784, 1047, 1319].forEach((frequency, index) => {
        tone(frequency, 0.35, 'triangle', 0.12, index * 0.12);
      });
    },
  };
}
