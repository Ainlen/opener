'use strict';
/* Overlevel – all state lives in localStorage on this device. */

const KEY = 'fitplan.v1';
const DEFAULTS = { profile: null, plan: null, workouts: [], active: null, mealSwaps: {}, foodLog: {}, water: {}, weights: [] };

function load() {
  try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY)) || {}); }
  catch { return Object.assign({}, DEFAULTS); }
}
function storeLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { toast('Could not save. Your browser storage may be full or blocked.'); }
}
let lastSaved = null;
const snapshot = () => JSON.stringify({ ...S, updatedAt: 0 });
function save() {
  const json = snapshot();
  if (json === lastSaved) return; // nothing changed, so do not bump the sync timestamp
  lastSaved = json;
  S.updatedAt = Date.now();
  storeLocal();
  if (typeof schedulePush === 'function') schedulePush();
}

let S = load();
lastSaved = snapshot();
const ui = { trainTab: 'plan', editDay: null, mealDate: null, summary: null, libMuscle: 'All', restEnd: 0, restTotal: 0 };

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date());
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return iso(d); };
const dow = s => (parseDate(s).getDay() + 6) % 7; // Monday = 0
const weekStart = s => addDays(s, -dow(s));
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const shortDate = s => parseDate(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const uid = () => Math.random().toString(36).slice(2, 10);
const LB = 2.20462;
const imperial = () => S.profile?.units === 'imperial';
const wUnit = () => (imperial() ? 'lb' : 'kg');
const toDisp = kg => (kg == null ? '' : +(imperial() ? kg * LB : kg).toFixed(imperial() ? 1 : 2));
const fromDisp = v => { const n = parseFloat(v); return !isFinite(n) || n < 0 ? null : (imperial() ? n / LB : n); };
const fmtDur = sec => { const m = Math.floor(sec / 60), s = Math.floor(sec % 60); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}:${String(s).padStart(2, '0')}`; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------- nutrition maths ---------- */
const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725 };
const GOALS = { lose: 'Lose fat', muscle: 'Build muscle', strength: 'Get stronger', fit: 'Stay fit & healthy' };

function targets(p = S.profile) {
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161); // Mifflin-St Jeor
  const tdee = bmr * ACTIVITY[p.activity];
  let adj = { lose: -0.2, muscle: 0.1, strength: 0.05, fit: 0 }[p.goal];
  if (p.age < 18 && adj < 0) adj = 0; // no calorie deficit for under-18s
  const floor = p.sex === 'male' ? 1500 : 1200;
  const kcal = Math.round(Math.max(tdee * (1 + adj), floor) / 10) * 10;
  const protein = Math.min(220, Math.round(p.weightKg * { lose: 2, muscle: 1.8, strength: 1.8, fit: 1.6 }[p.goal]));
  const fat = Math.round((kcal * 0.27) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, carbs, fat };
}

function eaten(date) {
  return (S.foodLog[date] || []).reduce((a, e) => ({ kcal: a.kcal + e.kcal, p: a.p + e.p, c: a.c + e.c, f: a.f + e.f }), { kcal: 0, p: 0, c: 0, f: 0 });
}

function mealPlan(date) {
  const t = targets();
  const slots = ['breakfast', 'lunch', 'dinner', 'snack'];
  if (t.kcal > 2600) slots.push('snack2');
  const n = Math.round(parseDate(date).getTime() / 864e5);
  const swaps = S.mealSwaps[date] || {};
  const used = new Set();
  const picks = slots.map((slot, i) => {
    const type = slot.replace('2', '');
    const list = MEALS.filter(m => m.type === type && DIET_ALLOWS[S.profile.diet].includes(m.cat));
    let idx = (n + i * 2 + (swaps[slot] || 0)) % list.length;
    while (used.has(list[idx].id)) idx = (idx + 1) % list.length;
    used.add(list[idx].id);
    return { slot, meal: list[idx] };
  });
  const base = picks.reduce((a, x) => a + x.meal.kcal, 0);
  const mult = clamp(Math.round((t.kcal / base) * 10) / 10, 0.5, 2);
  return picks.map(x => ({
    ...x, mult,
    kcal: Math.round(x.meal.kcal * mult), p: Math.round(x.meal.p * mult), c: Math.round(x.meal.c * mult), f: Math.round(x.meal.f * mult),
  }));
}

const waterGoal = () => clamp(Math.round((S.profile.weightKg * 33) / 250), 6, 14);

/* ---------- workout plan ---------- */
const tiersFor = equip => ({ gym: ['gym', 'db', 'bw'], db: ['db', 'bw'], bw: ['bw'] }[equip]);
function candidates(pattern, equip) {
  const tiers = tiersFor(equip);
  return EXERCISES.filter(e => e.pattern === pattern && tiers.includes(e.equip)).sort((a, b) => tiers.indexOf(a.equip) - tiers.indexOf(b.equip));
}

function prescription(ex, p) {
  const big = COMPOUND.has(ex.pattern), beg = p.experience === 'beginner';
  let r;
  if (p.goal === 'strength') r = big ? { sets: beg ? 3 : 4, reps: '4-6', rest: 150 } : { sets: 3, reps: '8-12', rest: 75 };
  else if (p.goal === 'muscle') r = big ? { sets: beg ? 3 : 4, reps: '6-10', rest: 120 } : { sets: 3, reps: '10-15', rest: 60 };
  else if (p.goal === 'lose') r = big ? { sets: 3, reps: '8-12', rest: 75 } : { sets: beg ? 2 : 3, reps: '12-15', rest: 45 };
  else r = big ? { sets: 3, reps: '8-12', rest: 90 } : { sets: beg ? 2 : 3, reps: '10-15', rest: 60 };
  if (ex.timed) r.reps = beg ? '20-30' : '30-45';
  else if (ex.equip === 'bw' && big && p.goal === 'strength') r.reps = '6-10';
  return r;
}

function buildDay(key, p) {
  const [name, slots] = TEMPLATES[key];
  const used = new Set(), exercises = [];
  for (const s of slots.split(' ')) {
    const [pattern, v] = s.split(':');
    const c = candidates(pattern, p.equipment).filter(e => !used.has(e.id));
    if (!c.length) continue;
    const ex = c[v % c.length];
    used.add(ex.id);
    exercises.push({ exId: ex.id, ...prescription(ex, p) });
  }
  if (p.experience === 'beginner') exercises.length = Math.min(exercises.length, 5);
  return { id: uid(), name, exercises };
}

function generatePlan(p = S.profile) {
  const split = SPLITS[p.days];
  S.plan = { name: split.name, days: split.days.map((k, i) => ({ ...buildDay(k, p), weekday: split.weekdays[i] })) };
}

function cardioAdvice(p = S.profile) {
  return {
    lose: 'Cardio: 2–3 sessions of 25–35 minutes (brisk walk, bike, swim) on non-lifting days, plus 8–10k steps daily.',
    muscle: 'Cardio: 1–2 easy 20 minute sessions a week and 7–8k steps daily to stay fit without eating into recovery.',
    strength: 'Cardio: 1–2 easy 20 minute sessions a week. Keep it light the day before heavy leg training.',
    fit: 'Cardio: 2 sessions of 20–30 minutes at a pace where you can still talk, plus 8k steps daily.',
  }[p.goal];
}

function lastEntry(exId) {
  for (let i = S.workouts.length - 1; i >= 0; i--) {
    const e = S.workouts[i].entries.find(e => e.exId === exId);
    if (e) return { entry: e, date: S.workouts[i].date };
  }
  return null;
}
const topRep = reps => parseInt(String(reps).split('-').pop(), 10) || 0;
const lowRep = reps => parseInt(String(reps), 10) || 0;

function suggest(exId, reps) {
  const last = lastEntry(exId);
  if (!last) return null;
  const sets = last.entry.sets;
  const w = Math.max(...sets.map(s => s.w || 0));
  const hitAll = sets.every(s => s.r >= topRep(reps));
  if (!w) return { w: null, up: hitAll, last };
  return { w: hitAll ? w + (imperial() ? 5 / LB : 2.5) : w, up: hitAll, last };
}

function mkEntry(pe) {
  const sug = suggest(pe.exId, pe.reps);
  return { exId: pe.exId, reps: pe.reps, rest: pe.rest, sets: Array.from({ length: pe.sets }, () => ({ w: sug?.w ?? null, r: null, done: false })) };
}

const e1rm = (w, r) => w * (1 + r / 30);
function bestLifts(workouts = S.workouts) {
  const best = {};
  for (const w of workouts) for (const e of w.entries) for (const s of e.sets) {
    if (!s.w || !s.r) continue;
    const v = e1rm(s.w, s.r);
    if (!best[e.exId] || v > best[e.exId].v) best[e.exId] = { v, w: s.w, r: s.r, date: w.date };
  }
  return best;
}

function weekStreak() {
  const weeks = new Set(S.workouts.map(w => weekStart(w.date)));
  let wk = weekStart(today()), n = 0;
  if (!weeks.has(wk)) wk = addDays(wk, -7);
  while (weeks.has(wk)) { n++; wk = addDays(wk, -7); }
  return n;
}
const workoutsThisWeek = () => S.workouts.filter(w => weekStart(w.date) === weekStart(today())).length;

/* ---------- small view pieces ---------- */
function meter(label, value, target, unit, cls = '') {
  const pct = target ? clamp((value / target) * 100, 0, 100) : 0;
  return `<div class="meter ${cls}"><div class="meter-top"><span><i class="dot"></i>${label}</span><span><b>${Math.round(value)}</b> / ${target} ${unit}</span></div>
    <div class="track" role="progressbar" aria-label="${label}" aria-valuenow="${Math.round(value)}" aria-valuemin="0" aria-valuemax="${target}"><div class="fill" style="width:${pct}%"></div></div></div>`;
}
function macroRow(e, t) {
  return `<div class="macro-row">${[['Protein', e.p, t.protein, 'm-p'], ['Carbs', e.c, t.carbs, 'm-c'], ['Fat', e.f, t.fat, 'm-f']].map(([label, v, goal, cls]) =>
    `<div class="meter ${cls}"><span class="small muted"><i class="dot"></i>${label}</span><b>${Math.round(v)}<span class="muted"> / ${goal} g</span></b>
      <div class="track" role="progressbar" aria-label="${label}" aria-valuenow="${Math.round(v)}" aria-valuemin="0" aria-valuemax="${goal}"><div class="fill" style="width:${clamp((v / goal) * 100, 0, 100)}%"></div></div></div>`).join('')}</div>`;
}
const options = (opts, val) => opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${l}</option>`).join('');

