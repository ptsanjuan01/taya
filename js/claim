(function () {
  'use strict';
  const { $, esc, money } = App;
  const { GAME } = LR;
  let list = [];          // ids of tickets this claim window is about
  let verified = new Set(); // ids presented successfully

  const ticket = (id) => App.s.tickets.find((t) => t.id === id);
  const norm = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');

  function render() {
    const rows = list.map(ticket).filter(Boolean);
    $('claimList').innerHTML = rows.map((t) => {
      const g = GAME[t.game], ok = verified.has(t.id);
      return `<li class="${ok ? 'ok' : ''}" style="--game:${g.color}">${LR.badge(g, 28)}
        <div><b>${esc(g.name)}</b><small>Ref ${esc(LR.ticketRef(t))}</small></div>
        <span class="claim-amt">${money(t.prize)}</span>
        <span class="claim-state">${ok ? '✓ Ticket checked' : 'Waiting for ticket'}</span></li>`;
    }).join('');
    const total = rows.filter((t) => verified.has(t.id)).reduce((a, t) => a + t.prize, 0);
    $('claimGo').disabled = !total;
    $('claimGo').textContent = total ? 'Collect ' + money(total) : 'Collect prize';
    const left = rows.filter((t) => !verified.has(t.id)).length;
    $('claimHint').textContent = left ? `Upload ${left === 1 ? 'the winning ticket' : left + ' winning tickets'} you downloaded. You can pick several images at once.` : 'All tickets checked. You can collect now.';
  }

  function say(lines, bad) {
    $('claimMsg').innerHTML = lines.map((l) => `<span>${l}</span>`).join('');
    $('claimMsg').classList.toggle('bad', !!bad);
  }

  /** Check one presented ticket id; returns a message for the player. */
  function present(id, how) {
    const t = ticket(id);
    if (!t) return { bad: true, text: `That ticket (${how}) isn't from this session.` };
    const ref = LR.ticketRef(t);
    if (t.status === 'pending') return { bad: true, text: `${ref} hasn't been drawn yet.` };
    if (t.status === 'lost') return { bad: true, text: `${ref} didn't win a prize.` };
    if (t.status === 'claimed') return { bad: true, text: `${ref} has already been collected.` };
    if (!list.includes(id)) list.push(id); // a different winning ticket: add it to this claim
    verified.add(id);
    return { bad: false, text: `${ref} checked: ${money(t.prize)}.` };
  }

  async function handleFiles(files) {
    const msgs = []; let unreadable = 0, anyBad = false;
    for (const f of files) {
      if (f.size > 15e6) { msgs.push(`${esc(f.name)} is too large to be a TAYA. ticket.`); anyBad = true; continue; }
      const claim = LR.readTicketClaim(new Uint8Array(await f.arrayBuffer()));
      if (!claim) { unreadable++; msgs.push(`Couldn't read ticket data in ${esc(f.name)}.`); anyBad = true; continue; }
      const r = present(claim.id, claim.ref);
      msgs.push(esc(r.text)); anyBad = anyBad || r.bad;
    }
    if (unreadable) $('claimManual').hidden = false; // stays open for the rest of this claim
    if (unreadable) msgs.push('If the image was edited, screenshotted or converted (some phones do this when saving to Photos), type the reference number printed under its barcode below.');
    say(msgs, anyBad);
    render();
  }

  function manual(e) {
    e.preventDefault();
    const want = norm($('claimRef').value);
    if (want.length < 10) return say(['Type the full reference, for example TY261205-A3F9-1C2E-77B0.'], true);
    const t = App.s.tickets.find((x) => norm(LR.ticketRef(x)) === want);
    if (!t) return say(["No ticket in this session has that reference. Check it against the number under the barcode."], true);
    const r = present(t.id, $('claimRef').value);
    say([esc(r.text)], r.bad); if (!r.bad) $('claimRef').value = '';
    render();
  }

  /** Open the claim window for these tickets (non-winning ids are ignored). */
  App.collect = function (ids) {
    list = ids.filter((id) => { const t = ticket(id); return t && t.status === 'winning'; });
    if (!list.length) return;
    verified = new Set();
    say([], false);
    $('claimManual').hidden = true; $('claimRef').value = '';
    render();
    App.openDialog($('claimDialog'));
  };

  function init() {
    const drop = $('claimDrop'), input = $('claimFile');
    input.addEventListener('change', () => { if (input.files.length) handleFiles([...input.files]); input.value = ''; });
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) handleFiles([...e.dataTransfer.files]); });
    $('claimManualForm').addEventListener('submit', manual);
    $('claimGo').addEventListener('click', () => {
      const ids = list.filter((id) => verified.has(id) && ticket(id) && ticket(id).status === 'winning');
      if (!ids.length) return;
      App.closeDialog($('claimDialog'));
      App.payOut(ids);
    });
  }
  App.views.claim = { init };
})();
