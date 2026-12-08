const assert = require('node:assert/strict');
const LR = require('../js/data.js');
require('../js/math.js');
require('../js/sim.js');
require('../js/store.js');
require('../js/ticket.js');
const { GAMES, GAME, choose } = LR;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
let count = 0;
const ok = (m) => { count++; console.log('ok  ' + m); };

// 1. Jackpot denominators and partial-match partitions for the five 6-number games
for (const [n, total] of [[58, 40475358], [55, 28989675], [49, 13983816], [45, 8145060], [42, 5245786]]) {
  assert.equal(choose(n, 6), total);
  let sum = 0;
  for (let m = 0; m <= 6; m++) sum += choose(6, m) * choose(n - 6, 6 - m);
  assert.equal(sum, total);
}
ok('jackpot denominators and partitions');

// 2. Probabilities sum to 1
for (const g of GAMES.filter((x) => x.kind === 'pick')) near(Object.values(LR.pickProbs(g)).reduce((a, b) => a + b, 0), 1, 1e-12, g.name);
near(LR.endMatchProbs(6).reduce((a, b) => a + b, 0), 1, 1e-12, '6D probs');
near(LR.endMatchProbs(6)[6], 1e-6, 1e-15, '6D exact');
assert.equal(LR.jackpotOdds(GAME['2d']), 961);
ok('probability tables sum to 1');

// 3. System play partitions and the published ₱175 example
for (let k = 6; k <= 12; k++) for (let m = 0; m <= 6; m++) assert.equal(Object.values(LR.systemCounts(k, m)).reduce((a, b) => a + b, 0), choose(k, 6));
assert.equal(choose(7, 6) * 25, 175);
ok('system-play partitions and ₱175 example');

// 4. Tax: 20% on a single prize above ₱10,000
assert.equal(LR.tax(10000), 0);
assert.equal(LR.tax(10000.01), 2000);
assert.equal(LR.tax(100000), 20000);
ok('tax rule');

// 5. Tax applies per prize, not to a ticket's combined winnings
{
  const g = GAME.lotto, rng = LR.seededRng(1);
  let checked = 0;
  for (let i = 0; i < 4000 && checked < 3; i++) {
    const t = { id: 'a', nums: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], mult: 1 };
    const r = LR.resolve(g, g.minJackpot, [t], rng), o = r.outcomes.a;
    const perPrize = o.lines.reduce((a, l) => a + l.n * LR.tax(l.each), 0);
    near(o.tax, perPrize, 0.011, 'per-prize tax');
    if (o.lines.length > 1) checked++;
  }
  assert.ok(checked > 0, 'saw multi-line system wins');
}
ok('per-prize taxation on system tickets');

// 6. Digit bet multiplier: one prize of base × multiplier, taxed as one prize
{
  const g = GAME['3d'];
  const rng = { float: Math.random, int: () => 5 }; // forces draw 5-5-5 and zero other winners path
  const t = { id: 'a', nums: [5, 5, 5], mult: 10 };
  const o = LR.resolve(g, 0, [t], rng).outcomes.a;
  assert.equal(o.gross, 45000);
  assert.equal(o.tax, 9000);
  assert.equal(o.net, 36000);
}
ok('digit-game multiplier prize and tax');

// 7. expectedShare closed form when no tax applies
for (const l of [0.02, 0.5, 3, 40]) near(LR.expectedShare(5000, l).gross, (5000 * (1 - Math.exp(-l))) / l, 1e-6, 'share l=' + l);
ok('expected shared prize');

// 8. Draw schedule (local time) from Sat 5 Dec 2026 00:37
{
  const from = new Date(2026, 11, 5, 0, 37).getTime();
  const d = (id) => new Date(LR.nextDraw(GAME[id], from));
  assert.deepEqual([d('ultra').getDay(), d('ultra').getHours()], [0, 21]);
  assert.deepEqual([d('mega').getDay(), d('mega').getHours()], [1, 21]);
  assert.deepEqual([d('grand').getDay(), d('grand').getHours()], [6, 21]);
  assert.deepEqual([d('3d').getDay(), d('3d').getHours()], [6, 14]);
  const after = new Date(2026, 11, 5, 21, 0).getTime(); // exactly at a draw: next one strictly after
  assert.ok(LR.nextDraw(GAME.grand, after) > after);
}
ok('draw schedule');

