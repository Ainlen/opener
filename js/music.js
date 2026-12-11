'use strict';
/* Background music, generated live with the Web Audio API (no audio files, original loop).
   Two moods share one chord progression: a calm one for browsing and a faster "battle" one during a workout. */

const music = (() => {
  const KEY_MUSIC = 'overlevel.music';
  let on = true;
  try { on = localStorage.getItem(KEY_MUSIC) !== 'off'; } catch { /* storage blocked: keep default */ }

  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  // A minor: Am – F – C – G. Each bar: bass note, three pad notes (MIDI numbers).
  const BARS = [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [55, 60, 64]], [43, [55, 59, 62]]];
  // Lead melody for the second half of the 8-bar loop: [step, note, length in steps] per bar.
  const LEAD = [
    [[0, 76, 4], [6, 74, 2], [8, 72, 6]], [[0, 72, 4], [6, 69, 2], [8, 72, 6]],
    [[0, 76, 4], [4, 79, 4], [8, 76, 6]], [[0, 74, 6], [8, 71, 4], [12, 74, 4]],
  ];
  const ARP = [0, 1, 2, 1, 3, 2, 1, 2];
  const MODES = { calm: { bpm: 84 }, battle: { bpm: 122 } };
  const stepDur = mode => 60 / MODES[mode].bpm / 4; // sixteenth note

  function env(a, out, at, dur, vol, attack = 0.01) {
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(out);
    return g;
  }
  function osc(a, out, type, freq, at, dur, vol, attack, detune = 0) {
    const o = a.createOscillator();
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    o.connect(env(a, out, at, dur, vol, attack));
    o.start(at); o.stop(at + dur + 0.05);
    return o;
  }
  let noiseBuf = null;
  function hiss(a, out, at, dur, vol, type, freq) {
    if (!noiseBuf || noiseBuf.sampleRate !== a.sampleRate) {
      noiseBuf = a.createBuffer(1, a.sampleRate * 0.25, a.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = a.createBufferSource(), f = a.createBiquadFilter();
    src.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    src.connect(f).connect(env(a, out, at, dur, vol, 0.002));
    src.start(at); src.stop(at + dur + 0.02);
  }

  // Schedule everything that starts on one sixteenth-note step.
  function scheduleStep(a, out, step, t, mode) {
    const sd = stepDur(mode), s = step % 16, bar = Math.floor(step / 16) % 8, [bass, pad] = BARS[bar % 4];
    const battle = mode === 'battle';
    if (s === 0) { // pad chord for the whole bar: two detuned saws per note through a soft low-pass
      const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = battle ? 1100 : 800; lp.connect(out);
      for (const n of pad) for (const det of [-7, 7]) osc(a, lp, 'sawtooth', hz(n), t, sd * 16, battle ? 0.022 : 0.028, 0.5, det);
      if (!battle) { osc(a, out, 'sine', hz(bass), t, sd * 16, 0.11, 0.08); osc(a, out, 'triangle', hz(bass + 12), t, sd * 14, 0.03, 0.08); }
    }
    if (battle) {
      if (s % 2 === 0) { // driving eighth-note bass
        const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(out);
        osc(a, lp, 'sawtooth', hz(bass), t, sd * 1.7, 0.12, 0.008);
      }
      if (s % 4 === 0) { // kick
        const o = a.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
        o.connect(env(a, out, t, 0.16, 0.2, 0.004)); o.start(t); o.stop(t + 0.2);
      }
      if (s === 4 || s === 12) hiss(a, out, t, 0.11, 0.07, 'bandpass', 1800); // snare
      if (s % 4 === 2) hiss(a, out, t, 0.035, 0.03, 'highpass', 7000); // hat
      osc(a, out, 'square', hz(pad[ARP[s % 8] % 3] + (ARP[s % 8] === 3 ? 24 : 12)), t, sd * 0.9, 0.014, 0.004);
    } else if (s % 2 === 0) { // gentle eighth-note arpeggio an octave up
      const i = ARP[(s / 2) % 8];
      osc(a, out, 'triangle', hz(i === 3 ? pad[0] + 24 : pad[i] + 12), t, sd * 3, 0.035, 0.01);
    }
    if (bar >= 4) for (const [at, note, len] of LEAD[bar - 4]) if (at === s) {
      osc(a, out, 'triangle', hz(note), t, sd * len, battle ? 0.04 : 0.045, 0.02);
      osc(a, out, 'sine', hz(note + 12), t, sd * len, 0.012, 0.02);
    }
  }

  const LEVEL = 1.1; // overall music volume; measured to sit just under the sound effects
  let master = null, timer = null, step = 0, nextTime = 0, mode = 'calm', wanted = 'calm';
  function tick(a) {
    while (nextTime < a.currentTime + 0.35) {
      if (step % 16 === 0) mode = wanted; // change mood only on a bar line
      scheduleStep(a, master, step, nextTime, mode);
      nextTime += stepDur(mode);
      step++;
    }
  }
  function start() {
    if (timer || !on || document.hidden) return;
    const a = sfx.context();
    if (!a) return;
    if (!master) { master = a.createGain(); master.connect(a.destination); }
    master.gain.cancelScheduledValues(a.currentTime);
    master.gain.setValueAtTime(0.0001, a.currentTime);
    master.gain.exponentialRampToValueAtTime(LEVEL, a.currentTime + 1.2); // fade in
    step = 0; nextTime = a.currentTime + 0.1;
    timer = setInterval(() => tick(a), 100);
    tick(a);
  }
  function stop() {
    if (!timer) return;
    clearInterval(timer); timer = null;
    const a = sfx.context();
    if (a && master) { master.gain.cancelScheduledValues(a.currentTime); master.gain.setTargetAtTime(0.0001, a.currentTime, 0.12); }
  }

  let unlocked = false;
  document.addEventListener('pointerdown', () => { unlocked = true; start(); }, true); // browsers need a tap before any audio
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : unlocked && start()));

  return {
    get on() { return on; },
    get playing() { return !!timer; },
    setMode(m) { wanted = m; },
    toggle() {
      on = !on;
      try { localStorage.setItem(KEY_MUSIC, on ? 'on' : 'off'); } catch { /* not saved */ }
      on ? start() : stop();
    },
    _debug: { scheduleStep, stepDur, state: () => ({ step, mode, wanted }) },
  };
})();

actions.toggleMusic = () => { music.toggle(); };
