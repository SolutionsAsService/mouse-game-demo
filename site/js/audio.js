// Sound, synthesised with WebAudio: no files to load. Starts on the first key or tap (browsers require it).
const KEY = 'brine-brie-muted';

export function createAudio() {
  let ac = null, master = null, sea = null, seaGain = null;
  let muted = localStorage.getItem(KEY) === '1';

  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(ac.destination);
    // The sea: looping brown noise through a low-pass filter; louder with speed.
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    sea = ac.createBufferSource(); sea.buffer = buf; sea.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    seaGain = ac.createGain(); seaGain.gain.value = 0.12;
    sea.connect(lp); lp.connect(seaGain); seaGain.connect(master); sea.start();
  }

  function tone(freq, dur, type = 'square', vol = 0.18, when = 0, slide = 0) {
    if (!ac || muted) return;
    const t = ac.currentTime + when;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }

  const sfx = {
    coin: () => { tone(988, 0.07, 'square', 0.12); tone(1319, 0.12, 'square', 0.12, 0.06); },
    buy: () => tone(523, 0.08, 'triangle', 0.16),
    crate: () => { tone(784, 0.07, 'triangle', 0.18); tone(1047, 0.07, 'triangle', 0.18, 0.07); tone(1568, 0.12, 'triangle', 0.15, 0.14); },
    bump: () => { tone(110, 0.25, 'sawtooth', 0.22, 0, -60); tone(70, 0.3, 'sine', 0.3); },
    pirate: () => { for (let i = 0; i < 3; i++) tone(440, 0.12, 'sawtooth', 0.12, i * 0.2, 220); },
    escaped: () => { tone(392, 0.1, 'triangle', 0.15); tone(523, 0.16, 'triangle', 0.15, 0.1); },
    robbed: () => { tone(330, 0.2, 'sawtooth', 0.16, 0, -150); tone(220, 0.35, 'sawtooth', 0.16, 0.18, -100); },
    dock: () => { tone(330, 0.1, 'triangle', 0.15); tone(262, 0.18, 'triangle', 0.15, 0.09); },
    sail: () => tone(200, 0.15, 'sine', 0.08, 0, 160),
    nope: () => tone(160, 0.12, 'square', 0.1),
    win: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'square', 0.14, i * 0.14)); },
  };

  return {
    start,
    play(name) { sfx[name]?.(); },
    /** Called every frame: the sea swells with speed. */
    sea(speed) { if (seaGain && ac) seaGain.gain.setTargetAtTime(0.08 + Math.min(1, Math.abs(speed) / 4) * 0.22, ac.currentTime, 0.3); },
    get muted() { return muted; },
    toggle() {
      muted = !muted; localStorage.setItem(KEY, muted ? '1' : '0');
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
  };
}
