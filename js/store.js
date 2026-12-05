/* Session state */
(function (g) {
  'use strict';
  const LR = (g.LR = g.LR || {});
  const F = Number.isFinite;

  LR.STORE_KEY = 'taya.session.v3';
  LR.LEGACY_KEYS = ['lottoRealityV2'];
  const STATUSES = ['pending', 'winning', 'claimed', 'lost'];
  const safeId = (v, n = 36) => String(v == null ? '' : v).replace(/[^a-zA-Z0-9-]/g, '').slice(0, n);
  const uid = () => {
    const c = g.crypto || (typeof require === 'function' ? require('node:crypto').webcrypto : null);
    return Array.from(c.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');
  };
  LR.uid = uid;

  const initJackpots = () => Object.fromEntries(LR.GAMES.filter((x) => x.minJackpot).map((x) => [x.id, x.minJackpot]));
  LR.defaultPrefs = () => ({ sound: false, motion: 'auto', lang: 'en', remind: 30, saveRate: 3 });

  /* EDIT: default starting wallet for a new visitor (virtual pesos) */
  LR.DEFAULT_BUDGET = 200;
  /* EDIT: amounts offered in the "Add virtual pesos" dialog, and the most a wallet may hold */
  LR.TOPUP_AMOUNTS = [100, 200, 500, 1000];
  LR.MAX_WALLET = 1000000;

  /* A brand-new session; `ceiling` is the optional spending limit (null = none set)
     `topups` is the running total of imaginary top-ups */
  LR.freshState = (budget = LR.DEFAULT_BUDGET, now = Date.now()) => ({
    v: 3, initial: budget, balance: budget, spent: 0, paid: 0, topups: 0, ceiling: null, pauseUntil: 0,
    clock: now, startedAt: now, tickets: [], draws: [], ledger: [], jackpots: initJackpots(),
    welcomed: false, prefs: LR.defaultPrefs(),
  });

  /** Resolve a stored game reference */
  function gameIdOf(ref) {
    if (typeof ref === 'string' && LR.GAME[ref]) return ref;
    if (Number.isInteger(ref) && LR.V2_ORDER[ref]) return LR.V2_ORDER[ref];
    return null;
  }

  /** Rebuild a spending/prize ledger for sessions saved */
  function deriveLedger(tickets) {
    const ev = [];
    tickets.forEach((t, i) => {
      ev.push({ at: t.date, o: i * 2, k: 'buy', amt: t.cost, game: t.game, id: t.id });
      if (t.status !== 'pending' && t.prize > 0) ev.push({ at: t.drawAt, o: i * 2 + 1, k: 'prize', amt: t.prize, game: t.game, id: t.id });
    });
    ev.sort((a, b) => a.at - b.at || a.o - b.o);
    return ev.map(({ k, amt, game, id }) => ({ k, amt, game, id }));
  }

  /** Validate and rebuild a state object */
  LR.normalize = function (o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.tickets) || !Array.isArray(o.draws)) return null;
    if (!F(o.initial) || o.initial < 25 || o.initial > 1e5 || !F(o.balance) || o.balance < 0 || o.balance > LR.MAX_WALLET * 2 || !F(o.spent) || o.spent < 0 || !F(o.paid) || o.paid < 0) return null;
    const st = LR.freshState(o.initial, F(o.clock) ? o.clock : Date.now());
    Object.assign(st, {
      balance: o.balance, spent: o.spent, paid: o.paid,
      topups: F(o.topups) && o.topups >= 0 ? o.topups : 0,
      ceiling: o.ceiling === null || o.ceiling === undefined ? null : F(o.ceiling) ? Math.max(0, Math.min(1e7, o.ceiling)) : null,
      pauseUntil: F(o.pauseUntil) ? o.pauseUntil : 0,
      startedAt: F(o.startedAt) ? o.startedAt : st.clock,
      welcomed: !!o.welcomed,
    });
    const p = o.prefs && typeof o.prefs === 'object' ? o.prefs : {};
    st.prefs = {
      sound: !!p.sound,
      motion: ['auto', 'reduced', 'full'].includes(p.motion) ? p.motion : 'auto',
      lang: (p.lang || o.lang) === 'fil' ? 'fil' : 'en',
      remind: [0, 15, 30, 60].includes(p.remind) ? p.remind : 30,
      saveRate: F(p.saveRate) && p.saveRate >= 0 && p.saveRate <= 15 ? p.saveRate : 3,
    };
    const seen = new Set();
    for (const t of o.tickets) {
      const gid = gameIdOf(t && t.game), gm = gid && LR.GAME[gid];
      if (!gm || !Array.isArray(t.nums) || !t.nums.every(Number.isInteger) || !F(t.cost) || t.cost < 0 || !STATUSES.includes(t.status)) return null;
      const okRange = gm.kind === 'pick'
        ? t.nums.length >= 6 && t.nums.length <= 12 && t.nums.every((n) => n >= 1 && n <= gm.pool) && new Set(t.nums).size === t.nums.length
        : t.nums.length === gm.count && t.nums.every((n) => n >= gm.lo && n <= gm.hi);
      if (!okRange) return null;
      let id = safeId(t.id, 24) || uid();
      while (seen.has(id)) id = uid();
      seen.add(id);
      const nt = {
        id, game: gid, nums: t.nums.slice(), cost: t.cost, mult: F(t.mult) && t.mult > 0 ? t.mult : 1,
        combos: gm.kind === 'pick' ? LR.choose(t.nums.length, 6) : 1, qp: !!t.qp, status: t.status,
        date: F(t.date) ? t.date : st.clock, drawAt: F(t.drawAt) ? t.drawAt : st.clock, drawNo: F(t.drawNo) ? t.drawNo : 0,
      };
      if (Array.isArray(t.result) && t.result.every(Number.isInteger)) nt.result = t.result.slice();
      for (const k of ['gross', 'tax', 'prize', 'matches', 'claimedAt']) if (F(t[k])) nt[k] = t[k];
      if (t.drawId) nt.drawId = safeId(t.drawId);
      if (Array.isArray(t.lines)) nt.lines = t.lines.filter((l) => l && typeof l.label === 'string' && F(l.n) && F(l.each)).map((l) => ({ label: l.label.slice(0, 60), n: l.n, each: l.each }));
      if (nt.status !== 'pending' && !F(nt.prize)) nt.prize = 0;
      st.tickets.push(nt);
    }
    for (const d of o.draws) {
      const gid = gameIdOf(d && d.game);
      if (!gid || !Array.isArray(d.result) || !d.result.every(Number.isInteger) || !F(d.at)) return null;
      st.draws.push({
        id: safeId(d.id), game: gid, result: d.result.slice(), at: d.at, no: F(d.no) ? d.no : 0,
        jackpot: F(d.jackpot) ? d.jackpot : 0, jackpotWon: !!d.jackpotWon,
        tiers: Array.isArray(d.tiers) ? d.tiers.filter((x) => x && typeof x.label === 'string' && F(x.winners) && F(x.each)).map((x) => ({ label: x.label.slice(0, 60), winners: x.winners, each: x.each, fixed: !!x.fixed })) : [],
      });
    }
    // Number draws per game in time order if they came from an older version
    const counters = {};
    [...st.draws].sort((a, b) => a.at - b.at).forEach((d) => { counters[d.game] = (counters[d.game] || 0) + 1; if (!d.no) d.no = counters[d.game]; });
    for (const t of st.tickets) if (!t.drawNo) {
      const d = st.draws.find((x) => x.id === t.drawId);
      t.drawNo = d ? d.no : (counters[t.game] || 0) + 1;
    }
    st.ledger = Array.isArray(o.ledger) && o.ledger.every((e) => e && ['buy', 'prize', 'topup'].includes(e.k) && F(e.amt))
      ? o.ledger.map((e) => ({ k: e.k, amt: e.amt, game: gameIdOf(e.game) || '', id: safeId(e.id, 24) }))
      : deriveLedger(st.tickets);
    for (const x of LR.GAMES) if (x.minJackpot) st.jackpots[x.id] = o.jackpots && F(o.jackpots[x.id]) && o.jackpots[x.id] >= x.minJackpot ? o.jackpots[x.id] : x.minJackpot;
    return st;
  };

  /** Load the saved session */
  LR.loadState = function () {
    const res = { state: null, note: '', storage: true };
    try {
      const raw = localStorage.getItem(LR.STORE_KEY);
      if (raw) {
        res.state = LR.normalize(JSON.parse(raw));
        if (!res.state) res.note = 'Your saved session could not be read, so a new virtual session was started.';
      } else {
        for (const k of LR.LEGACY_KEYS) {
          const old = localStorage.getItem(k);
          if (!old) continue;
          const st = LR.normalize(JSON.parse(old));
          if (st) { res.state = st; res.note = 'Your Lotto Reality PH session was carried over to TAYA.'; }
          break;
        }
      }
    } catch (e) {
      res.storage = false;
      res.note = 'Browser storage is unavailable, so this session will not survive a reload.';
    }
    if (!res.state) res.state = LR.freshState();
    return res;
  };

  LR.saveState = function (st) {
    try { localStorage.setItem(LR.STORE_KEY, JSON.stringify(st)); return true; } catch (e) { return false; }
  };

  if (typeof module === 'object' && module.exports) module.exports = LR;
})(typeof window !== 'undefined' ? window : globalThis);
