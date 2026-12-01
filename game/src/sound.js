// Small WebAudio blips: a shot, a hit, a pickup, a build, the bell of nightfall. Nothing
// here is a file and nothing is fetched; the sounds are oscillators, made on the spot. If
// the browser gives no AudioContext, every call is a no-op and the game plays silent.

export function createSound() {
  let audio = null;

  function context() {
    if (audio !== null) return audio;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      audio = Ctor ? new Ctor() : null;
    } catch {
      audio = null;
    }
    return audio;
  }

  function blip(freq, seconds, type, gain) {
    const ac = context();
    if (ac === null) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(gain, ac.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
      osc.connect(amp);
      amp.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + seconds);
    } catch {
      // Sound is garnish: a failure here must never stop the game.
    }
  }

  return {
    shoot() { blip(660, 0.08, 'square', 0.05); },
    kill() { blip(180, 0.16, 'sawtooth', 0.07); },
    hit() { blip(120, 0.2, 'sawtooth', 0.09); },
    pickup() { blip(880, 0.1, 'sine', 0.06); },
    gather() { blip(520, 0.07, 'triangle', 0.05); },
    build() { blip(300, 0.12, 'triangle', 0.07); },
    night() { blip(98, 0.7, 'sine', 0.08); },
    dawn() { blip(392, 0.4, 'sine', 0.06); },
  };
}