/* ---------- profile / setup ---------- */
function profileForm(p, first) {
  const u = p.units || 'metric';
  const imp = u === 'imperial';
  const totalIn = p.heightCm ? p.heightCm / 2.54 : null;
  const heightField = imp
    ? `<div class="split"><label>Height (ft)<input name="ft" type="number" inputmode="numeric" min="3" max="8" required value="${totalIn ? Math.floor(totalIn / 12) : ''}"></label>
       <label>(in)<input name="inch" type="number" inputmode="numeric" min="0" max="11" required value="${totalIn ? Math.round(totalIn % 12) % 12 : ''}"></label></div>`
    : `<label>Height (cm)<input name="heightCm" type="number" inputmode="decimal" min="100" max="250" required value="${p.heightCm ? Math.round(p.heightCm) : ''}"></label>`;
  const w = p.weightKg ? +(imp ? p.weightKg * LB : p.weightKg).toFixed(1) : '';
  const stepHead = (n, title) => `<legend>${first ? `<span class="stepno">Step ${n} of 3</span>` : ''}${title}</legend>`;
  return `<form id="profileForm" data-units="${u}" ${first ? 'class="steps" data-step="1"' : ''} novalidate>
    <fieldset class="step" data-s="1">${stepHead(1, 'About you')}
    <label>Name<input name="name" autocomplete="given-name" maxlength="40" placeholder="What should we call you?" value="${esc(p.name)}"></label>
    <div class="split">
      <label>Units<select name="units" data-change="units">${options([['metric', 'Metric (kg, cm)'], ['imperial', 'Imperial (lb, ft)']], u)}</select></label>
      <label>Sex<select name="sex">${options([['male', 'Male'], ['female', 'Female']], p.sex || 'male')}</select></label>
    </div>
    <div class="split">
      <label>Age<input name="age" type="number" inputmode="numeric" min="13" max="100" required value="${p.age || ''}"></label>
      <label>Weight (${imp ? 'lb' : 'kg'})<input name="weight" type="number" inputmode="decimal" step="0.1" required value="${w}"></label>
    </div>
    ${heightField}
    </fieldset>
    <fieldset class="step" data-s="2">${stepHead(2, 'Your goal')}
    <label>Main goal<select name="goal">${options(Object.entries(GOALS), p.goal || 'muscle')}</select></label>
    <div class="split">
      <label>Experience<select name="experience">${options([['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']], p.experience || 'beginner')}</select></label>
      <label>Training days / week<select name="days">${options([2, 3, 4, 5, 6].map(n => [n, n]), p.days || 3)}</select></label>
    </div>
    </fieldset>
    <fieldset class="step" data-s="3">${stepHead(3, 'Your setup')}
    <label>Daily activity outside the gym<select name="activity">${options([['sedentary', 'Mostly sitting'], ['light', 'Lightly active'], ['moderate', 'Moderately active'], ['very', 'Very active / physical job']], p.activity || 'light')}</select></label>
    <label>Equipment<select name="equipment">${options([['gym', 'Full gym'], ['db', 'Dumbbells at home'], ['bw', 'Bodyweight only']], p.equipment || 'gym')}</select></label>
    <label>Diet<select name="diet">${options([['any', 'No restrictions'], ['pescatarian', 'Pescatarian'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan']], p.diet || 'any')}</select></label>
    </fieldset>
    <p class="error" id="formError" hidden></p>
    ${first ? `<div class="row stepnav"><button type="button" class="btn back" data-action="stepBack">Back</button><button type="button" class="btn primary grow next" data-action="stepNext">Next</button><button class="btn primary grow done" type="submit">Start at level 1</button></div>`
      : '<button class="btn primary block" type="submit">Save changes</button>'}
  </form>`;
}

