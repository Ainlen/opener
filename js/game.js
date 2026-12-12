'use strict';
/* Game layer: XP, levels, ranks, daily quests, weekly boss, stats and achievements.
   Everything is derived from the logged data, so it needs no extra storage and syncs with the account. */

const XP = { workout: 100, set: 5, quest: 30, allQuests: 80, weighIn: 10, boss: 300 };
const RANKS = [[45, 'S', 'Sovereign'], [30, 'A', 'Champion'], [20, 'B', 'Vanguard'], [10, 'C', 'Challenger'], [5, 'D', 'Adept'], [1, 'E', 'Initiate']];
const BOSSES = [
  ['🗿', 'Iron Golem'], ['🐉', 'Ember Drake'], ['🐺', 'Frost Wolf'], ['🦂', 'Venom Scorpion'], ['🦇', 'Shadow Bat'], ['👹', 'Stone Ogre'],
  ['🐍', 'Sea Serpent'], ['💀', 'Bone Knight'], ['🕷️', 'Widow Queen'], ['🦍', 'Titan Ape'], ['🐗', 'Razor Boar'], ['🦅', 'Storm Eagle'],
  ['🐊', 'Marsh Tyrant'], ['🦈', 'Abyss Shark'], ['🐙', 'Deep Kraken'], ['🦁', 'Sun Lion'], ['🐻', 'Avalanche Bear'], ['🦏', 'Siege Rhino'],
  ['👻', 'Hollow Wraith'], ['🧟', 'Grave Walker'], ['👺', 'Crimson Tengu'], ['🤖', 'Clockwork Sentinel'], ['🦖', 'Ancient Rex'], ['😈', 'Abyss Lord'],
  ['🦑', 'Ink Leviathan'], ['🐲', 'Jade Wyrm'], ['🦬', 'Thunder Bison'], ['🐆', 'Phantom Panther'], ['🦉', 'Night Owl Sage'], ['🐸', 'Toxic Toad King'],
  ['🦀', 'Iron Crab'], ['🐝', 'Hive Empress'], ['🦌', 'Spirit Stag'], ['🐘', 'War Mammoth'], ['👾', 'Void Glitch'], ['🧛', 'Blood Count'],
  ['🧌', 'Bridge Troll'], ['🦚', 'Prism Peacock'], ['🔥', 'Inferno Core'], ['⚡', 'Storm Monarch'],
];
const levelCost = level => 200 + 60 * (level - 1); // XP needed to go from level to level + 1
const kana = text => `<span class="kana" lang="ja" aria-hidden="true">${text}</span>`; // decorative subtitle

function questsFor(date) {
  const t = targets(), e = eaten(date), goal = waterGoal();
  const training = S.plan.days.some(d => d.weekday === dow(date));
  const worked = S.workouts.some(w => w.date === date);
  const weighed = S.weights.some(w => w.date === date);
  const proteinGoal = Math.round(t.protein * 0.9);
  const q = (id, name, have, need, unit = '') => ({ id, name, have: Math.min(have, need), need, unit, done: have >= need });
  return [
    training || worked ? q('train', 'Complete today\'s training', worked ? 1 : 0, 1) : q('recover', 'Rest day: log your weight', weighed ? 1 : 0, 1),
    q('protein', 'Eat your protein', Math.round(e.p), proteinGoal, 'g'),
    q('water', 'Drink your water', S.water[date] || 0, goal, 'glasses'),
    q('meals', 'Log 3 meals or foods', (S.foodLog[date] || []).length, 3),
  ];
}

// Weekly boss: its health is 90% of the sets in your plan, and every logged set that week is one hit.
const bossHp = () => Math.max(10, Math.round(0.9 * S.plan.days.reduce((a, d) => a + d.exercises.reduce((b, x) => b + x.sets, 0), 0)));
const bossFor = ws => BOSSES[((Math.round(parseDate(ws).getTime() / 6048e5) % BOSSES.length) + BOSSES.length) % BOSSES.length];
function setsByWeek() {
  const out = {};
  for (const w of S.workouts) { const ws = weekStart(w.date); out[ws] = (out[ws] || 0) + w.entries.reduce((b, e) => b + e.sets.length, 0); }
  return out;
}

function dayStreak() {
  const active = d => questsFor(d).filter(q => q.done).length >= 2;
  let d = today(), n = 0;
  if (!active(d)) d = addDays(d, -1);
  while (n < 3650 && active(d)) { n++; d = addDays(d, -1); }
  return n;
}

