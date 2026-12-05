/* Probability and expected-value mathematics, pure functions */
(function (g) {
  'use strict';
  const LR = (g.LR = g.LR || {});

  /** Exact binomial coefficient for the sizes used here (stays below 2^53) */
  LR.choose = function (n, k) {
    if (k < 0 || k > n) return 0;
    k = Math.min(k, n - k);
    let v = 1;
    for (let i = 1; i <= k; i++) v = (v * (n - k + i)) / i;
    return Math.round(v);
  };

  /** P(exactly j of your 6 numbers are among the 6 drawn) for a pick game */
  LR.pickProbs = function (game) {
    const total = LR.choose(game.pool, 6);
    const o = {};
    for (let j = 0; j <= 6; j++) o[j] = (LR.choose(6, j) * LR.choose(game.pool - 6, 6 - j)) / total;
    return o;
  };

  /** System play: with k numbers of which m are drawn, how many 6-number
      combinations score exactly j matches? */
  LR.systemCounts = function (k, m) {
    const o = {};
    for (let j = 0; j <= 6; j++) o[j] = LR.choose(m, j) * LR.choose(k - m, 6 - j);
    return o;
  };

  /** Digit games where the prize depends on how many leading OR trailing digits
      match (6D). Returns p[t] = P(max(head, tail) === t). */
  LR.endMatchProbs = function (n, symbols = 10) {
    const p = Array(n + 1).fill(0);
    for (let mask = 0; mask < 1 << n; mask++) {
      let h = 0, t = 0, miss = 0;
      while (h < n && (mask >> h) & 1) h++;
      while (t < n && (mask >> (n - 1 - t)) & 1) t++;
      for (let i = 0; i < n; i++) if (!((mask >> i) & 1)) miss++;
      p[Math.max(h, t)] += Math.pow(symbols - 1, miss) / Math.pow(symbols, n);
    }
    return p;
  };

  /** Number of equally likely outcomes for the exact-match prize */
  LR.jackpotOdds = function (game) {
    return game.kind === 'pick' ? LR.choose(game.pool, 6) : Math.pow(game.hi - game.lo + 1, game.count);
  };

  function lgamma1(n) { // ln(n!)
    if (n < 2) return 0;
    if (n < 30) { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; }
    return n * Math.log(n) - n + 0.5 * Math.log(2 * Math.PI * n) + 1 / (12 * n) - 1 / (360 * n ** 3);
  }

  /** Expected prize when you win a tier whose pool of `pool` pesos is split
      equally among you and N other winners, N ~ Poisson(lambda) */
  LR.expectedShare = function (pool, lambda) {
    if (lambda <= 0) return { gross: pool, net: pool - LR.tax(pool) };
    const sd = Math.sqrt(lambda);
    const lo = Math.max(0, Math.floor(lambda - 12 * sd - 12));
    const hi = Math.ceil(lambda + 12 * sd + 12);
    let gross = 0, net = 0, w = 0;
    for (let k = lo; k <= hi; k++) {
      const pm = Math.exp(-lambda + k * Math.log(lambda) - lgamma1(k));
      const share = pool / (k + 1);
      gross += pm * share;
      net += pm * (share - LR.tax(share));
      w += pm;
    }
    return { gross: gross / w, net: net / w };
  };

  /** Expected return of one standard play of a six-number game */
  LR.evPick = function (game, jackpot) {
    const pr = LR.pickProbs(game);
    const rows = [];
    for (const j of [6, 5, 4, 3]) {
      let gross, net, lambda = 0;
      if (j === 3) { gross = game.prize3; net = gross - LR.tax(gross); }
      else {
        const pool = j === 6 ? jackpot : j === 5 ? game.prize5 : game.prize4;
        lambda = game.field * pr[j];
        ({ gross, net } = LR.expectedShare(pool, lambda));
      }
      rows.push({ j, label: j === 6 ? '6 of 6 · Jackpot' : j + ' of 6', p: pr[j], lambda, gross, net, shared: j !== 3 });
    }
    const evGross = rows.reduce((a, r) => a + r.p * r.gross, 0);
    const evNet = rows.reduce((a, r) => a + r.p * r.net, 0);
    return { rows, evGross, evNet, rtp: evNet / game.price, price: game.price };
  };

  /** Expected return of one base-price play of a digit game */
  LR.evDigit = function (game, jackpot) {
    const rows = [];
    const range = game.hi - game.lo + 1;
    if (game.fixed) {
      const p = 1 / Math.pow(range, game.count);
      rows.push({ label: 'Exact order', p, gross: game.fixed, net: game.fixed - LR.tax(game.fixed), shared: false });
    } else if (game.sampled) {
      const s = LR.FOURD_SAMPLES;
      const gross = s.reduce((a, b) => a + b, 0) / s.length;
      const net = s.reduce((a, b) => a + b - LR.tax(b), 0) / s.length;
      rows.push({ label: 'Exact order (shared pool)', p: 1e-4, gross, net, shared: true });
    } else {
      const pt = LR.endMatchProbs(game.count);
      const es = LR.expectedShare(jackpot, game.field * pt[6]);
      rows.push({ label: '6 of 6 · Jackpot', p: pt[6], lambda: game.field * pt[6], gross: es.gross, net: es.net, shared: true });
      for (const t of [5, 4, 3]) {
        const v = game.tiers[t];
        rows.push({ label: 'First or last ' + t + ' digits', p: pt[t], gross: v, net: v - LR.tax(v), shared: false });
      }
    }
    const evGross = rows.reduce((a, r) => a + r.p * r.gross, 0);
    const evNet = rows.reduce((a, r) => a + r.p * r.net, 0);
    return { rows, evGross, evNet, rtp: evNet / game.price, price: game.price };
  };

  LR.ev = (game, jackpot) => (game.kind === 'pick' ? LR.evPick(game, jackpot) : LR.evDigit(game, jackpot));

  /** Long-run expected return.
      A jackpot starts at its minimum (M) and grows by G after every draw that
      nobody wins. If q = chance that a draw produces at least one jackpot
      winner (1 − e^−λ, λ = plays per draw ÷ combinations), then over many
      draws the jackpot pays out q·M + (1 − q)·G per draw on average.
      Dividing by plays per draw gives the jackpot's value per play. Sharing
      splits a jackpot but does not change the total paid. The jackpot row's
      `gross` becomes the average jackpot when won. Other tiers are unchanged. */
  LR.evLong = function (game) {
    const ev = LR.ev(game, game.minJackpot || 0);
    if (!game.minJackpot) return Object.assign(ev, { longRun: false });
    const G = game.kind === 'pick' ? game.field * game.price * game.growth : game.rollover; // growth per unwon draw
    const q = -Math.expm1(-game.field / LR.jackpotOdds(game));                                // P(jackpot won in a draw)
    const perPlay = (q * game.minJackpot + (1 - q) * G) / game.field;
    const rows = ev.rows.map((r) => Object.assign({}, r));
    const j = rows[0];
    j.gross = perPlay / j.p; // average jackpot per winning play
    j.net = j.gross - LR.tax(j.gross);
    j.avgJackpot = j.gross;
    const evGross = rows.reduce((a, r) => a + r.p * r.gross, 0);
    const evNet = rows.reduce((a, r) => a + r.p * r.net, 0);
    return { rows, evGross, evNet, rtp: evNet / game.price, price: game.price, longRun: true };
  };

  /** Probability of the top prize for one standard play */
  LR.topProb = (game) => 1 / LR.jackpotOdds(game);

  /** Chance of at least one top prize in n independent plays */
  LR.atLeastOne = (p, n) => -Math.expm1(n * Math.log1p(-p));

  /** Future value of equal weekly deposits at an annual rate (weekly compounding) */
  LR.savings = function (weekly, weeks, annualRate) {
    const r = annualRate / 52;
    return r > 0 ? weekly * ((Math.pow(1 + r, weeks) - 1) / r) : weekly * weeks;
  };

  /** Simulate `people` players who each buy `n` standard plays.
      Number of wins in each prize tier ~ Poisson(n·p); each win pays that
      tier's expected after-tax prize. Returns each player's net result. */
  LR.lifetimeMC = function (game, n, people, rng) {
    const ev = LR.evLong(game);
    const spend = n * game.price, nets = new Float64Array(people);
    for (let i = 0; i < people; i++) {
      let won = 0;
      for (const r of ev.rows) { const k = LR.poisson(n * r.p, rng); if (k) won += k * r.net; }
      nets[i] = won - spend;
    }
    return { nets: Array.from(nets), spend, expected: spend * ev.rtp - spend };
  };

  if (typeof module === 'object' && module.exports) module.exports = LR;
})(typeof window !== 'undefined' ? window : globalThis);