function readProfile(form) {
  const f = form.elements, imp = form.dataset.units === 'imperial';
  const num = n => parseFloat(f[n]?.value);
  const heightCm = imp ? (num('ft') * 12 + (num('inch') || 0)) * 2.54 : num('heightCm');
  const weightKg = imp ? num('weight') / LB : num('weight');
  return {
    name: f.name.value.trim(), units: f.units.value, sex: f.sex.value, age: Math.round(num('age')),
    heightCm, weightKg, activity: f.activity.value, goal: f.goal.value, experience: f.experience.value,
    days: +f.days.value, equipment: f.equipment.value, diet: f.diet.value,
  };
}

function checkProfile(form, p) {
  const err = $('#formError');
  const bad = !(p.age >= 13 && p.age <= 100) ? 'Enter an age between 13 and 100.'
    : !(p.heightCm >= 100 && p.heightCm <= 250) ? 'Enter a valid height.'
    : !(p.weightKg >= 30 && p.weightKg <= 300) ? 'Enter a valid weight.' : '';
  err.hidden = !bad; err.textContent = bad;
  if (bad && form.dataset.step) form.dataset.step = 1; // the fields to fix are on the first step
  return !bad;
}

function submitProfile(form) {
  const p = readProfile(form);
  if (!checkProfile(form, p)) return;
  const old = S.profile;
  S.profile = p;
  if (!old) {
    generatePlan();
    S.weights.push({ date: today(), kg: p.weightKg });
    location.hash = '#today';
  } else {
    const planChanged = ['days', 'equipment', 'goal', 'experience'].some(k => old[k] !== p[k]);
    if (planChanged && confirm('Rebuild your workout plan to match the new settings? Any edits you made to the plan will be replaced.')) generatePlan();
    if (Math.abs(old.weightKg - p.weightKg) > 0.05) logWeight(p.weightKg);
    toast('Profile saved');
  }
  save(); render();
}

function logWeight(kg, date = today()) {
  S.weights = S.weights.filter(w => w.date !== date);
  S.weights.push({ date, kg });
  S.weights.sort((a, b) => a.date.localeCompare(b.date));
  S.profile.weightKg = S.weights[S.weights.length - 1].kg;
}

/* ---------- views ---------- */
const views = {};

function setupView() {
  return `<section class="setup">
    <div class="hero"><img src="icon.svg" alt="" width="72" height="72"><h1>Overlevel</h1>
      <p class="muted">Train in real life. Level up here.</p>
      <ul class="perks"><li>Daily quests</li><li>Weekly boss</li><li>Ranks E to S</li></ul></div>
    <div class="card window"><div class="window-title">New player ${kana('プレイヤー登録')}</div>${profileForm({ units: 'metric' }, true)}</div>
    ${cloud.on ? `<details class="fold card"><summary class="muted">Sign in or create an account</summary>${accountBody()}</details>` : ''}
    <p class="muted small center">Your answers build your workout plan, calorie target and meals. You can change them later.</p>
  </section>`;
}

views.today = () => {
  const d = today(), t = targets(), e = eaten(d), left = t.kcal - e.kcal;
  return `${statusCard()}
  <div class="grid">
    ${questCard()}
    ${bossCard()}
    <div class="card"><div class="card-head"><h3>Fuel</h3><a href="#meals">Log food →</a></div>
      <div class="big"><b>${Math.abs(Math.round(left))}</b> kcal ${left >= 0 ? 'left today' : 'over target'}</div>
      ${meter('Calories', e.kcal, t.kcal, 'kcal')}${macroRow(e, t)}</div>
  </div>
  <p class="sysmsg"><b>System:</b> ${TIPS[parseDate(d).getDate() % TIPS.length]}</p>`;
};

/* --- train --- */
views.train = () => {
  if (S.active) return sessionView();
  if (ui.summary) return summaryView();
  const seg = `<div class="seg" role="tablist">${[['plan', 'My plan'], ['library', 'Exercises']].map(([k, l]) => `<button role="tab" aria-selected="${ui.trainTab === k}" data-action="trainTab" data-id="${k}">${l}</button>`).join('')}</div>`;
  return `<header class="page-head"><h1>Train</h1></header>${seg}${ui.trainTab === 'plan' ? planView() : libraryView()}`;
};

function planView() {
  const p = S.profile;
  const days = S.plan.days.map(day => {
    const editing = ui.editDay === day.id;
    const rows = day.exercises.map((x, i) => {
      const ex = EX[x.exId];
      if (!editing) return `<li><details><summary><span>${esc(ex.name)}</span><span class="muted">${x.sets} × ${x.reps}${ex.timed ? 's' : ''}</span></summary><p class="cue">${esc(ex.cue)} <span class="muted">Rest ${x.rest}s.</span></p></details></li>`;
      return `<li class="edit-row"><div class="edit-name">${esc(ex.name)}</div>
        <div class="row wrap">
          <div class="stepper"><button data-action="sets" data-day="${day.id}" data-i="${i}" data-n="-1" aria-label="Fewer sets">−</button><span>${x.sets} sets</span><button data-action="sets" data-day="${day.id}" data-i="${i}" data-n="1" aria-label="More sets">+</button></div>
          <input class="reps" value="${esc(x.reps)}" data-input="planReps" data-day="${day.id}" data-i="${i}" aria-label="Reps" maxlength="7">
          <button class="btn sm" data-action="swap" data-day="${day.id}" data-i="${i}">Swap</button>
          <button class="btn sm danger" data-action="removeEx" data-day="${day.id}" data-i="${i}" aria-label="Remove ${esc(ex.name)}">✕</button>
        </div></li>`;
    }).join('');
    const tiers = tiersFor(p.equipment);
    const addable = EXERCISES.filter(e => tiers.includes(e.equip) && !day.exercises.some(x => x.exId === e.id));
    const editTools = editing ? `<div class="edit-tools">
        <label>Add an exercise<select data-change="addEx" data-day="${day.id}"><option value="">Choose…</option>${addable.map(e => `<option value="${e.id}">${esc(e.muscle)} – ${esc(e.name)}</option>`).join('')}</select></label>
        <label>Scheduled day<select data-change="weekday" data-day="${day.id}">${options([['', 'Not scheduled'], ...DAYS_LONG.map((n, i) => [i, n])], day.weekday ?? '')}</select></label>
      </div>` : '';
    return `<div class="card"><div class="card-head"><div><div class="eyebrow">${day.weekday != null ? DAYS_LONG[day.weekday] : 'Any day'}</div><h2>${esc(day.name)}</h2></div>
        <button class="btn sm" data-action="editDay" data-id="${day.id}">${editing ? 'Done' : 'Edit'}</button></div>
      ${editing ? `<ul class="plain exlist">${rows || '<li class="muted">No exercises yet. Add one below.</li>'}</ul>${editTools}`
        : `<button class="btn primary block" data-action="start" data-id="${day.id}" ${day.exercises.length ? '' : 'disabled'}>Start workout</button>
      <details class="fold"><summary class="muted small">${day.exercises.length} exercises · about ${Math.round(day.exercises.reduce((a, x) => a + x.sets * (x.rest + 40), 0) / 60 + 5)} min</summary><ul class="plain exlist">${rows}</ul></details>`}</div>`;
  }).join('');
  return `<p class="muted intro">Your plan: <b>${esc(S.plan.name)}</b>. Open a workout to see its exercises.</p>
    <div class="grid">${days}</div>
    <details class="fold card note"><summary class="muted small">Cardio advice and more options</summary><p>${cardioAdvice()}</p>
    <div class="row wrap"><button class="btn sm" data-action="startEmpty">Start an empty workout</button><button class="btn sm" data-action="regen">Rebuild recommended plan</button></div></details>`;
}

