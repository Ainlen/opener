'use strict';
/* Game layer: XP, levels, ranks, daily quests, stats and achievements.
   Everything is derived from the logged data, so it needs no extra storage and syncs with the account. */

const XP = { workout: 100, set: 5, quest: 30, allQuests: 80, weighIn: 10 };
const RANKS = [[45, 'S', 'Sovereign'], [30, 'A', 'Champion'], [20, 'B', 'Vanguard'], [10, 'C', 'Challenger'], [5, 'D', 'Adept'], [1, 'E', 'Initiate']];
const levelCost = level => 200 + 60 * (level - 1); // XP needed to go from level to level + 1

function questsFor(date) {
  const t = targets(), e = eaten(date), goal = waterGoal();
  const training = S.plan.days.some(d => d.weekday === dow(date));
  const worked = S.workouts.some(w => w.date === date);
  const weighed = S.weights.some(w => w.date === date);
  const proteinGoal = Math.round(t.protein * 0.9);
  const q = (id, name, have, need, unit = '') => ({ id, name, have: Math.min(have, need), need, unit, done: have >= need });
  return [
    training || worked ? q('train', 'Complete today\'s training', worked ? 1 : 0, 1) : q('recover', 'Rest day: log your body weight', weighed ? 1 : 0, 1),
    q('protein', 'Eat your protein', Math.round(e.p), proteinGoal, 'g'),
    q('water', 'Drink your water', S.water[date] || 0, goal, 'glasses'),
    q('meals', 'Log 3 meals or foods', (S.foodLog[date] || []).length, 3),
  ];
}

function game() {
  const days = new Set([...Object.keys(S.foodLog), ...Object.keys(S.water), ...S.workouts.map(w => w.date), ...S.weights.map(w => w.date)]);
  let xp = 0, questDays = 0, waterDays = 0, proteinDays = 0, questsDone = 0;
  for (const d of days) {
    const qs = questsFor(d), n = qs.filter(q => q.done).length;
    questsDone += n;
    xp += n * XP.quest;
    if (n === qs.length) { xp += XP.allQuests; questDays++; }
    if (qs[2].done) waterDays++;
    if (qs[1].done) proteinDays++;
  }
  const sets = S.workouts.reduce((a, w) => a + w.entries.reduce((b, e) => b + e.sets.length, 0), 0);
  xp += S.workouts.length * XP.workout + sets * XP.set + S.weights.length * XP.weighIn;
  let level = 1, into = xp;
  while (into >= levelCost(level)) { into -= levelCost(level); level++; }
  const [, rank, title] = RANKS.find(r => level >= r[0]);
  const lifts = Object.values(bestLifts()).reduce((a, b) => a + b.v, 0);
  const foods = Object.values(S.foodLog).reduce((a, l) => a + l.length, 0);
  return {
    xp, level, into, need: levelCost(level), rank, title, questDays, waterDays, proteinDays, questsDone, sets, foods,
    stats: [
      ['STR', 'Strength', 10 + Math.round(lifts / 20), 'Grows with your best lifts'],
      ['END', 'Endurance', 10 + Math.floor(sets / 15), 'Grows with every set you finish'],
      ['VIT', 'Vitality', 10 + waterDays + Math.floor(S.weights.length / 2), 'Grows with water goals and weigh-ins'],
      ['FUE', 'Fuel', 10 + proteinDays * 2, 'Grows when you hit your protein'],
      ['DSC', 'Discipline', 10 + weekStreak() * 3 + questDays, 'Grows with streaks and cleared quest days'],
    ],
  };
}

function achievements(g) {
  const n = S.workouts.length, prs = Object.keys(bestLifts()).length;
  return [
    ['First Step', 'Finish your first workout', n >= 1], ['Getting Serious', 'Finish 10 workouts', n >= 10],
    ['Iron Habit', 'Finish 25 workouts', n >= 25], ['Unbreakable', 'Finish 50 workouts', n >= 50],
    ['Quest Clear', 'Clear every daily quest in one day', g.questDays >= 1], ['Relentless', 'Clear every daily quest on 7 days', g.questDays >= 7],
    ['Hydrated', 'Hit your water goal on 7 days', g.waterDays >= 7], ['Well Fed', 'Hit your protein goal on 7 days', g.proteinDays >= 7],
    ['On a Roll', 'Train 4 weeks in a row', weekStreak() >= 4], ['Arsenal', 'Set a record on 10 different lifts', prs >= 10],
    ['Bookkeeper', 'Log 50 foods', g.foods >= 50], ['Rank Up', 'Reach Rank D (level 5)', g.level >= 5],
  ].map(([name, how, done]) => ({ name, how, done }));
}

