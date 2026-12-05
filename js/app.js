/* App shell: header, routing, first-run welcome, timers */
(function () {
  'use strict';
  const { $, money, fmtDay } = App;
  const ROUTES = ['home', 'tickets', 'money', 'reality', 'settings'];
  /* Old links still land on the right tab */
  const ALIAS = { play: 'home', room: 'home', outlet: 'home', wallet: 'home', results: 'tickets', archive: 'tickets', stats: 'money', analysis: 'money', odds: 'reality', probability: 'reality', lifetime: 'reality', learn: 'reality', about: 'settings', safeguards: 'settings', limits: 'settings', support: 'settings', help: 'settings' };
  /* Menu labels in each language */
  const FIL = { home: 'Laro', tickets: 'Mga tiket ko', money: 'Pera ko', reality: 'Katotohanan', settings: 'Mga setting' };
  const EN = { home: 'Play', tickets: 'My tickets', money: 'My money', reality: 'Reality check', settings: 'Settings' };
  const sessionStart = Date.now();
  let routed = false;

  App.renderHeader = function () {
    $('wallet').textContent = money(App.s.balance);
    $('simdate').textContent = 'Sim date ' + fmtDay(App.now());
    App.updateTicketCount && App.updateTicketCount();
  };

  App.syncSound = function () {
    const on = App.s.prefs.sound;
    $('soundBtn').setAttribute('aria-pressed', String(on));
    $('soundBtn').title = on ? 'Sound on. Click to mute.' : 'Sound off. Click to turn on.';
    $('soundBtn').classList.toggle('on', on);
  };
  App.applyMotion = () => document.documentElement.classList.toggle('reduce-motion', App.reducedMotion());
  App.applyLang = function () {
    const L = App.s.prefs.lang === 'fil' ? FIL : EN;
    document.querySelectorAll('[data-i18n]').forEach((n) => (n.textContent = L[n.dataset.i18n]));
  };

  function route() {
    let id = location.hash.slice(1).split(/[/?]/)[0];
    const sub = location.hash.slice(1) === 'help' ? 'help' : null;
    if (ALIAS[id]) id = ALIAS[id];
    if (!ROUTES.includes(id)) id = 'home';
    App.active = id;
    document.querySelectorAll('main > .view').forEach((v) => (v.hidden = v.dataset.view !== id));
    document.querySelectorAll('#tabs a').forEach((a) => (a.dataset.tab === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    App.refresh();
    if (sub) { const h = $('help'); h.scrollIntoView(); h.querySelector('h2').setAttribute('tabindex', '-1'); h.querySelector('h2').focus({ preventScroll: true }); }
    else {
      window.scrollTo(0, 0);
      if (routed) { const h1 = document.querySelector(`#view-${id} h1`); if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); } }
    }
    routed = true;
  }

  function welcome() {
    const d = $('welcome');
    $('welcomeLogo').innerHTML = LR.logo(54, false);
    d.addEventListener('cancel', (e) => e.preventDefault()); // Esc can't skip the notice
    $('welcomeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      App.s.welcomed = true; App.save(); App.closeDialog(d); App.refresh(true);
    });
    if (!App.s.welcomed) App.openDialog(d);
  }

  /* ---------- imaginary top-up ---------- */
  let topAmt = LR.TOPUP_AMOUNTS[1];
  function renderTopup() {
    const s = App.s;
    $('topupChips').innerHTML = LR.TOPUP_AMOUNTS.map((a) => `<button type="button" class="chip ${a === topAmt ? 'on' : ''}" role="radio" aria-checked="${a === topAmt}" data-amt="${a}"><b>${money(a, 0)}</b></button>`).join('');
    const tooMuch = s.balance + topAmt > LR.MAX_WALLET;
    $('topupNote').innerHTML = tooMuch ? 'Your wallet is already at the maximum TAYA. allows.'
      : `Wallet after: <b>${money(s.balance + topAmt)}</b>. Total topped up this session: <b>${money(s.topups + topAmt)}</b>.`;
    $('topupGo').textContent = 'Add ' + money(topAmt, 0);
    $('topupGo').disabled = tooMuch;
  }
  App.openTopup = function () {
    if (App.paused()) { App.toast('Your break is on. Top-ups are paused too.'); return; }
    renderTopup(); App.openDialog($('topupDialog'));
  };
  function doTopup() {
    const s = App.s;
    if (App.paused() || s.balance + topAmt > LR.MAX_WALLET) return;
    s.balance = Math.round((s.balance + topAmt) * 100) / 100;
    s.topups += topAmt;
    s.ledger.push({ k: 'topup', amt: topAmt, game: '', id: '' });
    App.save(); App.closeDialog($('topupDialog'));
    App.toast(`${money(topAmt, 0)} added. You've topped up ${money(s.topups, 0)} in total.`);
    App.refresh(true);
  }

  let lastRemind = 0, wasPaused = App.paused();
  function tick() {
    const mins = Math.floor((Date.now() - sessionStart) / 60000), every = App.s.prefs.remind;
    if (every && mins >= every && mins % every === 0 && mins !== lastRemind) {
      lastRemind = mins;
      const al = $('sessionAlert');
      al.innerHTML = `You've been playing for ${mins} minutes. This is a good moment for a break. <button type="button" class="btn small" id="alertBreak">Take a 15-minute break</button> <button type="button" class="btn small ghost" id="alertClose">Keep going</button>`;
      al.hidden = false;
    }
    const p = App.paused();
    if (p !== wasPaused) { wasPaused = p; App.refresh(); }
  }

  function init() {
    $('brand').innerHTML = LR.logo(38, true);
    if (App.note) { $('loadNote').textContent = App.note; $('loadNote').hidden = false; setTimeout(() => ($('loadNote').hidden = true), 9000); }
    for (const v of Object.values(App.views)) v.init && v.init();
    LR.sound.set(App.s.prefs.sound);
    App.syncSound(); App.applyMotion(); App.applyLang();
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', App.applyMotion);
    $('sessionAlert').addEventListener('click', (e) => {
      if (e.target.id === 'alertBreak') { App.s.pauseUntil = Math.max(App.s.pauseUntil, Date.now() + 15 * 60000); App.save(); App.refresh(true); $('sessionAlert').hidden = true; App.toast('Buying paused for 15 minutes.'); }
      if (e.target.id === 'alertClose') $('sessionAlert').hidden = true;
    });
    const fill = (r) => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min)) * 100 + '%');
    document.querySelectorAll('input[type=range]').forEach(fill);
    document.addEventListener('input', (e) => { if (e.target.matches('input[type=range]')) fill(e.target); });
    document.addEventListener('click', (e) => { if (e.target.closest('[data-topup]')) App.openTopup(); });
    $('topupChips').addEventListener('click', (e) => { const b = e.target.closest('[data-amt]'); if (b) { topAmt = +b.dataset.amt; renderTopup(); } });
    $('topupGo').addEventListener('click', doTopup);
    // "Things people believe": one answer open at a time (fallback for browsers without <details name>).
    document.querySelectorAll('details[name="myth"]').forEach((d) => d.addEventListener('toggle', () => {
      if (d.open) document.querySelectorAll('details[name="myth"]').forEach((o) => { if (o !== d) o.open = false; });
    }));
    window.addEventListener('hashchange', route);
    window.addEventListener('storage', (e) => { if (e.key === LR.STORE_KEY) App.toast('This session changed in another tab. Reload to see the latest.'); });
    route();
    welcome();
    setInterval(tick, 5000);
    setInterval(App.renderHeader, 30000);
    LR.fontsReady().then(() => App.active === 'home' && App.views.home.render());
  }
  init();
})();