function libraryView() {
  const muscles = ['All', ...new Set(EXERCISES.map(e => e.muscle))];
  const eqName = { gym: 'Gym', db: 'Dumbbells', bw: 'Bodyweight' };
  const list = EXERCISES.filter(e => ui.libMuscle === 'All' || e.muscle === ui.libMuscle);
  const best = bestLifts();
  return `<div class="chips">${muscles.map(m => `<button class="chip ${ui.libMuscle === m ? 'on' : ''}" data-action="libMuscle" data-id="${m}">${m}</button>`).join('')}</div>
    <div class="card"><ul class="plain exlist">${list.map(e => `<li><details><summary><span>${esc(e.name)}</span><span class="muted">${eqName[e.equip]}</span></summary>
      <p class="cue">${esc(e.cue)}${best[e.id] ? ` <span class="muted">Your best: ${toDisp(best[e.id].w)} ${wUnit()} × ${best[e.id].r}.</span>` : ''}</p></details></li>`).join('')}</ul></div>`;
}

function sessionView() {
  const a = S.active;
  const entries = a.entries.map((en, i) => {
    const ex = EX[en.exId], sug = suggest(en.exId, en.reps);
    let hint = '';
    if (sug) {
      const lastSets = sug.last.entry.sets.map(s => (s.w ? `${toDisp(s.w)}×${s.r}` : `${s.r}`)).join(', ');
      const next = sug.w ? (sug.up ? `You hit every rep. Try ${toDisp(sug.w)} ${wUnit()} today.` : `Stay at ${toDisp(sug.w)} ${wUnit()} and beat your reps.`) : (sug.up ? 'Try adding a rep per set or slow the tempo.' : 'Match or beat last time.');
      hint = `<p class="hint">Last (${shortDate(sug.last.date)}): ${lastSets}. ${next}</p>`;
    }
    const sets = en.sets.map((s, j) => `<div class="set ${s.done ? 'done' : ''} ${ui.pop === `${i}-${j}` ? 'pop' : ''}">
        <span class="n">${j + 1}</span>
        <input type="number" inputmode="decimal" step="any" min="0" placeholder="${ex.equip === 'bw' ? 'BW' : wUnit()}" value="${toDisp(s.w)}" data-input="setW" data-e="${i}" data-s="${j}" aria-label="Set ${j + 1} weight in ${wUnit()}">
        <input type="number" inputmode="numeric" min="0" placeholder="${en.reps}" value="${s.r ?? ''}" data-input="setR" data-e="${i}" data-s="${j}" aria-label="Set ${j + 1} ${ex.timed ? 'seconds' : 'reps'}">
        <button class="check" data-action="toggleSet" data-e="${i}" data-s="${j}" aria-pressed="${s.done}" aria-label="Mark set ${j + 1} done">✓</button>
      </div>`).join('');
    return `<div class="card"><div class="card-head"><div><h3>${esc(ex.name)}</h3><span class="muted">${ex.muscle} · target ${en.sets.length} × ${en.reps}${ex.timed ? ' sec' : ''}</span></div>
        <button class="btn sm danger" data-action="dropEntry" data-e="${i}" aria-label="Remove ${esc(ex.name)}">✕</button></div>
      <details><summary class="muted small">How to do it</summary><p class="cue">${esc(ex.cue)}</p></details>${hint}
      <div class="set head"><span class="n">Set</span><span>${ex.equip === 'bw' ? `+${wUnit()}` : wUnit()}</span><span>${ex.timed ? 'Sec' : 'Reps'}</span><span></span></div>
      ${sets}
      <div class="row"><button class="btn sm" data-action="addSet" data-e="${i}">+ Add set</button>${en.sets.length > 1 ? `<button class="btn sm" data-action="delSet" data-e="${i}">− Remove set</button>` : ''}</div></div>`;
  }).join('');
  const tiers = tiersFor(S.profile.equipment);
  const addable = EXERCISES.filter(e => tiers.includes(e.equip) && !a.entries.some(x => x.exId === e.id));
  return `<header class="page-head session-head"><div><div class="eyebrow">Workout in progress</div><h1>${esc(a.name)}</h1></div><div class="elapsed" id="elapsed">${fmtDur((Date.now() - a.start) / 1000)}</div></header>
    <div class="grid">${entries}</div>
    <div class="card"><label>Add an exercise<select data-change="sessionAdd"><option value="">Choose…</option>${addable.map(e => `<option value="${e.id}">${esc(e.muscle)} – ${esc(e.name)}</option>`).join('')}</select></label></div>
    <div class="row"><button class="btn danger" data-action="cancelWorkout">Discard</button><button class="btn primary grow" data-action="finish">Finish workout</button></div>`;
}

function summaryView() {
  const s = ui.summary;
  return `<section class="summary card accent">${gradeStamp(s)}<div class="eyebrow">Quest cleared ${kana('クエストクリア')}</div><h1>Workout complete</h1><p class="muted">${esc(s.name)}</p>
    <div class="tiles"><div class="tile gain"><b>+${s.xp}</b><span>XP earned</span></div><div class="tile"><b>${fmtDur(s.dur)}</b><span>Time</span></div><div class="tile"><b>${s.sets}</b><span>Sets</span></div><div class="tile"><b>${Math.round(s.volume).toLocaleString()}</b><span>${wUnit()} lifted</span></div></div>
    ${s.prs.length ? `<p><b>New personal bests:</b> ${s.prs.map(esc).join(', ')}</p>` : ''}
    <p class="muted">Have a meal with protein and carbs within a couple of hours to finish today's quest.</p>
    <div class="row"><a class="btn grow" href="#meals" data-action="closeSummary">See meals</a><button class="btn primary grow" data-action="closeSummary">Done</button></div></section>`;
}

