/* Optional draw sounds */
(function (g) {
  'use strict';
  const LR = (g.LR = g.LR || {});
  let ctx = null, enabled = false, rumbleNode = null;
  const ac = () => {
    if (!ctx) { const C = g.AudioContext || g.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  /* Losing sound */
  function slide(f1, f2, dur, type = 'triangle', vol = 0.09, when = 0) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), gn = c.createGain(), t = c.currentTime + when;
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    gn.gain.setValueAtTime(0, t);
    gn.gain.linearRampToValueAtTime(vol, t + 0.02);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function tone(freq, dur, type = 'sine', vol = 0.12, when = 0) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), gn = c.createGain(), t = c.currentTime + when;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(vol, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  LR.sound = {
    set(on) { enabled = !!on; if (!on) this.stopRumble(); },
    get on() { return enabled; },
    tick() { if (enabled) tone(1400, 0.05, 'triangle', 0.05); },
    print() { if (!enabled) return; for (let i = 0; i < 9; i++) tone(180 + (i % 3) * 40, 0.04, 'square', 0.025, i * 0.045); },
    ball() { if (!enabled) return; tone(660, 0.12, 'sine', 0.14); tone(990, 0.18, 'sine', 0.06, 0.03); },
    done() { if (enabled) { tone(523, 0.25, 'sine', 0.08); tone(784, 0.35, 'sine', 0.06, 0.12); } },
        /* Winning sound */
    win() {
      if (!enabled) return;
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, i * 0.11));
      tone(1047, 0.7, 'sine', 0.06, 0.44);
      tone(1319, 0.7, 'sine', 0.04, 0.44);
    },
    /* Small winning sound */
    smallWin() {
      if (!enabled) return;
      tone(660, 0.18, 'sine', 0.07);
      tone(784, 0.25, 'sine', 0.05, 0.1);
    },
    /* Losing sound */
    lose() {
      if (!enabled) return;
      slide(392, 370, 0.28, 'triangle', 0.09, 0);
      slide(370, 349, 0.28, 'triangle', 0.09, 0.32);
      slide(349, 330, 0.28, 'triangle', 0.09, 0.64);
      slide(330, 247, 0.9, 'triangle', 0.09, 0.96);
    },
    rumble() {
      if (!enabled) return; const c = ac(); if (!c || rumbleNode) return;
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(i / 900));
      const src = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
      src.buffer = buf; src.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8; gn.gain.value = 0.05;
      src.connect(f).connect(gn).connect(c.destination); src.start();
      rumbleNode = { src, gn };
    },
    stopRumble() {
      if (!rumbleNode || !ctx) return;
      const { src, gn } = rumbleNode; rumbleNode = null;
      gn.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => { try { src.stop(); } catch (e) { /* already stopped */ } }, 400);
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
