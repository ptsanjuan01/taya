(function () {
  'use strict';
  const { $, esc, money, int } = App;
  const { GAMES, GAME } = LR;
  const C = LR.CHART_COLORS;

  function render() {
    const s = App.s, st = App.stats();
    const nT = s.tickets.length;
    // ---- hero
    if (!nT) {
      $('moneyHero').innerHTML = `<p class="mh-line">You haven't bought a ticket yet. All <b>${money(s.balance)}</b> of your virtual money is still in your wallet.</p><p><a class="btn" href="#home">Go to the playslip</a></p>`;
    } else {
      const net = st.net, settledSpent = s.tickets.filter((t) => t.status !== 'pending').reduce((a, t) => a + t.cost, 0);
      $('moneyHero').innerHTML = `<p class="mh-line">You've spent <b>${money(st.spent)}</b> on ${int(nT)} ticket${nT === 1 ? '' : 's'} and won <b>${money(st.won)}</b> back.</p>
        <p class="mh-big ${net < 0 ? 'neg' : net > 0 ? 'pos' : ''}">${net < 0 ? "You're down " + money(-net) : net > 0 ? "You're up " + money(net) : "You're exactly even"}</p>
        <p class="mh-sub">${s.topups ? `You started with ${money(s.initial)} and have topped up <b>${money(s.topups)}</b> since. ` : ''}${st.pending ? `${money(st.pendingCost)} is still riding on ${st.pending} ticket${st.pending === 1 ? '' : 's'} waiting for a draw, and is counted as spent. ` : ''}${st.uncollected ? `${money(st.uncollected)} in prizes is waiting to be claimed in <a href="#tickets">My tickets</a>. Each winning ticket has to be presented first.` : ''}${!st.pending && !st.uncollected && settledSpent ? 'Every ticket has been drawn and every prize collected.' : ''}</p>`;
    }
    // ---- budget bar
    const settledCost = s.tickets.filter((t) => t.status !== 'pending').reduce((a, t) => a + t.cost, 0);
    const lost = Math.max(0, settledCost - st.won);
    const segs = [
      ['In your wallet', s.balance, '#1B4FB8'], ['Prizes to claim', st.uncollected, '#3F8DE8'],
      ['On tickets not yet drawn', st.pendingCost, '#E3A21A'], ['Gone', lost, '#B9C2D3'],
    ];
    const total = segs.reduce((a, x) => a + x[1], 0) || 1;
    $('budgetBar').innerHTML = `<div class="stack" role="img" aria-label="${segs.map(([n, v]) => n + ' ' + money(v)).join(', ')}">${segs.filter((x) => x[1] > 0).map(([n, v, c]) => `<span style="flex:${v};background:${c}" title="${n}: ${money(v)}"></span>`).join('')}</div>
      <ul class="stack-key">${segs.map(([n, v, c]) => `<li><i style="background:${c}"></i>${n}<b>${money(v)}</b></li>`).join('')}</ul>
      <p class="small">${(() => { const putIn = s.initial + s.topups, label = s.topups ? `the ${money(putIn)} you put in (${money(s.initial)} starting wallet plus ${money(s.topups)} in top-ups)` : `your starting ${money(s.initial)}`;
        return s.balance + st.uncollected > putIn ? `You are ahead of ${label}. The odds still favour the house on every new ticket.` : `Of ${label}, ${lost > 0 ? money(lost) + ' is gone for good.' : 'nothing is lost yet.'}`; })()}</p>`;
    // ---- per 100 (drawn tickets only)
    const per = settledCost ? (st.won / settledCost) * 100 : 0;
    const settled = s.tickets.filter((t) => t.status !== 'pending');
    const expPer = settledCost ? settled.reduce((a, t) => a + t.cost * LR.evLong(GAME[t.game]).rtp, 0) / settledCost * 100 : 0;
    const filledN = Math.min(100, Math.round(per));
    $('per100').innerHTML = settledCost ? `<div class="coins" role="img" aria-label="${Math.round(per)} out of 100 pesos came back">${Array.from({ length: 100 }, (_, i) => `<i class="${i < filledN ? 'on' : ''}"></i>`).join('')}</div>
      <p class="per-line"><b>₱${per >= 1000 ? int(per) : per.toFixed(per < 10 ? 2 : 0)}</b> came back for every ₱100 spent on drawn tickets${per > 100 ? ' — more than you paid, for now' : ''}.</p>
      <p class="small muted">The long-run average for the games you played is about ₱${expPer.toFixed(0)} per ₱100. A short session can land far above or below it; a long one drifts toward it.</p>`
      : '<p class="muted">This fills in once at least one of your tickets has been drawn.</p>';
    // ---- flow chart
    // Running totals for the chart. Each ledger entry is a ticket bought, a prize won or a top-up;
    // top-ups get their own line so they're never counted as winnings.
    let won = 0, spent = 0, topup = 0;
    const pts = [{ spent: 0, won: 0, topup: 0, label: 'Start' }];
    s.ledger.forEach((e, i) => {
      const g = GAME[e.game];
      let what;
      if (e.k === 'buy') { spent += e.amt; what = `bought ${g ? g.name : 'a ticket'}`; }
      else if (e.k === 'prize') { won += e.amt; what = `won on ${g ? g.name : 'a ticket'}`; }
      else if (e.k === 'topup') { topup += e.amt; what = 'topped up'; }
      else return;
      pts.push({ spent, won, topup, label: `Step ${i + 1}: ${what} (${money(e.amt)})` });
    });
    let shown = pts;
    if (pts.length > 400) { const k = Math.ceil(pts.length / 400); shown = pts.filter((_, i) => i % k === 0 || i === pts.length - 1); }
    $('flowDesc').textContent = pts.length > 1 ? `The red line climbs with every ticket you buy; the blue line climbs only when a ticket wins. The gap between them is your loss.${s.topups ? ' The dashed gold line is money you topped up, which is not winnings.' : ''} Hover or tap for details.` : '';
    if (pts.length > 1) LR.flowChart($('flowChart'), shown, money); else $('flowChart').innerHTML = '<p class="muted empty">Your spending and winnings will be charted here.</p>';
    // ---- by game
    const rows = GAMES.map((g) => {
      const ts = s.tickets.filter((t) => t.game === g.id);
      return { g, n: ts.length, sp: ts.reduce((a, t) => a + t.cost, 0), w: ts.reduce((a, t) => a + (t.prize || 0), 0) };
    }).filter((r) => r.n).sort((a, b) => b.sp - a.sp);
    const mx = Math.max(1, ...rows.map((r) => Math.max(r.sp, r.w)));
    $('byGame').innerHTML = rows.length ? `<div class="bygame">${rows.map((r) => `<div class="bg-row" style="--game:${r.g.color}">${LR.badge(r.g, 30)}
      <div class="bg-main"><b>${esc(r.g.name)}</b><small>${r.n} ticket${r.n === 1 ? '' : 's'}</small>
      <div class="bg-bars"><span class="bar" style="width:${(r.sp / mx) * 100}%;background:${C.spent}"></span><span class="bar" style="width:${(r.w / mx) * 100}%;background:${C.won}"></span></div></div>
      <div class="bg-nums"><span>Spent ${money(r.sp)}</span><span>Won ${money(r.w)}</span><b class="${r.w - r.sp < 0 ? 'neg' : 'pos'}">${r.w - r.sp > 0 ? '+' : ''}${money(r.w - r.sp)}</b></div></div>`).join('')}</div>
      <div class="legend"><span><i style="background:${C.spent}"></i>Spent</span><span><i style="background:${C.won}"></i>Won</span></div>` : '<p class="muted">No games played yet.</p>';
    // ---- savings
    const rate = s.prefs.saveRate / 100;
    const fv = (y) => st.spent * Math.pow(1 + rate, y);
    $('saveBox').innerHTML = st.spent ? `<p>Instead of tickets, the <b>${money(st.spent)}</b> you spent could have stayed in your pocket. Left in a savings account earning ${s.prefs.saveRate}% a year, it would grow to:</p>
      <ul class="growth"><li><span>In 1 year</span><b>${money(fv(1))}</b></li><li><span>In 5 years</span><b>${money(fv(5))}</b></li><li><span>In 10 years</span><b>${money(fv(10))}</b></li></ul>
      <p class="small muted">Assumes annual compounding at the rate set in Settings, no fees or taxes. Savings returns are not guaranteed. To see what a weekly habit adds up to, try <a href="#reality">Reality check</a>.</p>`
      : '<p class="muted">Once you buy tickets, this shows what the same money could have grown to.</p>';
  }

  function init() { $('csvMoney').addEventListener('click', App.csv); }
  App.views.money = { init, render };
})();