/* --- meals --- */
views.meals = () => {
  const d = ui.mealDate || today(), t = targets(), e = eaten(d), plan = mealPlan(d), log = S.foodLog[d] || [];
  const slotName = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack', snack2: 'Snack 2' };
  const planned = plan.reduce((a, x) => ({ kcal: a.kcal + x.kcal, p: a.p + x.p }), { kcal: 0, p: 0 });
  const rows = plan.map(x => {
    const logged = log.some(l => l.slot === x.slot);
    return `<li class="mealrow ${logged ? 'logged' : ''}"><details class="grow"><summary><small class="eyebrow">${slotName[x.slot]}</small><span>${esc(x.meal.name)}</span>
        <small class="muted">${x.kcal} kcal · P ${x.p} · C ${x.c} · F ${x.f}</small></summary>
        <p class="cue">${x.mult !== 1 ? `<b>Portion:</b> ${x.mult}× the usual serving.<br>` : ''}<b>Ingredients:</b> ${esc(x.meal.ingredients)}.<br><b>Method:</b> ${esc(x.meal.how)}</p></details>
      <button class="btn sm icon" data-action="swapMeal" data-id="${x.slot}" ${logged ? 'disabled' : ''} aria-label="Swap ${slotName[x.slot]} for another meal">↻</button>
      <button class="btn sm icon ${logged ? 'on' : 'primary'}" data-action="logMeal" data-id="${x.slot}" aria-pressed="${logged}" aria-label="${logged ? 'Undo eaten' : 'Mark as eaten'}: ${esc(x.meal.name)}">✓</button></li>`;
  }).join('');
  const lowProtein = planned.p < t.protein * 0.85;
  const isToday = d === today();
  return `<header class="page-head"><h1>Meals</h1>
      <div class="pager"><button class="btn sm" data-action="mealDay" data-n="-1" aria-label="Previous day">‹</button><span>${isToday ? 'Today' : parseDate(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span><button class="btn sm" data-action="mealDay" data-n="1" aria-label="Next day">›</button></div></header>
    <div class="card"><div class="card-head"><h3>Fuel</h3><span class="muted">${Math.abs(Math.round(t.kcal - e.kcal))} kcal ${t.kcal - e.kcal >= 0 ? 'left' : 'over'}</span></div>
      ${meter('Calories', e.kcal, t.kcal, 'kcal')}${macroRow(e, t)}</div>
    <div class="card"><div class="card-head"><h3>${isToday ? 'Today\'s' : 'This day\'s'} menu</h3><span class="muted small">✓ eaten · ↻ swap</span></div>
      <ul class="plain">${rows}</ul>
      <p class="muted small">Tap a meal for the recipe. Portions fit your ${t.kcal} kcal target.${lowProtein ? ' Add a protein shake to reach your protein goal.' : ''}</p></div>
    <div class="card"><div class="card-head"><h3>Food log</h3><span class="muted">${log.length} item${log.length === 1 ? '' : 's'}</span></div>
      ${log.length ? `<ul class="plain foodlog">${log.map(l => `<li><span>${esc(l.name)}<small class="muted"> P ${l.p} · C ${l.c} · F ${l.f}</small></span><span class="row"><b>${l.kcal}</b><button class="btn sm danger" data-action="delFood" data-id="${l.id}" aria-label="Delete ${esc(l.name)}">✕</button></span></li>`).join('')}</ul>` : '<p class="muted small">Nothing logged yet. Tick a meal above or search below.</p>'}
      ${foodPanel()}
      <details class="manual"><summary class="muted small">Enter calories by hand instead</summary>
      <form data-form="food" class="foodform"><label>Food name<input name="name" placeholder="e.g. Chicken sandwich" maxlength="60" required></label>
        <div class="split four"><label>kcal<input name="kcal" type="number" inputmode="numeric" min="0" max="5000" required></label><label>Protein<input name="p" type="number" inputmode="numeric" min="0" max="500" placeholder="g"></label><label>Carbs<input name="c" type="number" inputmode="numeric" min="0" max="900" placeholder="g"></label><label>Fat<input name="f" type="number" inputmode="numeric" min="0" max="500" placeholder="g"></label></div>
        <button class="btn primary block">Add to log</button></form></details></div>
    <p class="muted small">Calorie and macro targets are estimates (Mifflin-St Jeor). They are general guidance, not medical advice. Check with a doctor or dietitian if you have a health condition.</p>`;
};

/* --- progress --- */
views.progress = () => {
  const first = S.weights[0], last = S.weights[S.weights.length - 1];
  const delta = first && last && first !== last ? toDisp(last.kg) - toDisp(first.kg) : null;
  const best = Object.entries(bestLifts()).sort((a, b) => b[1].v - a[1].v);
  const history = [...S.workouts].reverse().map(w => {
    const vol = w.entries.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.w || 0) * (s.r || 0), 0), 0);
    return `<li><details><summary><span>${esc(w.name)}<small class="muted"> ${shortDate(w.date)}</small></span><span class="muted">${fmtDur(w.dur)}${vol ? ` · ${Math.round(toDisp(vol)).toLocaleString()} ${wUnit()}` : ''}</span></summary>
      <div class="cue">${w.entries.map(e => `<div><b>${esc(EX[e.exId]?.name || 'Exercise')}</b>: ${e.sets.map(s => (s.w ? `${toDisp(s.w)}×${s.r}` : `${s.r}`)).join(', ')}</div>`).join('')}
      <button class="btn sm danger" data-action="delWorkout" data-id="${w.id}">Delete workout</button></div></details></li>`;
  });
  const fold = (items, n, label) => items.slice(0, n).join('') + (items.length > n ? `</ul><details class="fold"><summary class="muted small">Show ${items.length - n} more ${label}</summary><ul class="plain exlist">${items.slice(n).join('')}</ul></details><ul hidden>` : '');
  return `<header class="page-head"><h1>Progress</h1></header>
    <div class="tiles"><div class="tile"><b>${S.workouts.length}</b><span>Workouts</span></div><div class="tile"><b>${workoutsThisWeek()}/${S.plan.days.length}</b><span>This week</span></div>
      <div class="tile"><b>${weekStreak()}</b><span>Week streak</span></div><div class="tile"><b>${delta == null ? '–' : (delta > 0 ? '+' : '') + delta.toFixed(1)}</b><span>${wUnit()} change</span></div></div>
    <div class="grid">
    ${statsCard()}
    <div class="card"><div class="card-head"><h3>Body weight (${wUnit()})</h3></div><div class="chart" id="weightChart"></div>
      <form class="row wrap weighform" data-form="weight"><input name="w" type="number" inputmode="decimal" step="0.1" placeholder="Weight (${wUnit()})" aria-label="Weight" required><input name="date" type="date" value="${today()}" max="${today()}" aria-label="Date"><button class="btn primary">Log</button></form>
      ${S.weights.length ? `<details><summary class="muted small">All weigh-ins (${S.weights.length})</summary><ul class="plain">${[...S.weights].reverse().map(w => `<li><span>${shortDate(w.date)}</span><span class="row"><b>${toDisp(w.kg)} ${wUnit()}</b><button class="btn sm danger" data-action="delWeight" data-id="${w.date}" aria-label="Delete weigh-in from ${shortDate(w.date)}">✕</button></span></li>`).join('')}</ul></details>` : ''}</div>
    <div class="card"><div class="card-head"><h3>Workouts per week</h3><span class="muted">Last 8 weeks</span></div><div class="chart" id="weekChart"></div></div>
    <div class="card"><div class="card-head"><h3>Personal bests</h3><span class="muted">Top 5 lifts</span></div>
      ${best.length ? `<ul class="plain">${best.slice(0, 5).map(([id, b]) => `<li><span>${esc(EX[id]?.name || id)}</span><span class="nowrap"><b>${toDisp(b.w)} ${wUnit()} × ${b.r}</b> <small class="muted">${shortDate(b.date)}</small></span></li>`).join('')}</ul>` : '<p class="muted">Log weighted sets and your best lifts will show up here.</p>'}</div>
    ${achievementsCard()}
    ${bossLogCard()}
    <div class="card"><div class="card-head"><h3>History</h3></div>${history.length ? `<ul class="plain exlist">${fold(history, 4, 'workouts')}</ul>` : '<p class="muted">No workouts yet. Start one from the Train tab.</p>'}</div>
    </div>`;
};

