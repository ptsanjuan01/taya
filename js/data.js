/* Game data, prize rules, and draw schedule:
     id          short internal name; don't change it once people have saved tickets
     name        full name shown everywhere
     word/short  words used on the badge and in compact places
     price       cost of one play in pesos
     pool        six-number games: highest number (6/58 → 58)
     minJackpot  jackpot after it is won and resets
     prize5/4/3  five-number pool, four-number pool (shared), three-number fixed prize
     days        draw days, 0 = Sunday … 6 = Saturday
     hours       draw hours in 24-hour time (21 = 9 PM)
     field       estimated plays per draw by everyone else (affects prize sharing)
     growth      share of sales added to an unwon jackpot each draw
     color       the game's colour across the site; shape = its badge shape (see marks.js)
   Digit games: count = number of digits, lo/hi = range per position,
     fixed = fixed top prize, mults = bet multipliers offered, tiers = 6D lower prizes,
     rollover = 6D jackpot growth per draw, sampled = 4D uses LR.FOURD_SAMPLES.
   ─────────────────────────────────────────────────────────────────────────
   Prices, minimum jackpots, consolation prizes and schedules follow PCSO's
   published rules from 1 Feb 2026 (₱25 per six-number play).
   `field` = estimated plays per draw, back-calculated from published
   3-number winner counts (Feb 2026 results). `growth` = share of those sales
   added to a rolled-over jackpot, back-calculated from published jackpot
   increases between consecutive draws. Both are modelled assumptions. */
(function (g) {
  'use strict';
  const LR = (g.LR = g.LR || {});

  LR.APP = { name: 'TAYA.' };
  /* Prize tax; a single prize above TAX_FREE_LIMIT is taxed at TAX_RATE */
  LR.TAX_FREE_LIMIT = 10000;
  LR.TAX_RATE = 0.2;
  /** 20% final tax on a single prize above ₱10,000 (TRAIN law) */
  LR.tax = (x) => (x > LR.TAX_FREE_LIMIT ? Math.round(x * LR.TAX_RATE * 100) / 100 : 0);

  // Published 4D first-prize amounts (2025–26 results); used as a sampling set
  LR.FOURD_SAMPLES = [
    10000, 10000, 10000, 11918, 18399, 19408, 21714, 21974, 23244, 24260, 25247, 26172, 29421,
    29662, 31143, 31439, 33649, 44299, 50720, 59822, 61630, 64638, 64658, 65050, 68546, 69826,
    70061, 77387, 87207, 88131, 89382, 114452, 122374,
  ];

  const ALL = [0, 1, 2, 3, 4, 5, 6];
  const pick = (o) => Object.assign({ kind: 'pick', count: 6, price: 25, hours: [21], growth: 0.23 }, o);
  const digit = (o) => Object.assign({ kind: 'digit', lo: 0, hi: 9, mults: [1, 2, 5, 10] }, o);

  // `mark` describes TAYA's own badge for each game (original artwork, not PCSO logos)
  /* EDIT: the game list. Order here = order of the game row on the Play page */
  LR.GAMES = [
    pick({ id: 'ultra', name: 'Ultra Lotto 6/58', word: 'Ultra', short: '6/58', pool: 58, minJackpot: 75e6, prize5: 1.5e6, prize4: 1.4e6, prize3: 100, days: [2, 5, 0], field: 850000, color: '#C3122F', shape: 'burst' }),
    pick({ id: 'grand', name: 'Grand Lotto 6/55', word: 'Grand', short: '6/55', pool: 55, minJackpot: 45e6, prize5: 1.4e6, prize4: 1.3e6, prize3: 60, days: [1, 3, 6], field: 840000, color: '#0B6A8F', shape: 'shield' }),
    pick({ id: 'super', name: 'Super Lotto 6/49', word: 'Super', short: '6/49', pool: 49, minJackpot: 25e6, prize5: 1.3e6, prize4: 1.2e6, prize3: 50, days: [2, 4, 0], field: 780000, color: '#6A3BA6', shape: 'hex' }),
    pick({ id: 'mega', name: 'Mega Lotto 6/45', word: 'Mega', short: '6/45', pool: 45, minJackpot: 15e6, prize5: 1.2e6, prize4: 1.1e6, prize3: 30, days: [1, 3, 5], field: 860000, color: '#14804A', shape: 'ring' }),
    pick({ id: 'lotto', name: 'Lotto 6/42', word: 'Lotto', short: '6/42', pool: 42, minJackpot: 10e6, prize5: 1.1e6, prize4: 1.0e6, prize3: 20, days: [2, 4, 6], field: 600000, color: '#C7600A', shape: 'square' }),
    digit({ id: '6d', name: '6D Lotto', word: '6D', short: '6D', count: 6, price: 10, minJackpot: 150000, rollover: 50000, tiers: { 5: 40000, 4: 4000, 3: 400 }, days: [2, 4, 6], hours: [21], field: 120000, color: '#2350A8', shape: 'ticket' }),
    digit({ id: '4d', name: '4D Lotto', word: '4D', short: '4D', count: 4, price: 10, sampled: true, days: [1, 3, 5], hours: [21], field: 150000, color: '#0E7C86', shape: 'diamond' }),
    digit({ id: '3d', name: 'Swertres 3D', word: 'Swertres', short: '3D', count: 3, price: 10, fixed: 4500, days: ALL, hours: [14, 17, 21], field: 380000, color: '#A4521C', shape: 'trio' }),
    digit({ id: '2d', name: 'EZ2 2D', word: 'EZ2', short: '2D', count: 2, price: 12, lo: 1, hi: 31, fixed: 4000, days: ALL, hours: [14, 17, 21], field: 300000, color: '#B5175F', shape: 'pill' }),
  ];
  LR.GAME = Object.fromEntries(LR.GAMES.map((x) => [x.id, x]));
  /** Game order used by V2.0 saves, where tickets stored a game index */
  LR.V2_ORDER = ['ultra', 'grand', 'super', 'mega', 'lotto', '6d', '4d', '3d', '2d'];

  LR.DAYNAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  /** Next scheduled draw strictly after `from` (ms), in local time */
  LR.nextDraw = function (game, from) {
    const d = new Date(from);
    for (let add = 0; add < 9; add++) {
      for (const h of game.hours) {
        const c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + add, h, 0, 0, 0);
        if (c.getTime() > from && game.days.includes(c.getDay())) return c.getTime();
      }
    }
    return from + 864e5;
  };

  LR.hourText = (h) => ((h + 11) % 12) + 1 + (h >= 12 ? ' PM' : ' AM');
  LR.scheduleText = function (game) {
    const days = game.days.length === 7 ? 'Daily' : [...game.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => LR.DAYNAMES[d]).join(', ');
    return days + ' at ' + game.hours.map(LR.hourText).join(', ');
  };

  if (typeof module === 'object' && module.exports) module.exports = LR;
})(typeof window !== 'undefined' ? window : globalThis);
