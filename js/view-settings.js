/* Settings: limits, breaks, session, preferences, data, help */
(function () {
  'use strict';
  const { $, money, fmtFull, int } = App;

  function render() {
    const s = App.s;
    // Spending-limit meter. `ceiling === null` means no limit has been set.
    if (s.ceiling == null) {
      $('ceilingMeter').innerHTML = `<div class="meter-top"><span>No spending limit set. You've spent <b>${money(s.spent)}</b> so far.</span></div>`;
    } else {
      const frac = s.ceiling ? Math.min(1, s.spent / s.ceiling) : 1;
      $('ceilingMeter').innerHTML = `<div class="meter-top"><span>Spent <b>${money(s.spent)}</b> of your <b>${money(s.ceiling)}</b> limit</span><span>${money(Math.max(0, s.ceiling - s.spent))} left</span></div>
        <div class="meter-bar"><span style="width:${frac * 100}%" class="${frac >= 1 ? 'full' : frac > 0.75 ? 'warn' : ''}"></span></div>`;
    }
    if (document.activeElement !== $('ceiling')) $('ceiling').value = s.ceiling == null ? '' : s.ceiling;
    $('pauseInfo').textContent = App.paused() ? 'Buying is paused until ' + fmtFull(s.pauseUntil) + '. You can still look at your tickets and run draws for tickets you already have.' : 'No break is active.';
    $('remind').value = String(s.prefs.remind);
    $('sessionInfo').innerHTML = `Started ${fmtFull(s.startedAt)} with ${money(s.initial)}${s.topups ? `, plus ${money(s.topups)} in top-ups` : ''}. ${int(s.tickets.length)} ticket${s.tickets.length === 1 ? '' : 's'}, ${int(s.draws.length)} draw${s.draws.length === 1 ? '' : 's'}.`;
    $('prefSound').checked = s.prefs.sound;
    $('prefMotion').value = s.prefs.motion;
    $('prefLang').value = s.prefs.lang;
    if (document.activeElement !== $('prefRate')) $('prefRate').value = s.prefs.saveRate;
  }

  function msg(id, text, bad = false) { $(id).textContent = text; $(id).classList.toggle('bad', bad); }

  function init() {
    const s = () => App.s;
    $('ceilingForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = $('ceiling').value.trim(), n = Number(raw), cur = s().ceiling, started = s().spent > 0;
      // Empty box = remove the limit. Only allowed before any spending.
      if (!raw) {
        if (cur == null) return msg('ceilingMsg', 'Enter an amount to set a limit.', true);
        if (started) return msg('ceilingMsg', "A limit can't be removed once you've started spending.", true);
        s().ceiling = null; App.save(); msg('ceilingMsg', 'Limit removed.'); App.refresh(true); return;
      }
      if (!Number.isInteger(n) || n < 0 || n > 1e7) return msg('ceilingMsg', 'Enter a whole peso amount, like 500.', true);
      if (cur != null && n > cur && started) return msg('ceilingMsg', 'A limit can be lowered, but not raised once you have started spending.', true);
      s().ceiling = n; App.save(); msg('ceilingMsg', `Limit saved: ${money(n, 0)}.` + (n <= s().spent ? ' You have already reached it, so buying is now off.' : '')); App.refresh(true);
    });
    const pause = (ms, label) => { s().pauseUntil = Math.max(s().pauseUntil, Date.now() + ms); App.save(); App.toast(label); App.refresh(true); };
    $('pause15').addEventListener('click', () => pause(15 * 60000, 'Buying paused for 15 minutes.'));
    $('pause24').addEventListener('click', () => pause(24 * 3600000, 'Buying paused for 24 hours.'));
    $('remind').addEventListener('change', () => { s().prefs.remind = +$('remind').value; App.save(); });

    $('resetForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const n = Number($('budget').value);
      if (!Number.isInteger(n) || n < 25 || n > 100000) return msg('resetMsg', 'Enter a whole peso budget from ₱25 to ₱100,000.', true);
      if (App.paused()) return msg('resetMsg', 'Your break is still on. You can start a new session after it ends.', true);
      if (App.isDrawing()) return msg('resetMsg', 'Wait for the current draw to finish.', true);
      if (!confirm(`Clear all ${s().tickets.length} tickets and start a new session with ${money(n, 0)}?`)) return;
      const prefs = s().prefs;
      App.s = LR.freshState(n); App.s.prefs = prefs; App.s.welcomed = true;
      App.save(); location.hash = 'home'; location.reload();
    });

    $('prefSound').addEventListener('change', () => { s().prefs.sound = $('prefSound').checked; LR.sound.set(s().prefs.sound); App.save(); App.syncSound(); });
    $('prefMotion').addEventListener('change', () => { s().prefs.motion = $('prefMotion').value; App.save(); App.applyMotion(); });
    $('prefLang').addEventListener('change', () => { s().prefs.lang = $('prefLang').value; App.save(); App.applyLang(); });
    $('prefRate').addEventListener('change', () => {
      const v = Number($('prefRate').value);
      if (!Number.isFinite(v) || v < 0 || v > 15) { $('prefRate').value = s().prefs.saveRate; App.toast('Enter a savings rate from 0 to 15%.'); return; }
      s().prefs.saveRate = Math.round(v * 2) / 2; App.save();
    });

    $('backup').addEventListener('click', () => App.download('TAYA-session-backup.json', 'application/json', JSON.stringify({ app: 'TAYA.', version: 3, session: App.s }, null, 2)));
    $('csv').addEventListener('click', App.csv);
    $('restore').addEventListener('change', async (e) => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      try {
        if (f.size > 20e6) throw new Error('too big');
        const data = JSON.parse(await f.text()), st = LR.normalize(data && (data.session || data));
        if (!st) throw new Error('invalid');
        if (!confirm(`Replace your current session with this backup (${st.tickets.length} tickets)?`)) return;
        st.welcomed = true; App.s = st; App.save(); location.reload();
      } catch (err) { msg('restoreMsg', 'That file is not a TAYA. or Lotto Reality PH backup, so nothing was changed.', true); }
    });
  }
  App.views.settings = { init, render };
})();