/* --- profile --- */
views.profile = () => {
  const t = targets();
  return `<header class="page-head"><h1>Profile</h1></header>
    <div class="grid">
    <div class="card"><div class="card-head"><h3>Your numbers</h3></div>
      <ul class="plain"><li><span>Resting burn (BMR)</span><b>${t.bmr} kcal</b></li><li><span>Daily burn (maintenance)</span><b>${t.tdee} kcal</b></li><li><span>Your daily target</span><b>${t.kcal} kcal</b></li>
      <li><span>Protein / carbs / fat</span><b>${t.protein} / ${t.carbs} / ${t.fat} g</b></li></ul></div>
    <div class="card"><div class="card-head"><h3>About you</h3><span class="muted small">${GOALS[S.profile.goal]} · ${S.profile.days} days a week</span></div>
      <details class="fold"><summary class="btn sm">Edit profile</summary>${profileForm(S.profile, false)}</details></div>
    <div class="card"><div class="card-head"><h3>Account</h3></div>${accountBody()}</div>
    <div class="card"><div class="card-head"><h3>Sound</h3></div>
      <ul class="plain"><li><span>Background music<small class="muted block">Calm while you browse, faster during a workout</small></span><button class="btn sm ${music.on ? 'primary' : ''}" data-action="toggleMusic" aria-pressed="${music.on}">${music.on ? 'On' : 'Off'}</button></li>
      <li><span>Sound effects<small class="muted block">Taps, sets, XP, level-ups and boss hits</small></span><button class="btn sm ${sfx.on ? 'primary' : ''}" data-action="toggleSound" aria-pressed="${sfx.on}">${sfx.on ? 'On' : 'Off'}</button></li></ul>
      <p class="muted small">Your phone's silent switch also mutes both.</p></div>
    <div class="card"><div class="card-head"><h3>Your data</h3></div>
      <p class="muted">${cloud.user ? 'Your data is saved to your account and on this device.' : 'Everything is stored only in this browser on this device.'} You can also export a backup file.</p>
      <div class="row wrap"><button class="btn" data-action="export">Export backup</button><label class="btn filebtn">Import backup<input type="file" accept="application/json,.json" data-change="import" hidden></label><button class="btn danger" data-action="reset">Erase everything</button></div></div>
    </div>`;
};

/* ---------- charts ---------- */
function niceStep(raw) {
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 2, 2.5, 5, 10].map(m => m * pow).find(s => s >= raw) || raw;
}

function showTip(html, x, y) {
  const tip = $('#tip');
  tip.innerHTML = html; tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = clamp(x - w / 2, 8, window.innerWidth - w - 8) + 'px';
  tip.style.top = Math.max(8, y - h - 14) + 'px';
}
const hideTip = () => { $('#tip').hidden = true; };

function lineChart(el, pts, unit) {
  if (pts.length < 2) { el.innerHTML = '<p class="muted empty">Log at least two weigh-ins to see your trend.</p>'; return; }
  const W = el.clientWidth || 320, H = 200, m = { l: 38, r: 46, t: 12, b: 26 };
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  let lo = Math.min(...pts.map(p => p.y)), hi = Math.max(...pts.map(p => p.y));
  const step = niceStep(Math.max(hi - lo, 1) / 3);
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (hi === lo) hi = lo + step;
  const x = t => m.l + ((t - t0) / (t1 - t0 || 1)) * (W - m.l - m.r);
  const y = v => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
  let grid = '';
  for (let v = lo; v <= hi + 1e-9; v += step) grid += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${+v.toFixed(1)}</text>`;
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.y).toFixed(1)}`).join('');
  const dots = pts.length <= 24 ? pts.map(p => `<circle class="dot" cx="${x(p.t)}" cy="${y(p.y)}" r="4"/>`).join('') : '';
  const lastP = pts[pts.length - 1];
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Body weight over time, latest ${lastP.y} ${unit}">${grid}
    <text class="axis" x="${m.l}" y="${H - 6}">${pts[0].label}</text><text class="axis" x="${W - m.r}" y="${H - 6}" text-anchor="end">${lastP.label}</text>
    <line class="cross" y1="${m.t}" y2="${H - m.b}" visibility="hidden"/><path class="line" d="${path}"/>${dots}
    <circle class="dot hot" r="5" visibility="hidden"/><text class="endlabel" x="${x(lastP.t) + 8}" y="${y(lastP.y) + 4}">${lastP.y}</text>
    <rect class="hit" x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent"/></svg>`;
  const svg = $('svg', el), cross = $('.cross', el), hot = $('.hot', el);
  const move = ev => {
    const r = svg.getBoundingClientRect(), px = ev.clientX - r.left;
    const p = pts.reduce((a, b) => (Math.abs(x(b.t) - px) < Math.abs(x(a.t) - px) ? b : a));
    cross.setAttribute('x1', x(p.t)); cross.setAttribute('x2', x(p.t)); cross.setAttribute('visibility', 'visible');
    hot.setAttribute('cx', x(p.t)); hot.setAttribute('cy', y(p.y)); hot.setAttribute('visibility', 'visible');
    showTip(`<b>${p.y} ${unit}</b><span>${p.label}</span>`, r.left + x(p.t), r.top + y(p.y));
  };
  const leave = () => { cross.setAttribute('visibility', 'hidden'); hot.setAttribute('visibility', 'hidden'); hideTip(); };
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', leave);
}

