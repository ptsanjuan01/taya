/* Shared interface helpers and app state holder */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n, d = 2) => (n < 0 ? '−' : '') + '₱' + Math.abs(Number(n)).toLocaleString('en-PH', { minimumFractionDigits: d, maximumFractionDigits: d });
  const moneyW = (n) => money(n, Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2);
  const signed = (n) => (n > 0 ? '+' : '') + money(n);
  const compact = (n) => (n >= 1e9 ? '₱' + +(n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? '₱' + +(n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? '₱' + +(n / 1e3).toFixed(0) + 'K' : money(n, 0));
  const pad = (n) => String(n).padStart(2, '0');
  const int = (n) => Math.round(n).toLocaleString('en-PH');
  const fmtShort = (ms) => new Date(ms).toLocaleString('en-PH', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const fmtDay = (ms) => new Date(ms).toLocaleDateString('en-PH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const fmtFull = (ms) => new Date(ms).toLocaleString('en-PH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  /** "40 million", "5.2 million", "961" — rounded for reading aloud. */
  function words(n) {
    if (n >= 1e9) return +(n / 1e9).toPrecision(2) + ' billion';
    if (n >= 1e6) return +(n / 1e6).toPrecision(n >= 1e7 ? 2 : 2) + ' million';
    if (n >= 1e4) return int(Math.round(n / 1000) * 1000);
    return int(n);
  }
  const oneIn = (p) => (p > 0 ? '1 in ' + int(1 / p) : '—');
  const pct = (p) => (p >= 0.1 ? (p * 100).toFixed(0) : p >= 0.01 ? (p * 100).toFixed(1) : p >= 0.0001 ? (p * 100).toFixed(2) : (p * 100).toPrecision(2)) + '%';

  function el(tag, attrs = {}, html = '') {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
    }
    if (html) e.innerHTML = html;
    return e;
  }

  /* ---------- state ---------- */
  const loaded = LR.loadState();
  const App = {
    s: loaded.state, note: loaded.note, storageOk: loaded.storage, game: 'ultra', views: {}, active: 'home',
    save() {
      const ok = LR.saveState(App.s);
      if (!ok && App.storageOk) App.toast('This browser is not saving your session. Changes will be lost when you reload.');
      App.storageOk = ok;
    },
    /** Re-render the header and the active view */
    refresh(all = false) {
      App.renderHeader();
      for (const [name, v] of Object.entries(App.views)) if ((all || name === App.active || v.always) && v.render) v.render();
    },
  };
  window.App = App;
  const now = () => Math.max(Date.now(), App.s.clock);
  const paused = () => Date.now() < App.s.pauseUntil;

  App.reducedMotion = () => {
    const m = App.s.prefs.motion;
    if (m === 'reduced') return true;
    if (m === 'full') return false;
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  App.stats = function () {
    const s = App.s;
    let won = 0, uncollected = 0, settled = 0, winners = 0, best = 0;
    for (const t of s.tickets) {
      if (t.status === 'pending') continue;
      settled++; won += t.prize || 0; if (t.prize > 0) winners++;
      if (t.status === 'winning') uncollected += t.prize;
      best = Math.max(best, t.prize || 0);
    }
    const pending = s.tickets.filter((t) => t.status === 'pending');
    return { spent: s.spent, paid: s.paid, won, uncollected, net: won - s.spent, settled, winners, best, pending: pending.length, pendingCost: pending.reduce((a, t) => a + t.cost, 0) };
  };

  App.pendingFor = (gid) => App.s.tickets.filter((t) => t.game === gid && t.status === 'pending');

  /* ---------- toast ---------- */
  let toastTimer;
  App.toast = function (msg) {
    const t = $('toast');
    t.textContent = msg; t.hidden = false;
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove('show'); setTimeout(() => (t.hidden = true), 300); }, 3800);
  };

  /* ---------- dialogs ---------- */
  const triggers = new WeakMap();
  App.openDialog = function (d) {
    triggers.set(d, document.activeElement);
    if (typeof d.showModal === 'function') { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
  };
  App.closeDialog = function (d) {
    if (typeof d.close === 'function' && d.open) d.close(); else d.removeAttribute('open');
  };
  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-close]');
    if (c) App.closeDialog(c.closest('dialog'));
  });
  document.querySelectorAll('dialog').forEach((d) => {
    d.addEventListener('close', () => { const t = triggers.get(d); if (t && t.focus && document.contains(t)) t.focus(); });
    d.addEventListener('click', (e) => {
      if (e.target !== d || d.id === 'welcome') return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) App.closeDialog(d);
    });
  });

  /* ---------- shared renderers ---------- */
  /** A lotto ball. `hit` = matched; `state` = '' | 'dim'. */
  App.ball = function (game, n, opts = {}) {
    const hue = game.kind === 'pick' ? Math.min(5, Math.floor((n - 1) / 10)) : 'd';
    return `<span class="ball b${hue} ${opts.size || ''} ${opts.hit ? 'hit' : ''} ${opts.miss ? 'miss' : ''}">${LR.numText(game, n)}</span>`;
  };
  App.balls = (game, nums, drawn, size = 'sm') => nums.map((n, i) => {
    const hit = drawn ? (game.kind === 'pick' ? drawn.includes(n) : drawn[i] === n) : false;
    return App.ball(game, n, { size, hit, miss: drawn && !hit });
  }).join('');

  App.verdict = function (t) {
    if (t.status === 'pending') return { cls: 'pending', text: 'Waiting for the draw' };
    const net = (t.prize || 0) - t.cost;
    if (!(t.prize > 0)) return { cls: 'lost', text: 'No prize' };
    if (net < 0) return { cls: 'small', text: 'Won ' + money(t.prize) + ', still ' + money(net) };
    return { cls: 'won', text: 'Won ' + money(t.prize) };
  };

  App.download = function (name, type, text) {
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type }));
    a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  };
  App.csv = function () {
    const head = ['Reference', 'Purchased', 'Game', 'Numbers', 'Plays', 'Cost PHP', 'Status', 'Draw', 'Winning numbers', 'Matched', 'Gross prize PHP', 'Tax PHP', 'Net prize PHP', 'Ticket net PHP'];
    const rows = App.s.tickets.map((t) => [LR.ticketRef(t), new Date(t.date).toISOString(), LR.GAME[t.game].name, t.nums.join(' '), t.combos, t.cost, t.status, new Date(t.drawAt).toISOString(), (t.result || []).join(' '), t.matches ?? '', t.gross ?? '', t.tax ?? '', t.prize ?? '', t.status === 'pending' ? '' : ((t.prize || 0) - t.cost).toFixed(2)]);
    App.download('TAYA-ticket-history.csv', 'text/csv', [head, ...rows].map((r) => r.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(',')).join('\n'));
  };

  Object.assign(App, { $, esc, money, moneyW, signed, compact, pad, int, fmtShort, fmtDay, fmtFull, words, oneIn, pct, el, now, paused });
})();