function game() {
  const days = new Set([...Object.keys(S.foodLog), ...Object.keys(S.water), ...S.workouts.map(w => w.date), ...S.weights.map(w => w.date)]);
  let xp = 0, questDays = 0, waterDays = 0, proteinDays = 0;
  for (const d of days) {
    const qs = questsFor(d), n = qs.filter(q => q.done).length;
    xp += n * XP.quest;
    if (n === qs.length) { xp += XP.allQuests; questDays++; }
    if (qs[2].done) waterDays++;
    if (qs[1].done) proteinDays++;
  }
  const weeks = setsByWeek(), hp = bossHp();
  const sets = Object.values(weeks).reduce((a, b) => a + b, 0);
  const bossKills = Object.values(weeks).filter(n => n >= hp).length;
  xp += S.workouts.length * XP.workout + sets * XP.set + S.weights.length * XP.weighIn + bossKills * XP.boss;
  let level = 1, into = xp;
  while (into >= levelCost(level)) { into -= levelCost(level); level++; }
  const [, rank, title] = RANKS.find(r => level >= r[0]);
  const lifts = Object.values(bestLifts()).reduce((a, b) => a + b.v, 0);
  const foods = Object.values(S.foodLog).reduce((a, l) => a + l.length, 0);
  return {
    xp, level, into, need: levelCost(level), rank, title, questDays, waterDays, proteinDays, sets, foods, bossKills,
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
    ['Boss Slayer', 'Defeat a weekly boss', g.bossKills >= 1], ['Raid Veteran', 'Defeat 5 weekly bosses', g.bossKills >= 5],
    ['Quest Clear', 'Clear every daily quest in one day', g.questDays >= 1], ['Relentless', 'Clear every daily quest on 7 days', g.questDays >= 7],
    ['Hydrated', 'Hit your water goal on 7 days', g.waterDays >= 7], ['Well Fed', 'Hit your protein goal on 7 days', g.proteinDays >= 7],
    ['On a Roll', 'Train 4 weeks in a row', weekStreak() >= 4], ['Arsenal', 'Set a record on 10 different lifts', prs >= 10],
    ['Bookkeeper', 'Log 50 foods', g.foods >= 50], ['Rank Up', 'Reach Rank D (level 5)', g.level >= 5],
  ].map(([name, how, done]) => ({ name, how, done }));
}

const xpBar = g => `<div class="xp"><div class="xp-top"><span>LV. ${g.level}</span><span>${g.into} / ${g.need} XP</span></div>
  <div class="track" role="progressbar" aria-label="Experience to next level" aria-valuemin="0" aria-valuemax="${g.need}" aria-valuenow="${g.into}"><div class="fill" style="width:${(g.into / g.need) * 100}%"></div></div></div>`;

function statusCard() {
  const g = game(), streak = dayStreak();
  return `<div class="card window status"><div class="window-title">Status ${kana('ステータス')}</div>
    <button class="musicbtn ${music.on ? 'on' : ''}" data-action="toggleMusic" aria-pressed="${music.on}" aria-label="Background music ${music.on ? 'on' : 'off'}">♪</button>
    <div class="status-row"><div class="rank rank-${g.rank}" aria-label="Rank ${g.rank}"><span>${g.rank}</span></div>
      <div class="grow"><h2>${esc(S.profile.name || 'Player')}</h2><p class="muted small">Rank ${g.rank} · ${g.title}</p></div>
      <div class="streak ${streak ? 'lit' : ''}" title="Days in a row with at least 2 quest objectives done"><b>${streak}</b><span>day streak</span></div></div>
    ${xpBar(g)}</div>`;
}

