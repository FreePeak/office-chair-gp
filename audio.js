/* Office Chair GP - procedural WebAudio (created on first user gesture) */
window.OCGP = window.OCGP || {};
OCGP.audio = (() => {
  let AC = null, humOsc = null, humGain = null, masterGain = null;
  let muted = false;
  try { muted = localStorage.getItem('ocgpMuted') === '1'; } catch (e) { /* ignore */ }
  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('ocgpMuted', m ? '1' : '0'); } catch (e) { /* ignore */ }
  }

  function init() {
    if (AC) return;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = AC.createGain();
      masterGain.gain.value = .5;
      masterGain.connect(AC.destination);
      const filter = AC.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      humGain = AC.createGain();
      humGain.gain.value = .055;
      humOsc = AC.createOscillator();
      humOsc.type = 'sawtooth';
      humOsc.frequency.value = 60;
      humOsc.connect(filter).connect(humGain).connect(masterGain);
      humOsc.start();
    } catch (e) { AC = null; }
  }

  function blip(f0, f1, dur, type, vol) {
    if (!AC || muted) return;
    const t = AC.currentTime;
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    g.gain.setValueAtTime(vol || .08, t);
    g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(masterGain);
    o.start(t); o.stop(t + dur + .02);
  }

  return {
    init,
    boost: () => blip(180, 950, .45, 'sawtooth', .12),
    hit: () => blip(170, 55, .3, 'square', .14),
    paper: () => {
      blip(600, 120, .35, 'sawtooth', .09);
      setTimeout(() => blip(500, 90, .3, 'square', .06), 90);
    },
    squeak: () => blip(1500 + Math.random() * 400, 850, .1, 'triangle', .028),
    ready: () => blip(440, 440, .12, 'square', .07),
    go: () => blip(660, 880, .25, 'square', .1),
    /* engine hum pitches with speed; fac is speed/16; quiet dims hum (results screen) */
    setHum: (speed, fac, quiet) => {
      if (!AC || !humOsc) return;
      const t = performance.now() / 1000;
      humOsc.frequency.value = 48 + speed * 5.2 + Math.sin(t * 31) * 2.5;
      humGain.gain.value = muted ? 0 : quiet ? .02 : .035 + fac * .035;
    },
    setMuted: m => setMuted(m),
    isMuted: () => muted
  };
})();