function barChart(el, items, unit) {
  const W = el.clientWidth || 320, H = 180, m = { l: 26, r: 8, t: 12, b: 26 };
  const hi = Math.max(2, ...items.map(i => i.value));
  const step = Math.max(1, Math.ceil(hi / 4));
  const top = Math.ceil(hi / step) * step;
  const band = (W - m.l - m.r) / items.length, bw = Math.min(28, band - 6), base = H - m.b;
  const y = v => m.t + (1 - v / top) * (base - m.t);
  let grid = '';
  for (let v = 0; v <= top; v += step) grid += `<line class="grid ${v ? '' : 'base'}" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  const bars = items.map((it, i) => {
    const cx = m.l + band * i + band / 2, x0 = cx - bw / 2, yy = y(it.value), r = Math.min(4, (base - yy) / 2);
    const bar = it.value ? `<path class="bar" d="M${x0},${base}V${yy + r}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}V${base}z"/>` : '';
    const lab = items.length <= 8 && (band > 44 || i % 2 === 1) ? `<text class="axis" x="${cx}" y="${H - 6}" text-anchor="middle">${it.label}</text>` : '';
    return `<g class="band" data-i="${i}">${bar}${lab}<rect x="${m.l + band * i}" y="0" width="${band}" height="${base}" fill="transparent"/></g>`;
  }).join('');
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Workouts per week for the last ${items.length} weeks">${grid}${bars}</svg>`;
  el.querySelectorAll('.band').forEach(g => {
    const it = items[+g.dataset.i];
    const show = () => { const r = g.getBoundingClientRect(); g.classList.add('hover'); showTip(`<b>${it.value} ${unit}${it.value === 1 ? '' : 's'}</b><span>Week of ${it.label}</span>`, r.left + r.width / 2, r.top + y(it.value)); };
    g.addEventListener('pointerenter', show); g.addEventListener('pointerdown', show);
    g.addEventListener('pointerleave', () => { g.classList.remove('hover'); hideTip(); });
  });
}

function drawCharts() {
  const wc = $('#weightChart'), bc = $('#weekChart');
  if (wc) lineChart(wc, S.weights.map(w => ({ t: parseDate(w.date).getTime(), y: +toDisp(w.kg).toFixed(1), label: shortDate(w.date) })), wUnit());
  if (bc) {
    const ws = weekStart(today());
    barChart(bc, Array.from({ length: 8 }, (_, i) => {
      const start = addDays(ws, -7 * (7 - i));
      return { label: shortDate(start), value: S.workouts.filter(w => weekStart(w.date) === start).length };
    }), 'workout');
  }
}

/* ---------- rest timer ---------- */
function startRest(sec) {
  ui.restTotal = sec; ui.restEnd = Date.now() + sec * 1000;
  tick();
}
function stopRest() { ui.restEnd = 0; $('#rest').hidden = true; }
function tick() {
  const qr = $('#questReset');
  if (qr) qr.textContent = resetCountdown();
  const el = $('#elapsed');
  if (el && S.active) el.textContent = fmtDur((Date.now() - S.active.start) / 1000);
  const bar = $('#rest');
  if (!ui.restEnd) return;
  const left = (ui.restEnd - Date.now()) / 1000;
  bar.classList.toggle('ending', left > 0 && left <= 5);
  if (left <= 0) {
    stopRest();
    try { navigator.vibrate?.([200, 100, 200]); } catch { /* not supported */ }
    toast('Rest over. Next set!');
    sfx.play('rest');
    return;
  }
  if (bar.hidden || !bar.firstChild) {
    bar.hidden = false;
    bar.innerHTML = `<div class="rest-fill"></div><div class="rest-body"><span>Rest <b id="restLeft"></b></span><span class="row"><button class="btn sm" data-action="restAdd">+15s</button><button class="btn sm" data-action="restSkip">Skip</button></span></div>`;
  }
  $('#restLeft').textContent = fmtDur(Math.ceil(left));
  $('.rest-fill', bar).style.width = clamp((left / ui.restTotal) * 100, 0, 100) + '%';
}
setInterval(tick, 500);

/* ---------- actions ---------- */
const planDay = id => S.plan.days.find(d => d.id === id);
const mealDate = () => ui.mealDate || today();