function resetCountdown() {
  const now = new Date(), end = new Date(now); end.setHours(24, 0, 0, 0);
  const s = Math.max(0, Math.floor((end - now) / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(n => String(n).padStart(2, '0')).join(':');
}

function questAction(q, day) {
  if (q.done) return `<b class="xpdone">+${XP.quest} XP</b>`;
  if (q.id === 'train') {
    if (S.active) return '<a class="btn sm primary" href="#train">Resume</a>';
    return day ? `<button class="btn sm primary" data-action="start" data-id="${day.id}">Start</button>` : '<a class="btn sm primary" href="#train">Train</a>';
  }
  if (q.id === 'water') return `${q.have ? '<button class="btn sm" data-action="water" data-n="-1" aria-label="Remove a glass of water">−</button>' : ''}<button class="btn sm primary" data-action="water" data-n="1" aria-label="Add a glass of water">+1</button>`;
  if (q.id === 'recover') return '<a class="btn sm primary" href="#progress">Log</a>';
  return '<a class="btn sm primary" href="#meals">Log</a>';
}

function questCard() {
  const d = today(), qs = questsFor(d), done = qs.filter(q => q.done).length, all = done === qs.length;
  const doneToday = S.workouts.filter(w => w.date === d);
  const day = S.plan.days.find(x => x.weekday === dow(d) && !doneToday.some(w => w.dayId === x.id));
  return `<div class="card window quest ${all ? 'cleared' : ''}"><div class="window-title">Daily quest ${kana('デイリークエスト')}</div>
    <div class="card-head"><h3>${all ? 'Quest cleared' : `${done} of ${qs.length} done`}</h3><span class="muted small">Resets in <span id="questReset">${resetCountdown()}</span></span></div>
    <ul class="plain quests">${qs.map(q => `<li class="${q.done ? 'done' : ''}"><span class="box" aria-hidden="true">${q.done ? '✓' : ''}</span>
      <span class="grow">${q.id === 'train' && day && !q.done ? `Training: ${esc(day.name)}` : q.name}<small class="muted">${q.need > 1 ? `${q.have} / ${q.need} ${q.unit}` : (q.done ? 'Complete' : `+${XP.quest} XP`)}</small></span>
      <span class="row">${questAction(q, day)}</span></li>`).join('')}</ul>
    <p class="${all ? 'reward' : 'muted'} small">${all ? `Bonus earned: +${XP.allQuests} XP. A new quest arrives tomorrow.` : `Finish all ${qs.length} for a +${XP.allQuests} XP bonus.`}</p></div>`;
}

// What the player last saw of this week's boss, kept on the device only, so new damage can be animated once.
const BOSS_SEEN = 'overlevel.bossSeen';
function bossSeen(ws) {
  try { const v = JSON.parse(localStorage.getItem(BOSS_SEEN)); return v && v.ws === ws ? v.dmg : null; } catch { return null; }
}

function bossCard() {
  const d = today(), ws = weekStart(d), [art, name] = bossFor(ws), hp = bossHp();
  const dmg = Math.min(hp, setsByWeek()[ws] || 0), left = hp - dmg, dead = left <= 0, rage = !dead && left / hp <= 0.25;
  const before = bossSeen(ws), prev = before == null ? dmg : Math.min(before, dmg), hit = dmg - prev;
  if (hit > 0) sfx.play(dead ? 'slain' : 'hit', 0.35); // lined up with the hit animation
  try { localStorage.setItem(BOSS_SEEN, JSON.stringify({ ws, dmg })); } catch { /* storage blocked: no animation memory */ }
  const week = DAYS.map((n, i) => {
    const date = addDays(ws, i), done = S.workouts.some(w => w.date === date), plan = S.plan.days.some(x => x.weekday === i);
    return `<div class="wd ${done ? 'done' : plan ? 'plan' : ''} ${date === d ? 'now' : ''}" title="${DAYS_LONG[i]}: ${done ? 'workout done' : plan ? 'workout planned' : 'rest'}"><span>${n[0]}</span><i>${done ? '✓' : ''}</i></div>`;
  }).join('');
  return `<div class="card window boss ${dead ? 'defeated' : ''} ${rage ? 'enraged' : ''} ${hit > 0 ? (dead ? 'hit slain' : 'hit') : ''}"><div class="window-title">Weekly boss ${kana('ボス')}</div>
    <div class="boss-row"><div class="boss-art" aria-hidden="true"><span class="sprite">${art}</span>${dead ? '<span class="ko">KO</span>' : ''}${hit > 0 ? `<span class="dmg">-${hit}</span>` : ''}</div>
      <div class="grow"><h3>${name}${dead ? ' · defeated' : rage ? ' · enraged' : ''}</h3>
        <div class="hp"><div class="xp-top"><span>HP</span><span>${left} / ${hp}</span></div>
        <div class="track" role="progressbar" aria-label="Boss health" aria-valuemin="0" aria-valuemax="${hp}" aria-valuenow="${left}"><div class="fill" style="width:${((hp - prev) / hp) * 100}%" data-to="${(left / hp) * 100}"></div></div></div></div></div>
    <p class="${dead ? 'reward' : 'muted'} small">${dead ? `Boss defeated: +${XP.boss} XP earned. A new one appears on Monday.` : `Each set you finish this week is one hit. Defeat it for +${XP.boss} XP.`}</p>
    <div class="week">${week}</div></div>`;
}

function bossLogCard() {
  const weeks = setsByWeek(), hp = bossHp();
  const kills = Object.keys(weeks).filter(ws => weeks[ws] >= hp).sort().reverse();
  const row = ws => { const [art, name] = bossFor(ws); return `<li><span><span aria-hidden="true">${art}</span> ${name}</span><small class="muted">Week of ${shortDate(ws)}</small></li>`; };
  return `<div class="card window"><div class="window-title">Boss log ${kana('討伐記録')}</div><div class="card-head"><h3>Bosses defeated</h3><span class="muted">${kills.length} so far</span></div>
    ${kills.length ? `<ul class="plain">${kills.slice(0, 4).map(row).join('')}</ul>${kills.length > 4 ? `<details class="fold"><summary class="muted small">Show ${kills.length - 4} more</summary><ul class="plain">${kills.slice(4).map(row).join('')}</ul></details>` : ''}`
      : '<p class="muted small">None yet. Finish most of your planned sets in a week to bring one down.</p>'}</div>`;
}

function statsCard() {
  const g = game(), top = Math.max(30, ...g.stats.map(s => s[2]));
  return `<div class="card window"><div class="window-title">Abilities ${kana('アビリティ')}</div>${xpBar(g)}
    <ul class="plain stats">${g.stats.map(([abbr, name, val, how]) => `<li title="${how}"><span class="abbr">${abbr}</span><span class="grow">${name}
      <span class="track"><span class="fill" style="width:${(val / top) * 100}%"></span></span></span><b>${val}</b></li>`).join('')}</ul>
    <details class="fold"><summary class="muted small">How do these grow?</summary><p class="cue">${g.stats.map(s => `<span><b>${s[1]}:</b> ${s[3].toLowerCase()}.</span>`).join('')}</p></details></div>`;
}

function achievementsCard() {
  const list = achievements(game()), got = list.filter(a => a.done), locked = list.filter(a => !a.done);
  const row = a => `<li class="${a.done ? 'done' : ''}"><span class="box" aria-hidden="true">${a.done ? '★' : '🔒'}</span><span>${a.name}<small class="muted">${a.how}</small></span></li>`;
  return `<div class="card window"><div class="window-title">Titles ${kana('称号')}</div><div class="card-head"><h3>Achievements</h3><span class="muted">${got.length} of ${list.length}</span></div>
    ${got.length ? `<ul class="plain badges">${got.map(row).join('')}</ul>` : '<p class="muted small">None yet. Finish a workout to earn your first.</p>'}
    ${locked.length ? `<details class="fold"><summary class="muted small">Show ${locked.length} locked</summary><ul class="plain badges">${locked.map(row).join('')}</ul></details>` : ''}</div>`;
}

// Workout result grade: S needs every set plus a new personal best.
function gradeStamp(s) {
  const r = s.total ? s.sets / s.total : 1;
  const g = r >= 1 && s.prs.length ? 'S' : r >= 0.9 ? 'A' : r >= 0.7 ? 'B' : 'C';
  return `<div class="grade grade-${g}" aria-label="Workout grade ${g}"><span>${g}</span><small>rank</small></div>`;
}

// XP pop-up and level-up window, shown when the totals rise between renders.
let gameSeen = null, xpTimer;
function gameAfterRender() {
  // Bars that carry data-to start at their old value and slide to the new one.
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('.fill[data-to]').forEach(el => { el.style.width = el.dataset.to + '%'; })));
  if (!S.profile || !S.plan) { gameSeen = null; return; }
  const g = game(), questAll = questsFor(today()).every(q => q.done);
  if (gameSeen && g.xp > gameSeen.xp) {
    // One sound per gain, most important first.
    sfx.play(g.level > gameSeen.level ? 'level' : ui.fanfare ? 'done' : questAll && !gameSeen.questAll ? 'quest' : 'xp');
    const el = $('#xpPop');
    el.textContent = `+${g.xp - gameSeen.xp} XP`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(xpTimer); xpTimer = setTimeout(() => el.classList.remove('show'), 1800);
    if (g.level > gameSeen.level) {
      const box = $('#levelup');
      box.innerHTML = `<div class="rays" aria-hidden="true"></div><div class="card window levelbox" role="alertdialog" aria-labelledby="lvTitle"><div class="window-title">System ${kana('システム')}</div>
        <p class="eyebrow">Level up ${kana('レベルアップ')}</p><h1 id="lvTitle">Level ${g.level}</h1>
        <p>${g.rank !== gameSeen.rank ? `You have advanced to <b>Rank ${g.rank} · ${g.title}</b>.` : `Rank ${g.rank} · ${g.title}. Keep going.`}</p>
        <button class="btn primary block" data-action="closeLevel">Continue</button></div>`;
      box.hidden = false;
      $('button', box).focus();
    }
  }
  ui.fanfare = false;
  gameSeen = { xp: g.xp, level: g.level, rank: g.rank, questAll };
}
actions.closeLevel = () => { $('#levelup').hidden = true; return false; };
