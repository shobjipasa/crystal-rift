// Persistent progression: one versioned JSON save merged over defaults.
const SAVE_KEY = 'crystal-rift-save';
const LEGACY_BEST_KEY = 'crystal-rift-best';
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];
const PARAMS = new URLSearchParams(location.search);
const AUTO = PARAMS.has('auto'); // test bot: plays by itself
const AUTO_DAILY = PARAMS.has('daily');
const GOD = PARAMS.has('god'); // test only: crystals and edges can't kill you

// Local calendar day, so "tomorrow" starts at the player's midnight, not UTC's.
function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dayDiff(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5);
}
function msToMidnight(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now;
}
function xpNeed(level) { return 100 + 70 * (level - 1); }
function streakReward(count) { return 20 + 10 * Math.min(count, 7); }

function nextStreak(streak, day) {
  if (streak.last === day) return { ...streak, reward: 0 };
  const count = streak.last && dayDiff(streak.last, day) === 1 ? streak.count + 1 : 1;
  return { last: day, count, reward: streakReward(count) };
}
console.assert(nextStreak({ last: '2026-12-17', count: 2 }, '2026-12-17').reward === 0, 'streak: same day pays nothing');
console.assert(nextStreak({ last: '2026-12-17', count: 2 }, '2026-12-18').count === 3, 'streak: next day continues');
console.assert(nextStreak({ last: '2026-12-15', count: 5 }, '2026-12-18').count === 1, 'streak: skipped day resets');
console.assert(nextStreak({ last: '2026-12-31', count: 1 }, '2027-01-01').count === 2, 'streak: across new year');

function seededRng(seed) { return new Phaser.Math.RandomDataGenerator([String(seed)]); }
console.assert(seededRng('x').between(0, 1e6) === seededRng('x').between(0, 1e6), 'seeded rng is deterministic');

const MISSIONS = {
  shards: { goals: [15, 30, 50], text: (n) => `Collect ${n} shards` },
  gates: { goals: [12, 25, 45], text: (n) => `Fly through ${n} gates` },
  runScore: { goals: [4, 8, 14], text: (n) => `Score ${n} in a single run` },
  grazes: { goals: [3, 7, 12], text: (n) => `Graze crystals ${n} times` },
  dimension: { goals: [2, 3, 4], text: (n) => `Reach Dimension ${ROMAN[n - 1]}` },
  overdrives: { goals: [1, 2, 3], text: (n) => `Ignite Overdrive ${n}×` },
  powerups: { goals: [2, 3, 5], text: (n) => `Grab ${n} power-ups` },
  runs: { goals: [3, 5, 8], text: (n) => `Launch ${n} runs` },
  daily: { goals: [1, 2, 3], text: (n) => `Attempt the Daily Rift ${n}×` },
};
const MISSION_REWARD = [40, 70, 110];
const MISSION_BONUS = 120;

function makeMissions(day, level) {
  const rng = seededRng('missions-' + day);
  const types = Object.keys(MISSIONS);
  for (let i = types.length - 1; i > 0; i--) { const j = rng.between(0, i); [types[i], types[j]] = [types[j], types[i]]; }
  const tier = level < 4 ? 0 : level < 9 ? 1 : 2;
  return types.slice(0, 3).map((type) => ({ type, goal: MISSIONS[type].goals[tier], progress: 0, reward: MISSION_REWARD[tier], done: false }));
}
console.assert(JSON.stringify(makeMissions('2026-12-18', 1)) === JSON.stringify(makeMissions('2026-12-18', 1)), 'missions are fixed per day');
console.assert(new Set(makeMissions('2026-12-18', 1).map((m) => m.type)).size === 3, 'missions are distinct');

