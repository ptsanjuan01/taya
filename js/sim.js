/* Random numbers and draw resolution */
(function (g) {
  'use strict';
  const LR = (g.LR = g.LR || {});

  const cryptoObj = g.crypto || (typeof require === 'function' ? require('node:crypto').webcrypto : null);

  LR.rng = {
    float() {
      const a = new Uint32Array(2);
      cryptoObj.getRandomValues(a);
      return ((a[0] >>> 5) * 67108864 + (a[1] >>> 6)) / 9007199254740992;
    },
    int(n) {
      const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n;
      do cryptoObj.getRandomValues(a); while (a[0] >= lim);
      return a[0] % n;
    },
  };

  /** Deterministic generator for tests */
  LR.seededRng = function (seed) {
    let a = seed >>> 0;
    const f = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return { float: f, int: (n) => Math.floor(f() * n) };
  };

  LR.poisson = function (lambda, rng) {
    if (lambda <= 0) return 0;
    if (lambda < 30) {
      const L = Math.exp(-lambda);
      let k = 0, p = 1;
      do { k++; p *= rng.float(); } while (p > L);
      return k - 1;
    }
    const u1 = Math.max(rng.float(), 1e-12), u2 = rng.float();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * z));
  };

  LR.drawNumbers = function (game, rng) {
    if (game.kind === 'pick') {
      const pool = Array.from({ length: game.pool }, (_, i) => i + 1), out = [];
      for (let i = 0; i < game.count; i++) {
        const j = i + rng.int(pool.length - i);
        [pool[i], pool[j]] = [pool[j], pool[i]];
        out.push(pool[i]);
      }
      return out;
    }
    return Array.from({ length: game.count }, () => game.lo + rng.int(game.hi - game.lo + 1));
  };

  const r2 = (x) => Math.round(x * 100) / 100;

  /** Each line is n identical prizes of `each`. Tax applies per prize,
      so a system ticket with several ₱8,000 wins is not taxed as one ₱24,000 prize. */
  function settle(out, id, matches, lines) {
    const gross = r2(lines.reduce((a, l) => a + l.n * l.each, 0));
    const tax = r2(lines.reduce((a, l) => a + l.n * LR.tax(l.each), 0));
    out[id] = { m: matches, lines, gross, tax, net: r2(gross - tax) };
  }

  function resolvePick(game, jackpot, tickets, rng) {
    const result = LR.drawNumbers(game, rng);
    const pr = LR.pickProbs(game);
    const tiers = [6, 5, 4, 3];
    const others = {}, mine = { 6: 0, 5: 0, 4: 0, 3: 0 };
    for (const j of tiers) others[j] = LR.poisson(game.field * pr[j], rng);
    const set = new Set(result);
    const per = tickets.map((t) => {
      const m = t.nums.filter((n) => set.has(n)).length;
      const c = LR.systemCounts(t.nums.length, m);
      for (const j of tiers) mine[j] += c[j];
      return { t, m, c };
    });
    const winners = {};
    for (const j of tiers) winners[j] = others[j] + mine[j];
    const each = {
      6: winners[6] ? jackpot / winners[6] : 0,
      5: winners[5] ? game.prize5 / winners[5] : 0,
      4: winners[4] ? game.prize4 / winners[4] : 0,
      3: game.prize3,
    };
    const label = { 6: '6 of 6 · Jackpot', 5: '5 of 6', 4: '4 of 6', 3: '3 of 6' };
    const outcomes = {};
    for (const { t, m, c } of per) {
      const lines = [];
      for (const j of tiers) if (c[j]) lines.push({ label: label[j], n: c[j], each: r2(each[j]) });
      settle(outcomes, t.id, m, lines);
    }
    const jackpotWon = winners[6] > 0;
    return {
      result,
      jackpot,
      jackpotWon,
      nextJackpot: jackpotWon ? game.minJackpot : Math.round(jackpot + game.field * game.price * game.growth),
      tiers: tiers.map((j) => ({ label: label[j], winners: winners[j], each: r2(each[j]), fixed: j === 3 })),
      outcomes,
    };
  }

  function resolveDigit(game, jackpot, tickets, rng) {
    const result = LR.drawNumbers(game, rng);
    const outcomes = {};
    const exactTickets = tickets.filter((t) => t.nums.every((d, i) => d === result[i]));
    let tiers, jackpotWon = false, nextJackpot = jackpot;

    if (game.fixed) {
      const others = LR.poisson(game.field / Math.pow(game.hi - game.lo + 1, game.count), rng);
      for (const t of tickets) {
        const ex = exactTickets.includes(t);
        settle(outcomes, t.id, ex ? game.count : 0, ex ? [{ label: 'Exact order', n: 1, each: game.fixed * t.mult }] : []);
      }
      tiers = [{ label: 'Exact order', winners: others + exactTickets.length, each: game.fixed, fixed: true }];
    } else if (game.sampled) {
      const others = LR.poisson(game.field * 1e-4, rng);
      const each = LR.FOURD_SAMPLES[rng.int(LR.FOURD_SAMPLES.length)];
      for (const t of tickets) {
        const ex = exactTickets.includes(t);
        settle(outcomes, t.id, ex ? 4 : 0, ex ? [{ label: 'Exact order', n: 1, each: r2(each * t.mult) }] : []);
      }
      tiers = [{ label: 'Exact order', winners: others + exactTickets.length, each, fixed: false }];
    } else { // 6D
      const pt = LR.endMatchProbs(game.count);
      const others6 = LR.poisson(game.field * pt[6], rng);
      const w6 = others6 + exactTickets.reduce((a, t) => a + t.mult, 0);
      const each6 = w6 ? jackpot / w6 : 0;
      const mineTier = { 5: 0, 4: 0, 3: 0 };
      for (const t of tickets) {
        let h = 0, tl = 0;
        while (h < 6 && t.nums[h] === result[h]) h++;
        while (tl < 6 && t.nums[5 - tl] === result[5 - tl]) tl++;
        const best = Math.max(h, tl);
        const lines = [];
        if (best === 6) lines.push({ label: 'All 6 digits · Jackpot', n: t.mult, each: r2(each6) });
        else if (game.tiers[best]) { lines.push({ label: 'First or last ' + best + ' digits', n: 1, each: game.tiers[best] * t.mult }); mineTier[best]++; }
        settle(outcomes, t.id, best, lines);
      }
      jackpotWon = w6 > 0;
      nextJackpot = jackpotWon ? game.minJackpot : jackpot + game.rollover;
      tiers = [{ label: 'All 6 digits · Jackpot', winners: w6, each: r2(each6), fixed: false }];
      for (const t of [5, 4, 3]) tiers.push({ label: 'First or last ' + t + ' digits', winners: LR.poisson(game.field * pt[t], rng) + mineTier[t], each: game.tiers[t], fixed: true });
    }
    return { result, jackpot, jackpotWon, nextJackpot, tiers, outcomes };
  }

  /** Resolve one draw for all `tickets` (same game, same draw) */
  LR.resolve = function (game, jackpot, tickets, rng) {
    return game.kind === 'pick' ? resolvePick(game, jackpot, tickets, rng) : resolveDigit(game, jackpot, tickets, rng);
  };

  if (typeof module === 'object' && module.exports) module.exports = LR;
})(typeof window !== 'undefined' ? window : globalThis);
