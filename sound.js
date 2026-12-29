// Small synth: surf noise plus a few blips. Silent until someone turns it on.
const Sound = (() => {
  let ac, master, on = false;
  function init() {
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    const n = ac.sampleRate * 4, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * .97 + (Math.random() * 2 - 1) * .03; d[i] = l * 7; }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), og = ac.createGain();
    s.buffer = buf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = .16; o.frequency.value = .13; og.gain.value = .09; o.connect(og).connect(g.gain); s.connect(f).connect(g).connect(master); s.start(); o.start();
  }
  const tone = (fr, t = 0, len = .12, type = 'square', to = fr, v = .06) => { if (!on) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(fr, n); o.frequency.exponentialRampToValueAtTime(to, n + len); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + len); o.connect(g).connect(master); o.start(n); o.stop(n + len); };
  return {
    toggle() { if (!ac) init(); on = !on; ac.resume(); master.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .1); return on; },
    pick() { tone(784); tone(1175, .07, .16); }, jump() { tone(260, 0, .3, 'triangle', 780, .14); }, splash() { tone(300, 0, .18, 'triangle', 90, .16); },
    crash() { tone(190, 0, .4, 'sawtooth', 45, .1); }, dock() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .08, .2, 'triangle', f, .12)); }, growl() { tone(70, 0, 1.1, 'sawtooth', 38, .16); }
  };
})();