// 9. Returns: below 100%, long-run above minimum-jackpot view, 3D exact
for (const g of GAMES) {
  const a = LR.ev(g, g.minJackpot || 0).rtp, b = LR.evLong(g).rtp;
  assert.ok(a > 0.1 && a < 0.9 && b >= a - 1e-12 && b < 0.9, g.name + ' rtp ' + a + ' / ' + b);
}
near(LR.ev(GAME['3d'], 0).rtp, 0.45, 1e-9, '3D return');
console.log('    long-run return per ₱100:', GAMES.map((g) => g.short + ' ₱' + (LR.evLong(g).rtp * 100).toFixed(0)).join(' | '));
ok('expected returns');

// 10. Long-run jackpot: perPlay accounting identity
{
  // Closed form must agree with simulating the rollover rule for many draws.
  const g = GAME.lotto, j = LR.evLong(g).rows[0], rng = LR.seededRng(21);
  let jp = g.minJackpot, paid = 0; const draws = 400000;
  for (let i = 0; i < draws; i++) {
    if (LR.poisson(g.field / choose(42, 6), rng) > 0) { paid += jp; jp = g.minJackpot; } else jp += g.field * g.price * g.growth;
  }
  near(j.p * j.gross, paid / (draws * g.field), j.p * j.gross * 0.03, 'long-run jackpot per play vs rollover simulation');
}
ok('long-run jackpot accounting');

// 11. Monte Carlo: simulated 3D return matches 45%
{
  const g = GAME['3d'], rng = LR.seededRng(7);
  let paid = 0; const n = 300000;
  for (let i = 0; i < n; i++) paid += LR.resolve(g, 0, [{ id: 'a', nums: [rng.int(10), rng.int(10), rng.int(10)], mult: 1 }], rng).outcomes.a.net;
  near(paid / (n * 10), 0.45, 0.04, 'MC 3D return');
}
// 12. Monte Carlo: 3-number hit rate in Mega Lotto matches hypergeometric
{
  const g = GAME.mega, rng = LR.seededRng(11);
  let hits = 0; const n = 60000;
  for (let i = 0; i < n; i++) if (LR.resolve(g, g.minJackpot, [{ id: 'a', nums: [1, 2, 3, 4, 5, 6], mult: 1 }], rng).outcomes.a.m === 3) hits++;
  near(hits / n, LR.pickProbs(g)[3], 0.004, 'MC 3-match rate');
}
// 13. Draw uniformity: each number appears ≈ 6/pool of the time (chi-square sanity)
{
  const g = GAME.lotto, rng = LR.rng, n = 20000, c = new Array(43).fill(0);
  for (let i = 0; i < n; i++) { const r = LR.drawNumbers(g, rng); assert.equal(new Set(r).size, 6); r.forEach((v) => c[v]++); }
  const e = (n * 6) / 42; let chi = 0;
  for (let k = 1; k <= 42; k++) chi += (c[k] - e) ** 2 / e;
  assert.ok(chi < 90, 'chi-square ' + chi.toFixed(1)); // df=41, p≈1e-5 cutoff
}
// 14. Rollover integrity
{
  const g = GAME.super, rng = LR.seededRng(3);
  let jp = g.minJackpot;
  for (let i = 0; i < 2000; i++) {
    const r = LR.resolve(g, jp, [{ id: 'a', nums: [1, 2, 3, 4, 5, 6, 7], mult: 1 }], rng);
    for (const tier of r.tiers) assert.ok(tier.each >= 0 && Number.isFinite(tier.each));
    if (!r.jackpotWon) assert.ok(r.nextJackpot > jp); else assert.equal(r.nextJackpot, g.minJackpot);
    jp = r.nextJackpot;
  }
}
ok('simulation integrity (Monte Carlo, uniformity, rollover)');

// 15. Lifetime Monte Carlo: mean converges to the long-run expectation
{
  const g = GAME['3d'], res = LR.lifetimeMC(g, 5000, 2000, LR.seededRng(9));
  const mean = res.nets.reduce((a, b) => a + b, 0) / res.nets.length;
  near(mean, res.expected, Math.abs(res.expected) * 0.05, 'lifetime MC mean');
  assert.equal(res.nets.length, 2000);
}
ok('lifetime simulation');

