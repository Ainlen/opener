'use strict';
/* Sound effects, synthesised with the Web Audio API so there are no audio files to load.
   The on/off choice is kept on this device. Browsers only allow sound after the first tap. */

const sfx = (() => {
  const KEY_SOUND = 'overlevel.sound';
  let ctx = null, on = true;
  try { on = localStorage.getItem(KEY_SOUND) !== 'off'; } catch { /* storage blocked: keep default */ }

  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  // One note: freq in Hz (or [from, to] to slide), at seconds from now, lasting dur seconds.
  function tone(a, freq, at, dur, { type = 'sine', vol = 0.1 } = {}) {
    const t = a.currentTime + at, osc = a.createOscillator(), gain = a.createGain();
    const [from, to] = Array.isArray(freq) ? freq : [freq, freq];
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(a.destination);
    osc.start(t); osc.stop(t + dur + 0.03);
  }

  function noise(a, at, dur, { vol = 0.15, cutoff = 1200 } = {}) {
    const t = a.currentTime + at, len = Math.ceil(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource(), filter = a.createBiquadFilter(), gain = a.createGain();
    src.buffer = buf; filter.type = 'lowpass'; filter.frequency.value = cutoff; gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(a.destination);
    src.start(t);
  }

  const seq = (a, notes, step, dur, opts, at = 0) => notes.forEach((f, i) => tone(a, f, at + i * step, dur, opts));
  const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, E6 = 1318.5, G6 = 1568;

  const sounds = {
    tap: a => tone(a, 720, 0, 0.045, { type: 'square', vol: 0.03 }),
    set: a => seq(a, [660, 990], 0.07, 0.11, { type: 'triangle', vol: 0.11 }),
    undo: a => tone(a, [520, 330], 0, 0.12, { type: 'triangle', vol: 0.07 }),
    rest: a => { seq(a, [880, 880], 0.16, 0.1, { type: 'square', vol: 0.06 }); tone(a, 1320, 0.32, 0.32, { type: 'square', vol: 0.06 }); },
    xp: a => seq(a, [C6, E6, G6], 0.06, 0.12, { vol: 0.08 }),
    quest: a => { seq(a, [C5, E5, G5, C6], 0.08, 0.16, { type: 'triangle', vol: 0.1 }); tone(a, E6, 0.32, 0.5, { vol: 0.07 }); },
    done: a => { seq(a, [G5 / 2, C5, E5], 0.11, 0.16, { type: 'triangle', vol: 0.11 }); [C5, E5, G5, C6].forEach(f => tone(a, f, 0.36, 0.7, { type: 'triangle', vol: 0.06 })); },
    level: a => {
      tone(a, [180, 1400], 0, 0.42, { type: 'sawtooth', vol: 0.05 });
      seq(a, [C5, E5, G5, C6, E6], 0.085, 0.2, { type: 'square', vol: 0.055 }, 0.38);
      [C6, E6, G6].forEach(f => tone(a, f, 0.82, 0.9, { vol: 0.06 }));
    },
    hit: a => { noise(a, 0, 0.16, { vol: 0.22, cutoff: 1800 }); tone(a, [150, 45], 0, 0.2, { type: 'square', vol: 0.12 }); },
    slain: a => {
      noise(a, 0, 0.5, { vol: 0.2, cutoff: 900 }); tone(a, [420, 40], 0, 0.7, { type: 'sawtooth', vol: 0.1 });
      seq(a, [C5, G5, C6], 0.12, 0.3, { type: 'triangle', vol: 0.1 }, 0.75);
    },
    error: a => seq(a, [220, 165], 0.1, 0.14, { type: 'square', vol: 0.05 }),
  };

  return {
    get on() { return on; },
    context: audio, // shared with the music engine
    toggle() {
      on = !on;
      try { localStorage.setItem(KEY_SOUND, on ? 'on' : 'off'); } catch { /* not saved */ }
      if (on) this.play('xp');
    },
    // delay in seconds lets a sound line up with an animation
    play(name, delay = 0) {
      if (!on || !sounds[name]) return;
      const run = () => { const a = audio(); if (a) try { sounds[name](a); } catch { /* audio unavailable */ } };
      delay ? setTimeout(run, delay * 1000) : run();
    },
  };
})();

// A light tick on buttons and tabs. Actions with their own sound are skipped.
const OWN_SOUND = new Set(['toggleSet', 'finish', 'toggleSound', 'closeLevel']);
document.addEventListener('click', ev => {
  const el = ev.target.closest('button, a.btn, #nav a, summary');
  if (el && !el.disabled && !OWN_SOUND.has(el.dataset.action)) sfx.play('tap');
}, true);

actions.toggleSound = () => { sfx.toggle(); };