// Sorted by price: the first unowned one is always the next goal.
const SKINS = [
  { id: 'ember', name: 'Ember', price: 0, level: 1, body: ['#fffbe8', '#ffd76a', '#f48a2c', '#7a2412'], eye: '#6ff6ff', trail: [0xffd36b, 0xff7a3d, 0xff4f8b] },
  { id: 'glacier', name: 'Glacier', price: 60, level: 1, body: ['#ffffff', '#c9f6ff', '#46b8ef', '#0f2f6e'], eye: '#ff8ae0', trail: [0xbff6ff, 0x5ad0ff, 0x7a8cff] },
  { id: 'verdant', name: 'Verdant', price: 150, level: 2, body: ['#f6ffe6', '#b6f56a', '#3fae3a', '#0d3d1c'], eye: '#ffe066', trail: [0xd8ff8a, 0x6fe36a, 0x2fc9a0] },
  { id: 'nebula', name: 'Nebula', price: 300, level: 3, body: ['#fff0ff', '#ff9be8', '#a14ddb', '#2a0d55'], eye: '#7affef', trail: [0xff9be8, 0xb06bff, 0x6a7bff] },
  { id: 'obsidian', name: 'Obsidian', price: 500, level: 5, body: ['#9a9ab0', '#3a3a4c', '#16161f', '#050508'], eye: '#ffcc33', trail: [0xffcc33, 0xff8a1a, 0xffffff], rim: 'rgba(255,200,60,.9)' },
  { id: 'solar', name: 'Solar Crown', price: 800, level: 7, body: ['#ffffff', '#fff1a6', '#ffc21a', '#a35a00'], eye: '#ff3d6e', trail: [0xffffff, 0xfff1a6, 0xffc21a] },
  { id: 'prism', name: 'Prism', price: 1500, level: 10, body: ['#ffffff', '#f4f4ff', '#c9c9e0', '#5a5a78'], eye: '#ffffff', trail: [0xff6b6b, 0x6bff9e, 0x6bb5ff], prism: true },
];
const UPGRADES = [
  { id: 'magnet', name: 'Magnetism', costs: [80, 200, 450], desc: (l) => `Shard pickup radius ${26 + 14 * l} → ${26 + 14 * (l + 1)}` },
  { id: 'capacitor', name: 'Capacitor', costs: [100, 250, 500], desc: (l) => `Overdrive per graze ${[20, 25, 31, 38][l]}% → ${[20, 25, 31, 38][l + 1]}%` },
  { id: 'flux', name: 'Flux Core', costs: [90, 220, 480], desc: (l) => `Power-up duration ×${(1 + 0.3 * l).toFixed(1)} → ×${(1 + 0.3 * (l + 1)).toFixed(1)}` },
  { id: 'aegis', name: 'Aegis', costs: [350], desc: () => 'Start every run with a shield' },
];

const Save = {
  data: null,
  pendingStreak: 0,

  defaults() {
    return {
      v: 1, shards: 0, xp: 0, level: 1, best: 0, skin: 'ember', skins: ['ember'],
      upgrades: { magnet: 0, capacitor: 0, flux: 0, aegis: 0 }, discovered: [0], muted: false,
      streak: { last: null, count: 0 }, missions: { day: null, list: [], bonusPaid: false },
      daily: { day: null, best: 0, ghost: null, attempts: 0 }, stats: { runs: 0, gates: 0, shards: 0 },
    };
  },

  load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch {}
    const d = this.defaults();
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(d)) {
        if (!(k in raw)) continue;
        const isObj = d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]);
        d[k] = isObj ? { ...d[k], ...raw[k] } : raw[k];
      }
    } else {
      try { d.best = +localStorage.getItem(LEGACY_BEST_KEY) || 0; } catch {}
    }
    this.data = d;
    this.rollDay(dayKey());
    this.persist();
  },

  persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch {} },

  rollDay(day) {
    const d = this.data, s = nextStreak(d.streak, day);
    if (s.reward) { d.streak = { last: s.last, count: s.count }; d.shards += s.reward; this.pendingStreak = s.reward; }
    if (d.missions.day !== day) d.missions = { day, list: makeMissions(day, d.level), bonusPaid: false };
    if (d.daily.day !== day) d.daily = { day, best: 0, ghost: null, attempts: 0 };
  },

  // Returns missions completed by this event; rewards are credited on the spot.
  track(type, amount = 1, isMax = false) {
    const out = [], ms = this.data.missions;
    for (const m of ms.list) {
      if (m.type !== type || m.done) continue;
      m.progress = isMax ? Math.max(m.progress, amount) : m.progress + amount;
      if (m.progress >= m.goal) {
        m.progress = m.goal; m.done = true; this.data.shards += m.reward;
        out.push({ text: MISSIONS[m.type].text(m.goal), reward: m.reward });
      }
    }
    if (out.length && !ms.bonusPaid && ms.list.every((m) => m.done)) {
      ms.bonusPaid = true; this.data.shards += MISSION_BONUS;
      out.push({ text: 'All daily missions!', reward: MISSION_BONUS });
    }
    if (out.length) this.persist();
    return out;
  },

  addXp(amount) {
    const d = this.data, ups = [];
    d.xp += amount;
    while (d.xp >= xpNeed(d.level)) {
      d.xp -= xpNeed(d.level); d.level++;
      const reward = 25 + 15 * d.level;
      d.shards += reward; ups.push({ level: d.level, reward });
    }
    return ups;
  },
};