// 16. Storage: V2 migration, validation and rejection
{
  const v2 = {
    v: 2, initial: 5000, balance: 4925, spent: 100, paid: 25, ceiling: 5000, pauseUntil: 0, clock: Date.now(), welcomed: true, lang: 'fil',
    tickets: [
      { id: 'abc123', game: 0, nums: [1, 2, 3, 4, 5, 6], cost: 25, mult: 1, status: 'lost', date: 1, drawAt: 2, result: [7, 8, 9, 10, 11, 12], prize: 0, drawId: 'd1' },
      { id: 'def456', game: 7, nums: [1, 2, 3], cost: 50, mult: 5, status: 'claimed', date: 3, drawAt: 4, prize: 25, drawId: 'd2' },
      { id: 'ghi789', game: 3, nums: [1, 2, 3, 4, 5, 6, 7], cost: 175, mult: 1, status: 'pending', date: 5, drawAt: 6 },
    ],
    draws: [{ id: 'd1', game: 0, result: [7, 8, 9, 10, 11, 12], at: 2, tiers: [] }, { id: 'd2', game: 7, result: [1, 2, 3], at: 4, tiers: [] }],
    events: [5000, 4975], jackpots: { ultra: 80e6 },
  };
  const st = LR.normalize(v2);
  assert.ok(st, 'v2 accepted');
  assert.deepEqual(st.tickets.map((t) => t.game), ['ultra', '3d', 'mega']);
  assert.equal(st.tickets[2].combos, 7);
  assert.equal(st.prefs.lang, 'fil');
  assert.equal(st.jackpots.ultra, 80e6);
  assert.equal(st.jackpots.grand, GAME.grand.minJackpot);
  assert.deepEqual(st.ledger.map((e) => e.k), ['buy', 'buy', 'prize', 'buy']);
  assert.equal(st.draws[0].no, 1);
  assert.equal(st.ceiling, 5000);      // an old session's limit is kept
  assert.equal(st.topups, 0);
  assert.equal(LR.freshState().balance, 200);
  assert.equal(LR.freshState().ceiling, null);
  assert.equal(LR.normalize(LR.freshState()).ceiling, null);
  assert.ok(LR.normalize(JSON.parse(JSON.stringify(st))), 'v3 round-trip');
  assert.equal(LR.normalize({ ...v2, balance: -1 }), null);
  assert.equal(LR.normalize({ ...v2, tickets: [{ ...v2.tickets[0], nums: [1, 1, 2, 3, 4, 5] }] }), null);
  assert.equal(LR.normalize({ ...v2, tickets: [{ ...v2.tickets[0], game: 99 }] }), null);
  assert.equal(LR.normalize(null), null);
  const xss = LR.normalize({ ...v2, tickets: [{ ...v2.tickets[0], id: '<img src=x onerror=1>' }] });
  assert.match(xss.tickets[0].id, /^[a-zA-Z0-9-]+$/);
}
ok('session migration and validation');

// 17. Claim data inside ticket PNGs: write, read back, reject tampering
{
  const fs = require('node:fs'), path = require('node:path');
  // smallest valid PNG: 1×1 transparent pixel
  const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64'));
  const t = { id: 'a1b2c3d4e5f6', date: new Date(2026, 11, 5).getTime() };
  const ref = LR.ticketRef(t);
  const payload = JSON.stringify({ id: t.id, ref, check: LR.claimCheck(t.id, ref) });
  const withData = LR.pngAddText(png, LR.CLAIM_KEY, payload);
  assert.deepEqual(LR.readTicketClaim(withData), { id: t.id, ref });
  assert.equal(LR.readTicketClaim(png), null, 'plain PNG has no claim');
  const forged = LR.pngAddText(png, LR.CLAIM_KEY, JSON.stringify({ id: 'ffffffffffff', ref, check: LR.claimCheck(t.id, ref) }));
  assert.equal(LR.readTicketClaim(forged), null, 'mismatched check rejected');
  assert.equal(LR.readTicketClaim(new Uint8Array([1, 2, 3])), null, 'not a PNG');
  // the inserted chunk keeps the file a valid PNG (chunk CRCs check out)
  const zlib = require('node:zlib'); let p = 8, chunks = [];
  const dv = new DataView(withData.buffer);
  while (p < withData.length) { const len = dv.getUint32(p); const type = Buffer.from(withData.subarray(p + 4, p + 8)).toString(); chunks.push(type);
    const crc = zlib.crc32 ? zlib.crc32(withData.subarray(p + 4, p + 8 + len)) : null; if (crc !== null) assert.equal(crc >>> 0, dv.getUint32(p + 8 + len)); p += 12 + len; }
  assert.deepEqual(chunks, ['IHDR', 'tEXt', 'IDAT', 'IEND']);
}
ok('ticket claim data in PNG');

console.log(`\nAll ${count} test groups passed`);