const actions = {
  stepNext: () => {
    const form = $('#profileForm'), step = +form.dataset.step;
    if (step === 1 && !checkProfile(form, readProfile(form))) return false;
    form.dataset.step = step + 1; window.scrollTo(0, 0);
    return false;
  },
  stepBack: () => { const form = $('#profileForm'); form.dataset.step = Math.max(1, +form.dataset.step - 1); return false; },
  trainTab: d => { ui.trainTab = d.id; },
  libMuscle: d => { ui.libMuscle = d.id; },
  editDay: d => { ui.editDay = ui.editDay === d.id ? null : d.id; },
  sets: d => { const x = planDay(d.day).exercises[d.i]; x.sets = clamp(x.sets + +d.n, 1, 8); },
  removeEx: d => { planDay(d.day).exercises.splice(d.i, 1); },
  swap: d => {
    const day = planDay(d.day), x = day.exercises[d.i];
    const c = candidates(EX[x.exId].pattern, S.profile.equipment);
    const start = c.findIndex(e => e.id === x.exId);
    for (let k = 1; k <= c.length; k++) {
      const n = c[(start + k) % c.length];
      if (!day.exercises.some(e => e.exId === n.id)) { day.exercises[d.i] = { exId: n.id, ...prescription(n, S.profile), sets: x.sets }; return; }
    }
    toast('No other exercise for that movement with your equipment.');
  },
  regen: () => { if (confirm('Replace your current plan with a fresh recommended one?')) { generatePlan(); ui.editDay = null; toast('Plan rebuilt'); } },
  start: d => { const day = planDay(d.id); beginWorkout(day.name, day.id, day.exercises); },
  startEmpty: () => beginWorkout('Custom workout', null, []),
  toggleSet: d => {
    const en = S.active.entries[d.e], s = en.sets[d.s];
    s.done = !s.done;
    ui.pop = s.done ? `${d.e}-${d.s}` : null;
    sfx.play(s.done ? 'set' : 'undo');
    if (s.done) { if (s.r == null) s.r = lowRep(en.reps); startRest(en.rest || 60); } else stopRest();
  },
  addSet: d => { const sets = S.active.entries[d.e].sets, l = sets[sets.length - 1]; sets.push({ w: l?.w ?? null, r: null, done: false }); },
  delSet: d => { S.active.entries[d.e].sets.pop(); },
  dropEntry: d => { S.active.entries.splice(d.e, 1); },
  cancelWorkout: () => { if (confirm('Discard this workout? Nothing will be saved.')) { S.active = null; stopRest(); } },
  finish: finishWorkout,
  closeSummary: () => { ui.summary = null; },
  restAdd: () => { ui.restEnd += 15000; ui.restTotal += 15; return false; },
  restSkip: () => { stopRest(); return false; },
  water: d => { const day = today(); S.water[day] = clamp((S.water[day] || 0) + +d.n, 0, 30); },
  mealDay: d => { const n = addDays(mealDate(), +d.n); ui.mealDate = n === today() ? null : n; },
  swapMeal: d => { const day = mealDate(); (S.mealSwaps[day] ||= {})[d.id] = ((S.mealSwaps[day][d.id] || 0) + 1); },
  logMeal: d => {
    const day = mealDate(), log = (S.foodLog[day] ||= []);
    const i = log.findIndex(l => l.slot === d.id);
    if (i >= 0) { log.splice(i, 1); return; }
    const x = mealPlan(day).find(m => m.slot === d.id);
    log.push({ id: uid(), slot: x.slot, name: x.meal.name, kcal: x.kcal, p: x.p, c: x.c, f: x.f });
  },
  delFood: d => { const day = mealDate(); S.foodLog[day] = (S.foodLog[day] || []).filter(l => l.id !== d.id); },
  delWeight: d => { S.weights = S.weights.filter(w => w.date !== d.id); if (S.weights.length) S.profile.weightKg = S.weights[S.weights.length - 1].kg; },
  delWorkout: d => { if (confirm('Delete this workout from your history?')) S.workouts = S.workouts.filter(w => w.id !== d.id); },
  export: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    a.download = `overlevel-backup-${today()}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return false;
  },
  reset: () => {
    if (!confirm(`Erase your profile, plan and all logged data from this device${cloud.user ? ' and from your account' : ''}? This cannot be undone.`)) return false;
    cloudErase();
    S = Object.assign({}, DEFAULTS, { workouts: [], weights: [], mealSwaps: {}, foodLog: {}, water: {} });
    stopRest(); location.hash = '';
  },
};

function beginWorkout(name, dayId, exercises) {
  if (S.active && !confirm('You already have a workout in progress. Replace it?')) return;
  S.active = { id: uid(), date: today(), start: Date.now(), name, dayId, entries: exercises.map(mkEntry) };
  ui.summary = null;
  if (location.hash !== '#train') location.hash = '#train';
  window.scrollTo(0, 0);
}

function finishWorkout() {
  const a = S.active;
  const entries = a.entries.map(e => ({ exId: e.exId, sets: e.sets.filter(s => s.done && s.r > 0).map(s => ({ w: s.w || 0, r: s.r })) })).filter(e => e.sets.length);
  if (!entries.length) { toast('Tick off at least one set first, or discard the workout.'); sfx.play('error'); return false; }
  const open = a.entries.reduce((n, e) => n + e.sets.filter(s => !s.done).length, 0);
  if (open && !confirm(`${open} set${open === 1 ? ' is' : 's are'} not ticked off. Finish anyway?`)) return false;
  const before = bestLifts();
  const w = { id: a.id, date: a.date, name: a.name, dayId: a.dayId, dur: Math.round((Date.now() - a.start) / 1000), entries };
  S.workouts.push(w);
  S.workouts.sort((x, y) => x.date.localeCompare(y.date));
  const after = bestLifts();
  ui.summary = {
    name: w.name, dur: w.dur,
    sets: entries.reduce((n, e) => n + e.sets.length, 0),
    volume: toDisp(entries.reduce((n, e) => n + e.sets.reduce((b, s) => b + s.w * s.r, 0), 0)) || 0,
    total: a.entries.reduce((n, e) => n + e.sets.length, 0),
    xp: XP.workout + XP.set * entries.reduce((n, e) => n + e.sets.length, 0),
    prs: entries.filter(e => after[e.exId] && before[e.exId] && after[e.exId].v > before[e.exId].v + 1e-6).map(e => EX[e.exId].name),
  };
  S.active = null; stopRest();
  ui.fanfare = true; // the summary screen plays the workout-complete sound instead of the plain XP chime
  window.scrollTo(0, 0);
}

/* ---------- events ---------- */
const view = $('#view');

document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-action]');
  if (!b || b.disabled) return;
  const fn = actions[b.dataset.action];
  if (!fn) return;
  const r = fn(b.dataset);
  save();
  if (r !== false) render();
});

view.addEventListener('input', ev => {
  const el = ev.target, d = el.dataset;
  if (d.input === 'setW') S.active.entries[d.e].sets[d.s].w = fromDisp(el.value);
  else if (d.input === 'setR') { const n = parseInt(el.value, 10); S.active.entries[d.e].sets[d.s].r = isFinite(n) && n >= 0 ? n : null; }
  else if (d.input === 'planReps') planDay(d.day).exercises[d.i].reps = el.value.trim() || '10';
  else return;
  save();
});

view.addEventListener('change', ev => {
  const el = ev.target, d = el.dataset;
  if (d.change === 'units') {
    const form = el.form, p = readProfile(form), first = !S.profile;
    form.outerHTML = profileForm(p, first);
    return;
  }
  if (d.change === 'addEx' && el.value) {
    const ex = EX[el.value];
    planDay(d.day).exercises.push({ exId: ex.id, ...prescription(ex, S.profile) });
  } else if (d.change === 'weekday') {
    planDay(d.day).weekday = el.value === '' ? null : +el.value;
  } else if (d.change === 'sessionAdd' && el.value) {
    const ex = EX[el.value];
    S.active.entries.push(mkEntry({ exId: ex.id, ...prescription(ex, S.profile) }));
  } else if (d.change === 'import') {
    const file = el.files[0];
    if (!file) return;
    file.text().then(txt => {
      const data = JSON.parse(txt);
      if (!data || typeof data !== 'object' || !data.profile || !data.plan) throw new Error('bad');
      if (!confirm('Replace everything on this device with the backup?')) return;
      S = Object.assign({}, DEFAULTS, data);
      save(); render(); toast('Backup imported');
    }).catch(() => toast('That file is not a Overlevel backup.'));
    return;
  } else return;
  save(); render();
});

view.addEventListener('submit', ev => {
  ev.preventDefault();
  const form = ev.target, f = form.elements;
  if (form.id === 'profileForm') return submitProfile(form);
  if (form.dataset.form === 'weight') {
    const kg = fromDisp(f.w.value);
    if (!(kg >= 30 && kg <= 300)) return toast('Enter a valid weight.');
    logWeight(kg, f.date?.value || today());
    toast('Weight logged');
  } else if (form.dataset.form === 'food') {
    const n = k => clamp(Math.round(parseFloat(f[k].value) || 0), 0, 5000);
    if (!f.name.value.trim() || !f.kcal.value) return toast('Add a name and calories.');
    (S.foodLog[mealDate()] ||= []).push({ id: uid(), name: f.name.value.trim(), kcal: n('kcal'), p: n('p'), c: n('c'), f: n('f') });
  } else return; // other forms are handled in food.js / cloud.js
  save(); render();
});

/* ---------- render / routing ---------- */
let lastTab = null;
function render() {
  const nav = $('#nav');
  hideTip();
  if (!S.profile || !S.plan) {
    nav.hidden = true; document.body.classList.add('no-nav');
    view.innerHTML = setupView();
    return;
  }
  nav.hidden = false; document.body.classList.remove('no-nav');
  let tab = location.hash.slice(1);
  if (!views[tab]) tab = 'today';
  nav.querySelectorAll('a').forEach(a => { const on = a.dataset.tab === tab; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  view.innerHTML = views[tab]();
  document.body.classList.toggle('resting-ok', !!S.active);
  music.setMode(S.active ? 'battle' : 'calm');
  if (tab !== lastTab) { window.scrollTo(0, 0); lastTab = tab; view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); }
  drawCharts();
  gameAfterRender();
  ui.pop = null;
}

window.addEventListener('hashchange', render);
let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(drawCharts, 150); });
// First render happens in cloud.js once every script has loaded.
