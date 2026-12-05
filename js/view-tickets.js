/* My tickets: ticket collection, ticket details, draw history */
(function () {
  'use strict';
  const { $, esc, money, moneyW, int, fmtShort, fmtFull } = App;
  const { GAMES, GAME } = LR;
  let status = 'all', limit = 48, pane = 'tickets';
  const LABEL = { pending: 'Waiting for draw', winning: 'Prize to collect', claimed: 'Collected', lost: 'No prize' };

  function filtered() {
    const q = $('tSearch').value.trim().toLowerCase(), gsel = $('tGame').value, sort = $('tSort').value;
    const nums = q.split(/[\s,·-]+/).filter((x) => /^\d{1,2}$/.test(x)).map(Number);
    let list = App.s.tickets.filter((t) => (status === 'all' || t.status === status) && (gsel === 'all' || t.game === gsel));
    if (q) list = list.filter((t) => LR.ticketRef(t).toLowerCase().includes(q.replace(/\s/g, '')) || GAME[t.game].name.toLowerCase().includes(q) || (nums.length && nums.every((n) => t.nums.includes(n))));
    const key = { new: (t) => -t.date, old: (t) => t.date, prize: (t) => -(t.prize || 0), cost: (t) => -t.cost }[sort];
    return list.map((t, i) => [t, i]).sort((a, b) => key(a[0]) - key(b[0]) || b[1] - a[1]).map((x) => x[0]);
  }

  function card(t) {
    const g = GAME[t.game], v = App.verdict(t), net = (t.prize || 0) - t.cost;
    return `<article class="tcard ${t.status}" style="--game:${g.color}"><div class="paper">
      <header>${LR.badge(g, 30)}<div><h3>${esc(g.name)}</h3><small>${esc(fmtShort(t.date))}</small></div><span class="stamp ${t.status}">${LABEL[t.status]}</span></header>
      <div class="ballrow">${App.balls(g, t.nums, t.result || null, 'sm')}</div>
      ${t.result ? `<p class="drawn">Drawn: ${t.result.map((n) => LR.numText(g, n)).join(' ')}</p>` : `<p class="drawn">Draw ${esc(fmtShort(t.drawAt))}</p>`}
      <dl class="tmoney"><div><dt>Cost</dt><dd>${money(t.cost)}</dd></div><div><dt>Prize</dt><dd>${t.status === 'pending' ? '—' : money(t.prize || 0)}</dd></div><div><dt>Net</dt><dd class="${t.status === 'pending' ? '' : net < 0 ? 'neg' : 'pos'}">${t.status === 'pending' ? '—' : (net > 0 ? '+' : '') + money(net)}</dd></div></dl>
      <div class="tactions">
        ${t.status === 'winning' ? `<button type="button" class="btn small" data-collect="${t.id}">Collect ${money(t.prize)}</button>` : ''}
        <button type="button" class="btn small ghost" data-detail="${t.id}">View ticket</button>
        <button type="button" class="btn small ghost" data-png="${t.id}" aria-label="Download ticket ${esc(LR.ticketRef(t))} as PNG">PNG</button>
      </div>
      <span class="sr-only">${v.text}</span>
    </div></article>`;
  }

  function renderTickets() {
    const all = App.s.tickets, counts = { all: all.length };
    for (const t of all) counts[t.status] = (counts[t.status] || 0) + 1;
    $('tStatus').innerHTML = [['all', 'All'], ['pending', 'Waiting'], ['winning', 'To collect'], ['claimed', 'Collected'], ['lost', 'No prize']]
      .map(([k, n]) => `<button type="button" class="chip ${status === k ? 'on' : ''}" aria-pressed="${status === k}" data-status="${k}">${n} <small>${counts[k] || 0}</small></button>`).join('');
    const win = all.filter((t) => t.status === 'winning');
    $('collectBar').hidden = !win.length;
    if (win.length) $('collectBar').innerHTML = `<p>You have <b>${win.length}</b> winning ticket${win.length === 1 ? '' : 's'} worth <b>${money(win.reduce((a, t) => a + t.prize, 0))}</b> to collect.</p><button type="button" class="btn" data-collect-all>Collect all</button>`;
    const list = filtered();
    $('tCount').textContent = all.length ? `${list.length} of ${all.length} ticket${all.length === 1 ? '' : 's'}` : '';
    $('ticketWall').innerHTML = list.length
      ? list.slice(0, limit).map(card).join('') + (list.length > limit ? `<div class="more"><button type="button" class="btn ghost" data-more>Show ${Math.min(48, list.length - limit)} more</button></div>` : '')
      : `<div class="empty">${all.length ? 'No tickets match. Try another filter or search.' : 'No tickets yet. <a href="#home">Buy your first virtual ticket</a> and it will be kept here.'}</div>`;
  }

  async function showDetail(t) {
    const g = GAME[t.game], d = $('ticketDialog'), net = (t.prize || 0) - t.cost;
    $('detailTitle').textContent = g.name + ' ticket';
    const rows = [['Reference', LR.ticketRef(t)], ['Bought', fmtFull(t.date)], ['Draw', fmtFull(t.drawAt) + ' (#' + String(t.drawNo).padStart(4, '0') + ')'], ['Your numbers', t.nums.map((n) => LR.numText(g, n)).join(' ') + (t.qp ? ' (Lucky Pick)' : '')]];
    if (t.combos > 1) rows.push(['System play', `${t.nums.length} numbers, ${t.combos} lines`]);
    if (t.mult > 1) rows.push(['Bet', `${money(g.price * t.mult, 0)} (×${t.mult})`]);
    rows.push(['Cost', money(t.cost)]);
    if (t.result) {
      rows.push(['Winning numbers', t.result.map((n) => LR.numText(g, n)).join(' ')]);
      if (t.lines && t.lines.length) rows.push(['Prizes', t.lines.map((l) => `${l.n} × ${l.label} at ${money(l.each)}`).join('; ')]);
      rows.push(['Gross prize', money(t.gross || 0)], ['Tax', money(t.tax || 0)], ['Net prize', money(t.prize || 0)], ['This ticket overall', (net > 0 ? '+' : '') + money(net)]);
    }
    rows.push(['Status', LABEL[t.status] + (t.claimedAt ? ', ' + fmtShort(t.claimedAt) : '')]);
    $('detailBody').innerHTML = `<div class="detail-img" id="detailImg"><p class="printing">Printing…</p></div>
      <div class="detail-info"><dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <div class="btnrow">${t.status === 'winning' ? `<button type="button" class="btn" data-collect="${t.id}">Collect ${money(t.prize)}</button>` : ''}<button type="button" class="btn ghost" data-png="${t.id}">Download PNG</button></div>
      <p class="small muted">Virtual ticket. No cash value. Not a real lottery ticket.</p></div>`;
    App.openDialog(d);
    await LR.fontsReady();
    const img = new Image();
    img.src = LR.renderTicket(t, { pad: 0 }).toDataURL('image/png');
    img.alt = `Virtual ticket ${LR.ticketRef(t)}`;
    const box = $('detailImg'); if (box) box.replaceChildren(img);
  }

  function renderHistory() {
    const gsel = $('hGame').value;
    const list = [...App.s.draws].reverse().filter((d) => gsel === 'all' || d.game === gsel);
    $('historyList').innerHTML = list.length ? list.slice(0, 150).map((d) => {
      const g = GAME[d.game], mine = App.s.tickets.filter((t) => t.drawId === d.id);
      const spent = mine.reduce((a, t) => a + t.cost, 0), won = mine.reduce((a, t) => a + (t.prize || 0), 0);
      const top = d.tiers[0];
      return `<details class="hrow" style="--game:${g.color}"><summary>${LR.badge(g, 34)}
        <div class="h-main"><b>${esc(g.name)}</b><small>${esc(fmtFull(d.at))} · draw #${String(d.no).padStart(4, '0')}</small></div>
        <div class="ballrow">${d.result.map((n) => App.ball(g, n, { size: 'xs' })).join('')}</div>
        <div class="h-you"><small>You</small>${mine.length ? `<span class="${won - spent < 0 ? 'neg' : 'pos'}">${won - spent > 0 ? '+' : ''}${money(won - spent)}</span>` : '<span class="muted">—</span>'}</div></summary>
        <div class="h-body"><table class="ptable"><thead><tr><th>Category</th><th>Winners</th><th>Prize each</th></tr></thead><tbody>${d.tiers.map((x) => `<tr><td>${esc(x.label)}</td><td>${int(x.winners)}</td><td>${x.winners ? moneyW(x.each) : '—'}</td></tr>`).join('')}</tbody></table>
        <p class="small">${g.minJackpot ? (d.jackpotWon ? `Jackpot of ${moneyW(d.jackpot)} won by ${int(top.winners)}.` : `Jackpot of ${moneyW(d.jackpot)} not won; it rolled over.`) : ''} Your ${mine.length} ticket${mine.length === 1 ? '' : 's'}: spent ${money(spent)}, won ${money(won)}.</p></div></details>`;
    }).join('') : '<div class="empty">No draws yet. Run a draw from the Play page.</div>';
  }

  function render() { if (pane === 'tickets') renderTickets(); else renderHistory(); updateCount(); }
  function updateCount() {
    const n = App.s.tickets.filter((t) => t.status === 'winning').length;
    $('tabCount').hidden = !n; $('tabCount').textContent = n;
    $('tabCount').setAttribute('aria-label', n + ' prizes to collect');
  }

  function setPane(p) {
    pane = p;
    $('segTickets').setAttribute('aria-selected', p === 'tickets'); $('segHistory').setAttribute('aria-selected', p === 'history');
    $('ticketsPane').hidden = p !== 'tickets'; $('historyPane').hidden = p !== 'history';
    render();
  }

  function init() {
    for (const id of ['tGame', 'hGame']) { $(id).add(new Option('All games', 'all')); GAMES.forEach((g) => $(id).add(new Option(g.name, g.id))); }
    $('segTickets').addEventListener('click', () => setPane('tickets'));
    $('segHistory').addEventListener('click', () => setPane('history'));
    $('tStatus').addEventListener('click', (e) => { const b = e.target.closest('[data-status]'); if (b) { status = b.dataset.status; limit = 48; renderTickets(); } });
    let deb; $('tSearch').addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(() => { limit = 48; renderTickets(); }, 150); });
    $('tGame').addEventListener('change', renderTickets); $('tSort').addEventListener('change', renderTickets); $('hGame').addEventListener('change', renderHistory);
    const onClick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const find = (id) => App.s.tickets.find((t) => t.id === id);
      if (b.dataset.collect) { App.collect([b.dataset.collect]); if ($('ticketDialog').open) App.closeDialog($('ticketDialog')); }
      else if (b.hasAttribute('data-collect-all')) App.collect(App.s.tickets.filter((t) => t.status === 'winning').map((t) => t.id));
      else if (b.dataset.detail) showDetail(find(b.dataset.detail));
      else if (b.dataset.png) LR.downloadTicket(find(b.dataset.png));
      else if (b.hasAttribute('data-more')) { limit += 48; renderTickets(); }
    };
    $('view-tickets').addEventListener('click', onClick);
    $('detailBody').addEventListener('click', onClick);
    updateCount();
  }
  App.views.tickets = { init, render };
  App.updateTicketCount = updateCount;
})();