const xpBar = g => `<div class="xp"><div class="xp-top"><span>LV. ${g.level}</span><span>${g.into} / ${g.need} XP</span></div>
  <div class="track" role="progressbar" aria-label="Experience to next level" aria-valuemin="0" aria-valuemax="${g.need}" aria-valuenow="${g.into}"><div class="fill" style="width:${(g.into / g.need) * 100}%"></div></div></div>`;

function statusCard() {
  const g = game();
  return `<div class="card window status"><div class="window-title">Status</div>
    <div class="status-row"><div class="rank rank-${g.rank}" aria-label="Rank ${g.rank}"><span>${g.rank}</span></div>
      <div class="grow"><h2>${esc(S.profile.name || 'Player')}</h2><p class="muted">Rank ${g.rank} · ${g.title} · ${g.xp.toLocaleString()} XP total</p></div></div>
    ${xpBar(g)}</div>`;
}

function resetCountdown() {
  const now = new Date(), end = new Date(now); end.setHours(24, 0, 0, 0);
  const s = Math.max(0, Math.floor((end - now) / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(n => String(n).padStart(2, '0')).join(':');
}

function questCard() {
  const qs = questsFor(today()), done = qs.filter(q => q.done).length, all = done === qs.length;
  return `<div class="card window quest ${all ? 'cleared' : ''}"><div class="window-title">Daily quest</div>
    <div class="card-head"><h3>${all ? 'Quest cleared' : `${done} of ${qs.length} objectives`}</h3><span class="muted small">Resets in <span id="questReset">${resetCountdown()}</span></span></div>
    <ul class="plain quests">${qs.map(q => `<li class="${q.done ? 'done' : ''}"><span class="box" aria-hidden="true">${q.done ? '✓' : ''}</span>
      <span class="grow">${q.name}<small class="muted">${q.need > 1 ? `${q.have} / ${q.need} ${q.unit}` : (q.done ? 'Complete' : 'Not done yet')}</small></span><b>+${XP.quest} XP</b></li>`).join('')}</ul>
    <p class="${all ? 'reward' : 'muted'} small">${all ? `Bonus earned: +${XP.allQuests} XP. Come back tomorrow for a new quest.` : `Clear all ${qs.length} for a +${XP.allQuests} XP bonus.`}</p></div>`;
}

function statsCard() {
  const g = game(), top = Math.max(30, ...g.stats.map(s => s[2]));
  return `<div class="card window"><div class="window-title">Abilities</div>${xpBar(g)}
    <ul class="plain stats">${g.stats.map(([abbr, name, val, how]) => `<li><span class="abbr">${abbr}</span><span class="grow">${name}<small class="muted">${how}</small>
      <span class="track"><span class="fill" style="width:${(val / top) * 100}%"></span></span></span><b>${val}</b></li>`).join('')}</ul></div>`;
}

function achievementsCard() {
  const list = achievements(game()), got = list.filter(a => a.done).length;
  return `<div class="card window"><div class="window-title">Titles</div><div class="card-head"><h3>Achievements</h3><span class="muted">${got} of ${list.length} unlocked</span></div>
    <ul class="plain badges">${list.map(a => `<li class="${a.done ? 'done' : ''}"><span class="box" aria-hidden="true">${a.done ? '★' : '🔒'}</span><span>${a.name}<small class="muted">${a.how}</small></span></li>`).join('')}</ul></div>`;
}

// XP pop-up and level-up window, shown when the totals rise between renders.
let gameSeen = null, xpTimer;
function gameAfterRender() {
  if (!S.profile || !S.plan) { gameSeen = null; return; }
  const g = game();
  if (gameSeen && g.xp > gameSeen.xp) {
    const el = $('#xpPop');
    el.textContent = `+${g.xp - gameSeen.xp} XP`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(xpTimer); xpTimer = setTimeout(() => el.classList.remove('show'), 1800);
    if (g.level > gameSeen.level) {
      const box = $('#levelup');
      box.innerHTML = `<div class="card window levelbox" role="alertdialog" aria-labelledby="lvTitle"><div class="window-title">System</div>
        <p class="eyebrow">Level up</p><h1 id="lvTitle">Level ${g.level}</h1>
        <p>${g.rank !== gameSeen.rank ? `You have advanced to <b>Rank ${g.rank} · ${g.title}</b>.` : `Rank ${g.rank} · ${g.title}. Keep going.`}</p>
        <button class="btn primary block" data-action="closeLevel">Continue</button></div>`;
      box.hidden = false;
      $('button', box).focus();
    }
  }
  gameSeen = { xp: g.xp, level: g.level, rank: g.rank };
}
actions.closeLevel = () => { $('#levelup').hidden = true; return false; };
