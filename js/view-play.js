(function () {
  'use strict';
  const { $, esc, money, moneyW, compact, int, fmtShort, fmtFull, oneIn } = App;
  const { GAMES, GAME, choose } = LR;

  let chosen = [], sysK = 6, mult = 1, qp = false, digitPos = 0;
  let busy = false, skip = false, report = null, lastBought = null;

  const game = () => GAME[App.game];
  const need = () => (game().kind === 'pick' ? sysK : game().count);
  const filled = () => chosen.filter((x) => x != null).length;
  const cost = () => (game().kind === 'pick' ? game().price * choose(sysK, 6) : game().price * mult);
  const jackpotOf = (g) => (g.minJackpot ? App.s.jackpots[g.id] : null);
  const setVar = (node, g) => { node.style.setProperty('--game', g.color); };

  /* ---------------- rail ---------------- */
  function renderRail() {
    const counts = {};
    for (const t of App.s.tickets) if (t.status === 'pending') counts[t.game] = (counts[t.game] || 0) + 1;
    $('rail').innerHTML = GAMES.map((g) => {
      const jp = jackpotOf(g);
      const big = g.kind === 'pick' || g.id === '6d' ? compact(jp) : g.sampled ? '₱10K+' : moneyW(g.fixed);
      const sub = g.kind === 'pick' || g.id === '6d' ? 'jackpot' : g.sampled ? 'top prize, shared' : 'per ' + money(g.price, 0) + ' bet';
      const nd = LR.nextDraw(g, App.now());
      const on = g.id === App.game;
      return `<button type="button" class="gamecard ${on ? 'on' : ''}" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-game="${g.id}" style="--game:${g.color}">
        ${LR.badge(g, 46)}
        <span class="gc-text"><span class="gc-name">${esc(g.name)}</span>
        <span class="gc-big">${big}</span><span class="gc-sub">${sub}</span>
        <span class="gc-next">Next draw ${esc(fmtShort(nd))}</span></span>
        ${counts[g.id] ? `<span class="gc-pend" aria-label="${counts[g.id]} pending tickets">${counts[g.id]}</span>` : ''}
      </button>`;
    }).join('');
  }

  function selectGame(id, focusRail = false) {
    if (busy) { App.toast('Wait for the draw to finish.'); return; }
    if (!GAME[id]) return;
    App.game = id; chosen = []; sysK = 6; mult = 1; qp = false; digitPos = 0;
    if (report && report.game !== id) report = null;
    if (game().kind === 'digit') chosen = new Array(game().count).fill(null);
    renderAll();
    if (focusRail) { const b = document.querySelector(`#rail [data-game="${id}"]`); b && b.focus(); }
  }

  /* ---------------- playslip ---------------- */
  function renderSlipHead() {
    const g = game(), nd = LR.nextDraw(g, App.now());
    setVar($('slip'), g);
    const top = g.minJackpot ? `<span class="sh-jp"><small>${g.kind === 'pick' ? 'Estimated jackpot' : 'Jackpot'}</small>${moneyW(jackpotOf(g))}</span>` : `<span class="sh-jp"><small>Top prize</small>${g.sampled ? '₱10,000+' : moneyW(g.fixed) + ' per ' + money(g.price, 0)}</span>`;
    $('slipHead').innerHTML = `${LR.badge(g, 58)}<div class="sh-text"><h2 id="slipTitle">${esc(g.name)}</h2>
      <p>${esc(LR.scheduleText(g))} · next draw <b>${esc(fmtShort(nd))}</b></p></div>${top}`;
  }

  function renderPlayType() {
    const g = game(), box = $('playType');
    if (g.kind === 'pick') {
      box.innerHTML = `<span class="opt-label" id="sysLabel">Numbers on this ticket</span><div class="chips" role="radiogroup" aria-labelledby="sysLabel">${[6, 7, 8, 9, 10, 11, 12].map((k) =>
        `<button type="button" class="chip ${k === sysK ? 'on' : ''}" role="radio" aria-checked="${k === sysK}" data-sys="${k}"><b>${k}</b><small>${k === 6 ? 'standard' : money(g.price * choose(k, 6), 0)}</small></button>`).join('')}</div>
        <p class="opt-note">${sysK === 6 ? 'One line of six numbers.' : `System ${sysK}: every six-number line from your ${sysK} numbers, ${int(choose(sysK, 6))} lines at ${money(g.price, 0)} each.`}</p>`;
    } else {
      box.innerHTML = `<span class="opt-label" id="betLabel">Bet</span><div class="chips" role="radiogroup" aria-labelledby="betLabel">${g.mults.map((m) =>
        `<button type="button" class="chip ${m === mult ? 'on' : ''}" role="radio" aria-checked="${m === mult}" data-mult="${m}"><b>${money(g.price * m, 0)}</b><small>${m === 1 ? 'base' : '×' + m + ' prize'}</small></button>`).join('')}</div>
        <p class="opt-note">Digits must match in exact order. A bigger bet multiplies both the cost and the prize.</p>`;
    }
  }

  function renderBoard() {
    const g = game(), box = $('board');
    if (g.kind === 'pick') {
      box.className = 'board grid';
      box.style.setProperty('--cols', g.pool > 49 ? 10 : g.pool > 45 ? 10 : 9);
      box.innerHTML = `<div class="numgrid" role="group" aria-label="Choose ${need()} numbers from 1 to ${g.pool}">${Array.from({ length: g.pool }, (_, i) => {
        const n = i + 1, on = chosen.includes(n);
        return `<button type="button" class="num ${on ? 'on' : ''}" data-n="${n}" aria-pressed="${on}">${App.pad(n)}</button>`;
      }).join('')}</div>`;
    } else {
      box.className = 'board digits';
      box.innerHTML = `<div class="positions" role="group" aria-label="Your digits">${chosen.map((d, i) =>
        `<button type="button" class="dpos ${i === digitPos ? 'active' : ''} ${d == null ? 'empty' : ''}" data-pos="${i}" aria-label="Position ${i + 1}${d == null ? ', empty' : ', ' + d}"><small>${i + 1}</small><b>${d == null ? '' : LR.numText(g, d)}</b></button>`).join('')}</div>
        <div class="keypad ${g.hi - g.lo > 9 ? 'wide' : ''}" role="group" aria-label="Choose a ${g.id === '2d' ? 'number' : 'digit'} for position ${digitPos + 1}">${Array.from({ length: g.hi - g.lo + 1 }, (_, i) => {
          const n = g.lo + i; return `<button type="button" class="key" data-key="${n}">${LR.numText(g, n)}</button>`;
        }).join('')}</div>`;
    }
  }

  function renderTray() {
    const g = game(), tray = $('tray');
    if (g.kind === 'pick') {
      const sorted = chosen.slice().sort((a, b) => a - b);
      tray.innerHTML = Array.from({ length: need() }, (_, i) => (sorted[i] ? App.ball(g, sorted[i], { size: 'md' }) : '<span class="slot"></span>')).join('');
      tray.setAttribute('aria-label', sorted.length ? 'Selected: ' + sorted.join(', ') : 'No numbers selected');
      tray.hidden = false;
    } else { tray.innerHTML = ''; tray.hidden = true; }
  }

  function blocker() {
    const c = cost(), s = App.s;
    if (busy) return 'A draw is running.';
    if (App.paused()) return 'Buying is paused until ' + fmtFull(s.pauseUntil) + '.';
    if (s.ceiling != null && s.spent + c > s.ceiling) return s.spent >= s.ceiling ? `You've reached your spending limit of ${money(s.ceiling)}.` : `This ticket would take you past your spending limit of ${money(s.ceiling)}.`;
    if (s.balance < c) return 'LOW';
    const left = need() - filled();
    if (left > 0) return `Choose ${left} more ${game().kind === 'pick' ? 'number' : game().id === '2d' ? 'number' : 'digit'}${left === 1 ? '' : 's'}.`;
    return '';
  }

  /* Checkout box: cost, wallet after purchase, Buy button, and the honest average-return note. */
  function renderCheckout() {
    const g = game(), c = cost(), plays = g.kind === 'pick' ? choose(sysK, 6) : 1;
    const after = App.s.balance - c;
    $('summary').innerHTML = `<div><small>${plays} ${plays === 1 ? 'play' : 'plays'} × ${money(g.kind === 'pick' ? g.price : g.price * mult, 0)}</small><strong>${money(c)}</strong></div>
      <div class="after"><small>Wallet after</small><span class="${after < 0 ? 'neg' : ''}">${money(after)}</span></div>`;
    const why = blocker();
    $('buy').disabled = !!why;
    $('buy').textContent = 'Buy ticket · ' + money(c, 0);
    // A low wallet gets a top-up link; every other reason is plain text.
    if (why === 'LOW') $('blocker').innerHTML = `Your virtual wallet (${money(App.s.balance)}) is too low for this ticket. <button type="button" class="linkbtn" data-topup>Add virtual pesos</button>`;
    else $('blocker').textContent = why;
    const ev = LR.ev(g, jackpotOf(g) || 0);
    $('evNote').innerHTML = `At today's ${g.minJackpot ? 'jackpot' : 'prizes'}, each ${money(g.price, 0)} play wins back about <b>${money(ev.evNet)}</b> on average, after tax and prize sharing. The rest stays with the operator.`;
  }

  function renderPrizes() {
    const g = game(), ev = LR.ev(g, jackpotOf(g) || 0);
    $('prizeTable').innerHTML = `<table class="ptable"><thead><tr><th>Match</th><th>Prize</th><th>Chance per play</th></tr></thead><tbody>${ev.rows.map((r) => {
      const prize = r.shared ? (r.label.includes('Jackpot') ? 'Jackpot, shared' : 'about ' + money(r.gross, 0) + ' each') + (r.lambda ? ` <small>(${money(r.label.includes('Jackpot') ? jackpotOf(g) : g.kind === 'pick' ? (r.label.startsWith('5') ? g.prize5 : g.prize4) : 0, 0)} pool)</small>` : '') : money(r.gross, 0);
      return `<tr><td>${esc(r.label.replace(' · Jackpot', ''))}</td><td>${prize}</td><td>${oneIn(r.p)}</td></tr>`;
    }).join('')}</tbody></table>
    <p class="small muted">${g.kind === 'pick' ? 'Numbers match in any order. The 5- and 4-number pools are split among everyone who matches. ' : ''}Prizes above ₱10,000 are taxed 20%.${g.sampled ? ' 4D first prizes vary by draw; TAYA. samples from 33 published amounts.' : ''}</p>`;
  }

  function updateSlip() { renderTray(); renderCheckout(); }

  /* ---------------- buy & print ---------------- */
  function buy() {
    if (blocker()) return;
    const g = game(), c = cost(), s = App.s;
    const at = LR.nextDraw(g, App.now());
    const past = s.draws.filter((d) => d.game === g.id).length;
    const earlierPending = new Set(App.pendingFor(g.id).filter((t) => t.drawAt < at).map((t) => t.drawAt)).size;
    const samePending = App.pendingFor(g.id).find((t) => t.drawAt === at);
    const nums = g.kind === 'pick' ? chosen.slice().sort((a, b) => a - b) : chosen.slice();
    const t = {
      id: LR.uid(), game: g.id, nums, cost: c, mult: g.kind === 'digit' ? mult : 1, combos: g.kind === 'pick' ? choose(nums.length, 6) : 1,
      qp, status: 'pending', date: App.now(), drawAt: at, drawNo: samePending ? samePending.drawNo : past + earlierPending + 1,
    };
    s.balance = Math.round((s.balance - c) * 100) / 100;
    s.spent = Math.round((s.spent + c) * 100) / 100;
    s.tickets.push(t);
    s.ledger.push({ k: 'buy', amt: c, game: g.id, id: t.id });
    App.save();
    lastBought = t;
    chosen = g.kind === 'digit' ? new Array(g.count).fill(null) : [];
    qp = false; digitPos = 0;
    renderAll();
    App.refresh();
    showPrint(t);
  }

  async function showPrint(t) {
    const d = $('printDialog'), paper = $('printPaper');
    paper.innerHTML = '<p class="printing">Printing…</p>';
    $('printSum').textContent = `${GAME[t.game].name} · ${money(t.cost)} · draw ${fmtFull(t.drawAt)}`;
    App.openDialog(d);
    const blob = await LR.ticketBlob(t, { pad: 0 }); // carries claim data, so saving this preview also works
    const img = new Image();
    img.alt = `Virtual ticket for ${GAME[t.game].name}: ${t.nums.join(', ')}. Reference ${LR.ticketRef(t)}.`;
    img.src = URL.createObjectURL(blob);
    img.className = App.reducedMotion() ? '' : 'feed';
    paper.replaceChildren(img);
    LR.sound.print();
  }

  /* ---------------- draw stage ---------------- */
  function machineHTML(g) {
    // --rx/--ry: resting pile at the bottom of the drum; --dx/--dy: tumbling orbit
    const ball = (i, cls, n = 16) => { const row = Math.floor(i / 6), col = i % 6;
      return `<span class="mb ${cls}" style="--rx:${((col - 2.5) * 21 + (row % 2) * 10).toFixed(0)}px;--ry:${(54 - row * 17).toFixed(0)}px;--dx:${(Math.sin(i * 2.4) * 58).toFixed(0)}px;--dy:${(Math.cos(i * 1.7) * 52).toFixed(0)}px;--t:${(0.55 + (i % 5) * 0.11).toFixed(2)}s;--d:${(-(i % 7) * 0.13).toFixed(2)}s"></span>`; };
    if (g.kind === 'pick') return `<div class="drum"><div class="drum-inner">${Array.from({ length: 16 }, (_, i) => ball(i, 'b' + (i % 6))).join('')}</div><div class="glare"></div></div><div class="neck"></div><div class="base"><span>${esc(g.short)}</span></div>`;
    return `<div class="minis">${Array.from({ length: g.count }, (_, k) => `<div class="mini"><div class="drum small"><div class="drum-inner">${Array.from({ length: 8 }, (_, i) => ball(i + k * 3, 'bd')).join('')}</div><div class="glare"></div></div><div class="neck small"></div><span class="mini-label">${k + 1}</span></div>`).join('')}</div>`;
  }

  function currentBatch(gid) {
    const pend = App.pendingFor(gid);
    if (!pend.length) return { at: LR.nextDraw(GAME[gid], App.now()), batch: [] };
    const at = Math.min(...pend.map((t) => t.drawAt));
    return { at, batch: pend.filter((t) => t.drawAt === at) };
  }

  function renderStage() {
    const g = game(), { at, batch } = currentBatch(g.id);
    setVar($('stage'), g);
    $('stageTitle').innerHTML = `${LR.badge(g, 40)}<div><b>${esc(g.name)} draw</b><span>${esc(fmtFull(at))}${g.minJackpot ? ' · jackpot ' + moneyW(jackpotOf(g)) : ''}</span></div>`;
    if (!busy) {
      $('machine').className = 'machine ' + g.kind;
      $('machine').innerHTML = machineHTML(g);
      const last = report && report.game === g.id ? null : [...App.s.draws].reverse().find((d) => d.game === g.id);
      const shown = report && report.game === g.id ? report.out.result : null;
      $('resultTray').innerHTML = Array.from({ length: g.count }, (_, i) => {
        const n = shown ? shown[i] : last ? last.result[i] : null;
        return `<span class="slot ${n != null && !shown ? 'faded' : ''}">${n != null ? App.ball(g, n, { size: 'lg' }) : ''}</span>`;
      }).join('');
      $('resultTray').dataset.caption = shown ? 'This draw' : last ? 'Previous draw, ' + fmtShort(last.at) : 'No draws yet';
    }
    const c = batch.reduce((a, t) => a + t.cost, 0);
    $('stageInfo').innerHTML = busy ? 'Drawing… the result was fixed the moment you pressed start.'
      : batch.length ? `Your tickets in this draw: <b>${batch.length}</b> · ${money(c)}`
      : report && report.game === g.id ? `Draw finished. The next ${esc(g.name)} draw is ${esc(fmtShort(at))}.`
      : 'You have no tickets in this draw. Buy one on the playslip to run it.';
    $('runDraw').disabled = busy || !batch.length;
    $('runDraw').textContent = busy ? 'Drawing…' : 'Start the draw';
    const waiting = GAMES.filter((x) => x.id !== g.id && App.pendingFor(x.id).length);
    $('waiting').innerHTML = waiting.length ? `<span>Also waiting:</span> ${waiting.map((x) => `<button type="button" class="wchip" data-game="${x.id}" style="--game:${x.color}">${esc(x.name)} <b>${App.pendingFor(x.id).length}</b></button>`).join('')}` : '';
    if (!busy && !(report && report.game === g.id)) renderPreDraw(batch);
  }

  function ticketRow(g, t, drawn, live) {
    const v = drawn ? App.verdict(t) : null;
    const plays = t.combos > 1 ? ` · system ${t.nums.length}, ${t.combos} lines` : t.mult > 1 ? ` · ×${t.mult}` : '';
    const prize = drawn ? (t.prize > 0 ? `<b>${money(t.prize)}</b>${t.tax ? ` <small>after ${money(t.tax)} tax</small>` : ''}` : '<b>₱0</b>') : '';
    const net = drawn ? (t.prize || 0) - t.cost : 0;
    const what = drawn ? (g.kind === 'pick' ? (t.lines && t.lines.length ? t.lines.map((l) => `${l.n > 1 ? l.n + ' × ' : ''}${esc(l.label.replace(' · Jackpot', ' (jackpot)'))}`).join(', ') : `${t.matches} of 6 matched`) : t.lines && t.lines.length ? esc(t.lines[0].label) : 'No match') : '';
    return `<div class="trow ${v ? v.cls : ''}" data-tid="${t.id}">
      <div class="trow-balls">${App.balls(g, t.nums, drawn && !live ? drawn : null, 'sm')}</div>
      <div class="trow-meta"><span>${money(t.cost)}${plays}${t.qp ? ' · Lucky Pick' : ''}</span>${drawn ? `<span class="what">${what}</span>` : ''}</div>
      ${drawn ? `<div class="trow-money"><span>Prize ${prize}</span><span class="net ${net < 0 ? 'neg' : net > 0 ? 'pos' : ''}">${net > 0 ? '+' : ''}${money(net)}</span></div>` : ''}
      ${drawn && t.status === 'winning' ? `<button type="button" class="btn small" data-collect="${t.id}">Claim prize</button>` : ''}
    </div>`;
  }

  function renderPreDraw(batch) {
    const g = game();
    $('outcome').innerHTML = batch.length ? `<div class="pre"><h3>Your tickets in this draw</h3>${batch.map((t) => ticketRow(g, t, null)).join('')}</div>` : '';
  }

  function lightMatches(g, drawnSoFar) {
    document.querySelectorAll('#outcome .trow').forEach((row) => {
      const t = App.s.tickets.find((x) => x.id === row.dataset.tid);
      if (!t) return;
      row.querySelectorAll('.ball').forEach((b, i) => {
        const n = t.nums[i];
        const hit = g.kind === 'pick' ? drawnSoFar.includes(n) : drawnSoFar.length > i && drawnSoFar[i] === n;
        b.classList.toggle('hit', hit);
        if (g.kind === 'digit' && drawnSoFar.length > i && !hit) b.classList.add('miss');
      });
    });
  }

  const wait = (ms) => new Promise((r) => { if (skip) return r(); const id = setTimeout(r, ms); const iv = setInterval(() => { if (skip) { clearTimeout(id); clearInterval(iv); r(); } }, 40); setTimeout(() => clearInterval(iv), ms + 50); });

  async function runDraw() {
    if (busy) return;
    const g = game(), { at, batch } = currentBatch(g.id);
    if (!batch.length) return;
    const s = App.s;
    const out = LR.resolve(g, g.minJackpot ? s.jackpots[g.id] : 0, batch, LR.rng);
    const drawId = LR.uid(), no = s.draws.filter((d) => d.game === g.id).length + 1;
    for (const t of batch) {
      const o = out.outcomes[t.id];
      Object.assign(t, { drawId, drawNo: no, result: out.result, matches: o.m, lines: o.lines, gross: o.gross, tax: o.tax, prize: o.net, status: o.net > 0 ? 'winning' : 'lost' });
      if (o.net > 0) s.ledger.push({ k: 'prize', amt: o.net, game: g.id, id: t.id });
    }
    s.draws.push({ id: drawId, game: g.id, no, result: out.result, at, jackpot: out.jackpot, jackpotWon: out.jackpotWon, tiers: out.tiers });
    if (g.minJackpot) s.jackpots[g.id] = out.nextJackpot;
    s.clock = Math.max(s.clock, at + 60000);
    App.save(); // the result is fixed before any animation plays

    busy = true; skip = false; report = null;
    renderStage();
    renderPreDraw(batch);
    $('skipBtn').hidden = false;
    $('runDraw').disabled = true;
    const anim = !App.reducedMotion();
    const slots = [...$('resultTray').querySelectorAll('.slot')];
    slots.forEach((sl) => { sl.innerHTML = ''; sl.classList.remove('faded'); });
    $('resultTray').dataset.caption = 'Drawing…';
    const mach = $('machine');
    if (anim) { mach.classList.add('spinning'); LR.sound.rumble(); }
    await wait(anim ? 1400 : 0);
    const minis = mach.querySelectorAll('.mini');
    for (let i = 0; i < out.result.length; i++) {
      if (anim && minis[i]) minis[i].classList.add('active');
      await wait(anim ? (g.kind === 'pick' ? 900 : 1000) : 0);
      slots[i].innerHTML = App.ball(g, out.result[i], { size: 'lg' });
      if (anim && !skip) { slots[i].firstChild.classList.add('drop'); LR.sound.ball(); }
      if (minis[i]) { minis[i].classList.remove('active'); minis[i].classList.add('done'); }
      lightMatches(g, out.result.slice(0, i + 1));
    }
    mach.classList.remove('spinning');
    LR.sound.stopRumble();
    // Outcome sound. The fanfare plays only when this draw paid back more than it cost,
    // so a ₱20 prize on a ₱25 ticket doesn't sound like a win.
    const drawWon = batch.reduce((a, t) => a + (t.prize || 0), 0);
    const drawCost = batch.reduce((a, t) => a + t.cost, 0);
    if (drawWon > drawCost) LR.sound.win();
    else if (drawWon > 0) LR.sound.smallWin();
    else LR.sound.lose();
    busy = false;
    $('skipBtn').hidden = true;
    report = { game: g.id, at, out, ids: batch.map((t) => t.id), drawId };
    App.refresh();
    renderOutcome();
    $('outcome').querySelector('.verdict') && $('outcome').querySelector('.verdict').focus({ preventScroll: true });
  }

  /* EDIT: the result headline after a draw (won / small win / no prize). */
  function renderOutcome() {
    if (!report || report.game !== App.game) return;
    const g = GAME[report.game], out = report.out;
    const mine = App.s.tickets.filter((t) => report.ids.includes(t.id));
    const spent = mine.reduce((a, t) => a + t.cost, 0), won = mine.reduce((a, t) => a + (t.prize || 0), 0), net = won - spent;
    const st = App.stats();
    let head, cls;
    if (won === 0) { cls = 'lost'; head = `No prize this draw. You spent ${money(spent)}.`; }
    else if (net < 0) { cls = 'small'; head = `You won ${money(won)}, but this draw cost you ${money(spent)}. Net ${money(net)}.`; }
    else { cls = 'won'; head = `You won ${money(won)}. Net ${money(net).replace('₱', '+₱')} for this draw.`; }
    const near = g.kind === 'pick' && mine.some((t) => t.matches >= 4 && t.matches < 6);
    const roll = g.minJackpot ? (out.jackpotWon ? `The ${moneyW(out.jackpot)} jackpot was won and resets to ${moneyW(g.minJackpot)}.` : `Nobody hit the jackpot. It rolls over to about ${moneyW(out.nextJackpot)}.`) : '';
    const winning = mine.filter((t) => t.status === 'winning');
    $('outcome').innerHTML = `<div class="verdict ${cls}" tabindex="-1"><p>${head}</p>${winning.length > 1 ? `<button type="button" class="btn small" data-collect-all>Claim all ${money(winning.reduce((a, t) => a + t.prize, 0))}</button>` : ''}</div>
      ${mine.map((t) => ticketRow(g, t, out.result)).join('')}
      <div class="session-line ${st.net < 0 ? 'neg' : st.net > 0 ? 'pos' : ''}">Whole session so far: spent ${money(st.spent)}, won ${money(st.won)}. <b>${st.net < 0 ? "You're down " + money(-st.net) : st.net > 0 ? "You're up " + money(st.net) : "You're even"}</b>. <a href="#money">See my money</a></div>
      ${near ? '<p class="small muted">Matching 4 or 5 can feel close. It says nothing about the next draw.</p>' : ''}
      <details class="tiers"><summary>Everyone's results in this draw</summary>
        <table class="ptable"><thead><tr><th>Category</th><th>Winners</th><th>Prize each</th></tr></thead><tbody>${out.tiers.map((x) => `<tr><td>${esc(x.label)}</td><td>${int(x.winners)}</td><td>${x.winners ? moneyW(x.each) + (x.fixed ? ' (fixed)' : '') : '—'}</td></tr>`).join('')}</tbody></table>
        <p class="small muted">${roll} Winner counts include you and simulated players; they are modelled estimates.</p></details>`;
  }

  function collect(id) {
    const t = App.s.tickets.find((x) => x.id === id);
    if (!t || t.status !== 'winning') return 0;
    t.status = 'claimed'; t.claimedAt = App.now();
    App.s.balance = Math.round((App.s.balance + t.prize) * 100) / 100;
    App.s.paid = Math.round((App.s.paid + t.prize) * 100) / 100;
    return t.prize;
  }
  /* Pays out tickets that have already been presented (verified in js/claim.js).
     Buttons call App.collect(), which opens the claim window first. */
  App.payOut = function (ids) {
    const total = ids.reduce((a, id) => a + collect(id), 0);
    if (!total) return;
    App.save();
    App.toast(`${money(total)} added to your virtual wallet.`);
    App.refresh(true);
  };

  /* ---------------- recent results ---------------- */
  function renderRecent() {
    const last = [...App.s.draws].reverse().slice(0, 8);
    $('recent').innerHTML = last.length ? last.map((d) => {
      const g = GAME[d.game];
      return `<div class="rcard" style="--game:${g.color}">${LR.badge(g, 30)}<div><b>${esc(g.name)}</b><small>${esc(fmtShort(d.at))}</small><div class="ballrow">${d.result.map((n) => App.ball(g, n, { size: 'xs' })).join('')}</div></div></div>`;
    }).join('') : '<p class="empty">Results appear here after your first draw.</p>';
  }

  function renderAll() {
    renderRail(); renderSlipHead(); renderPlayType(); renderBoard(); renderTray(); renderCheckout(); renderPrizes(); renderStage(); renderRecent();
    if (report && report.game === App.game && !busy) renderOutcome();
  }

  /* ---------------- events ---------------- */
  function init() {
    if (game().kind === 'digit') chosen = new Array(game().count).fill(null);
    $('rail').addEventListener('click', (e) => { const b = e.target.closest('[data-game]'); if (b) selectGame(b.dataset.game); });
    $('rail').addEventListener('keydown', (e) => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      const i = GAMES.findIndex((x) => x.id === App.game), d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
      selectGame(GAMES[(i + d + GAMES.length) % GAMES.length].id, true);
    });
    $('waiting').addEventListener('click', (e) => { const b = e.target.closest('[data-game]'); if (b) selectGame(b.dataset.game); });
    $('playType').addEventListener('click', (e) => {
      const s = e.target.closest('[data-sys]'), m = e.target.closest('[data-mult]');
      if (s) { sysK = +s.dataset.sys; if (chosen.length > sysK) chosen = chosen.slice(0, sysK); qp = false; renderPlayType(); renderBoard(); updateSlip(); }
      if (m) { mult = +m.dataset.mult; renderPlayType(); updateSlip(); }
    });
    $('board').addEventListener('click', (e) => {
      const g = game();
      const nb = e.target.closest('.num'), pb = e.target.closest('.dpos'), kb = e.target.closest('.key');
      if (nb) {
        const n = +nb.dataset.n;
        if (chosen.includes(n)) chosen = chosen.filter((x) => x !== n);
        else if (chosen.length < sysK) chosen.push(n);
        else { App.toast(`You've already picked ${sysK}. Tap one of them to remove it.`); return; }
        qp = false; LR.sound.tick();
        nb.classList.toggle('on', chosen.includes(n)); nb.setAttribute('aria-pressed', String(chosen.includes(n)));
        updateSlip();
      } else if (pb) { digitPos = +pb.dataset.pos; renderBoard(); }
      else if (kb) {
        chosen[digitPos] = +kb.dataset.key; qp = false; LR.sound.tick();
        const nextEmpty = chosen.findIndex((x, i) => x == null && i > digitPos);
        digitPos = nextEmpty >= 0 ? nextEmpty : Math.min(g.count - 1, digitPos + 1);
        renderBoard(); updateSlip();
        const k = document.querySelector(`#board .key[data-key="${chosen[digitPos] == null ? g.lo : chosen[digitPos]}"]`); k && k.focus();
      }
    });
    $('lucky').addEventListener('click', () => {
      const g = game();
      if (g.kind === 'pick') {
        const pool = Array.from({ length: g.pool }, (_, i) => i + 1); chosen = [];
        for (let i = 0; i < sysK; i++) { const j = i + LR.rng.int(pool.length - i); [pool[i], pool[j]] = [pool[j], pool[i]]; chosen.push(pool[i]); }
      } else chosen = Array.from({ length: g.count }, () => g.lo + LR.rng.int(g.hi - g.lo + 1));
      qp = true; digitPos = 0; renderBoard(); updateSlip();
      if (!App.reducedMotion()) $('tray').classList.remove('pop'), void $('tray').offsetWidth, $('tray').classList.add('pop');
    });
    $('clear').addEventListener('click', () => { chosen = game().kind === 'digit' ? new Array(game().count).fill(null) : []; qp = false; digitPos = 0; renderBoard(); updateSlip(); });
    $('buy').addEventListener('click', buy);
    $('runDraw').addEventListener('click', runDraw);
    $('skipBtn').addEventListener('click', () => { skip = true; });
    $('outcome').addEventListener('click', (e) => {
      const c = e.target.closest('[data-collect]'), all = e.target.closest('[data-collect-all]');
      if (c) App.collect([c.dataset.collect]);
      if (all && report) App.collect(report.ids);
    });
    $('printDownload').addEventListener('click', () => lastBought && LR.downloadTicket(lastBought));
    // "Buy another ticket": close the printer and return to the playslip. Tickets wait for their draw.
    $('printAnother').addEventListener('click', () => {
      App.closeDialog($('printDialog'));
      $('slip').scrollIntoView({ behavior: App.reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      setTimeout(() => { const f = document.querySelector('#board .num, #board .key'); f && f.focus({ preventScroll: true }); }, 300);
    });
    $('printGoDraw').addEventListener('click', () => {
      App.closeDialog($('printDialog'));
      $('stage').scrollIntoView({ behavior: App.reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      setTimeout(() => $('runDraw').focus({ preventScroll: true }), 300);
    });
    $('soundBtn').addEventListener('click', () => {
      App.s.prefs.sound = !App.s.prefs.sound; LR.sound.set(App.s.prefs.sound); App.save(); App.syncSound();
      if (App.s.prefs.sound) LR.sound.tick();
    });
  }

  App.selectGame = selectGame;
  App.isDrawing = () => busy;
  App.views.home = { init, render: renderAll };
})();
