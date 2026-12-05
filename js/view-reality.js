/* Reality check */
(function () {
  'use strict';
  const { $, esc, money, moneyW, int, words, oneIn, pct, pad } = App;
  const { GAMES, GAME, choose } = LR;
  const EDSA_KM = 23.8, TICKET_CM = 8;
  let gid = 'ultra', hotMode = 'mine', hotCounts = null, hotDraws = 0;

  const g = () => GAME[gid];
  const compactW = (v) => (v >= 1e6 ? '₱' + int(v / 1e6) + ' million' : moneyW(v));
  const priceWord = (x) => money(x.price, 0);

  function renderChips() {
    $('rGames').innerHTML = GAMES.map((x) => `<button type="button" class="chip game ${x.id === gid ? 'on' : ''}" role="radio" aria-checked="${x.id === gid}" data-g="${x.id}" style="--game:${x.color}">${LR.badge(x, 22)}<span>${esc(x.short === x.word ? x.name : x.short)}</span></button>`).join('');
  }

  function renderHero() {
    const x = g(), N = LR.jackpotOdds(x), topName = x.minJackpot ? 'jackpot' : 'top prize';
    const km = (N * TICKET_CM) / 100000, buyAll = N * x.price, prize = x.minJackpot || x.fixed || 10000;
    const yrs = N / (3 * 52);
    const analog = [];
    if (km >= EDSA_KM / 4) analog.push(`Print every combination on its own ${TICKET_CM} cm ticket and lay them end to end: the line runs <b>${int(km)} km</b>, ${km >= EDSA_KM * 1.5 ? `about <b>${int(km / EDSA_KM)} times the length of EDSA</b>` : 'roughly the length of EDSA'}.`);
    else analog.push(`Every possible result printed on ${TICKET_CM} cm tickets would make a line <b>${int(km * 1000)} metres</b> long, and only one ticket in it wins.`);
    analog.push(`Buying every combination once would cost <b>${moneyW(buyAll)}</b>${x.minJackpot ? `, about ${(buyAll / prize).toFixed(1)} times the minimum jackpot` : `, to win <b>${moneyW(prize)}</b>`}.`);
    analog.push(yrs >= 1 ? `Playing 3 tickets every week, you would wait about <b>${int(yrs)} years</b> on average for one ${topName}.` : `Playing 3 tickets a week, the average wait for one ${topName} is about <b>${int(N / 3)} weeks</b>.`);
    const field = Math.min(N, 10000);
    $('rHero').innerHTML = `<div class="rh-text" style="--game:${x.color}">
        <p class="rh-kicker">${LR.badge(x, 34)} ${esc(x.name)}, one ${priceWord(x)} play</p>
        <p class="rh-odds">1 in ${int(N)}</p>
        <p class="rh-lead">There are ${int(N)} possible ${x.kind === 'pick' ? 'combinations' : 'results'}. Exactly one of them wins the ${topName}.</p>
        <ul class="rh-list">${analog.map((a) => `<li>${a}</li>`).join('')}</ul>
      </div>
      <figure class="dots"><canvas id="dotField" aria-label="${field.toLocaleString()} dots, one highlighted"></canvas>
        <figcaption>${N > 10000 ? `${int(10000)} dots, one gold. Showing every ${esc(x.name)} combination would take <b>${int(Math.ceil(N / 10000))}</b> fields like this.` : `${int(N)} dots, one for each possible result. One is gold.`}</figcaption></figure>`;
    drawDots(field, x);
  }

  function drawDots(n, x) {
    const cv = $('dotField'); if (!cv) return;
    const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
    const cssW = Math.min(cv.parentElement.clientWidth || 320, 360), cell = cssW / cols, cssH = cell * rows;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cssW * dpr; cv.height = cssH * dpr; cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    c.fillStyle = '#6A7BC0';
    const r = Math.max(0.6, cell * 0.36);
    const win = LR.rng.int(n);
    for (let i = 0; i < n; i++) { if (i === win) continue; c.beginPath(); c.arc((i % cols + 0.5) * cell, (Math.floor(i / cols) + 0.5) * cell, r, 0, 6.283); c.fill(); }
    const wx = (win % cols + 0.5) * cell, wy = (Math.floor(win / cols) + 0.5) * cell;
    c.fillStyle = '#F4B41A'; c.strokeStyle = '#13216B'; c.lineWidth = 1.2;
    c.beginPath(); c.arc(wx, wy, Math.max(3, r * 1.6), 0, 6.283); c.fill(); c.stroke();
  }

  function renderWhere() {
    const x = g(), ev = LR.evLong(x);
    const parts = ev.rows.map((r) => ({ label: r.label.replace(' · Jackpot', ' (jackpot)'), v: (r.p * r.net / x.price) * 100 })).filter((p) => p.v > 0.005);
    const back = parts.reduce((a, p) => a + p.v, 0);
    const shades = ['#0D3A8C', '#1B57C4', '#3F7FE0', '#78A6EC', '#A9C6F2'];
    $('rWhere').innerHTML = `<div class="where">
      <div class="stack tall" role="img" aria-label="Of ₱100, about ₱${back.toFixed(0)} returns as prizes and ₱${(100 - back).toFixed(0)} does not">
        ${parts.map((p, i) => `<span style="flex:${p.v};background:${shades[i % shades.length]}" title="${esc(p.label)}: ₱${p.v.toFixed(2)}"></span>`).join('')}
        <span class="kept" style="flex:${100 - back}"><b>₱${(100 - back).toFixed(0)}</b> not paid back</span></div>
      <p class="where-line">Spend ₱100 on ${esc(x.name)} and, averaged over many draws, about <b>₱${back.toFixed(2)}</b> comes back as prizes after tax and sharing. The other ₱${(100 - back).toFixed(2)} goes to the operator's costs, charity funds, agents and taxes.</p>
      <ul class="stack-key">${parts.map((p, i) => `<li><i style="background:${shades[i % shades.length]}"></i>${esc(p.label)}<b>₱${p.v.toFixed(2)}</b></li>`).join('')}<li><i style="background:#D3D9E6"></i>Not paid back<b>₱${(100 - back).toFixed(2)}</b></li></ul>
      ${x.minJackpot ? `<p class="small muted">The jackpot share is a long-run average: jackpots start at ${moneyW(x.minJackpot)} and grow with every draw nobody wins, so the average jackpot actually paid out is about ${compactW(ev.rows[0].avgJackpot)}. Almost all of that goes to one or two people in millions; for everyone else, what comes back is mostly the smaller prizes.</p>` : ''}</div>`;
  }

  /* ---------- habit ---------- */
  function habitNumbers() {
    const x = g(), w = +$('hw').value, y = +$('hy').value;
    const n = w * 52 * y, ev = LR.evLong(x), p = LR.topProb(x);
    return { x, w, y, n, spend: n * x.price, back: n * x.price * ev.rtp, pTop: LR.atLeastOne(p, n), n50: Math.log(0.5) / Math.log1p(-p), weekly: w * x.price };
  }
  function renderHabit() {
    const h = habitNumbers(), rate = App.s.prefs.saveRate / 100;
    $('hwOut').textContent = h.w; $('hyOut').textContent = h.y;
    $('hw').setAttribute('aria-valuetext', h.w + ' tickets a week'); $('hy').setAttribute('aria-valuetext', h.y + ' years');
    const fv = LR.savings(h.weekly, h.y * 52, rate);
    const topName = h.x.minJackpot ? 'jackpot' : 'top prize';
    const pText = h.pTop >= 0.5 ? `${pct(h.pTop)}` : `about 1 in ${int(1 / h.pTop)}`;
    $('habitStats').innerHTML = `
      <div class="hs main"><small>You would spend</small><b>${money(h.spend, 0)}</b><span>${int(h.n)} tickets at ${money(h.x.price, 0)}</span></div>
      <div class="hs"><small>Expected to come back</small><b>${money(h.back, 0)}</b><span>leaving you about <b class="neg">${money(h.back - h.spend, 0)}</b></span></div>
      <div class="hs"><small>Chance of at least one ${topName}</small><b>${pText}</b><span>${h.pTop < 0.5 ? `For a coin-flip chance you'd need about ${int(h.n50)} tickets, or ${int(h.n50 / (52 * h.w))} years at this pace.` : 'This game has a small top prize, which is why it can be won often.'}</span></div>
      <div class="hs save"><small>Saved instead at ${App.s.prefs.saveRate}% a year</small><b>${money(fv, 0)}</b><span>putting ${money(h.weekly, 0)} aside every week</span></div>`;
  }
  function renderMC() {
    const h = habitNumbers();
    const res = LR.lifetimeMC(h.x, h.n, 1000, LR.seededRng((Math.random() * 2 ** 32) >>> 0));
    const ahead = res.nets.filter((v) => v > 0).length;
    const sorted = res.nets.slice().sort((a, b) => a - b), median = sorted[500];
    LR.histogram($('mcChart'), res.nets, { expected: res.expected, label: `${ahead} of 1,000 simulated people ended ahead. Median result ${money(median, 0)}.` });
    $('mcNote').innerHTML = `<b>${ahead === 0 ? 'None' : int(ahead)} of 1,000</b> ended ahead${ahead ? '' : ''}. The typical person ended at <b>${money(median, 0)}</b>. Each person's wins are drawn at random from the real odds; every win pays that tier's long-run average prize, so shared-prize swings are smoothed out. Run it again for a different 1,000.`;
  }

  function renderCompare() {
    const rows = GAMES.map((x) => { const ev = LR.evLong(x); return { x, ev, any: ev.rows.reduce((a, r) => a + r.p, 0) }; });
    $('rCompare').innerHTML = `<div class="compare" role="table" aria-label="Game comparison">
      <div class="cmp-row head" role="row"><span role="columnheader">Game</span><span role="columnheader">Ticket</span><span role="columnheader">Top prize odds</span><span role="columnheader">Any prize</span><span role="columnheader">Back per ₱100 (average)</span></div>
      ${rows.map(({ x, ev, any }) => `<div class="cmp-row ${x.id === gid ? 'on' : ''}" role="row" style="--game:${x.color}">
        <span role="cell" class="cmp-game">${LR.badge(x, 26)}${esc(x.name)}</span>
        <span role="cell">${money(x.price, 0)}</span>
        <span role="cell">1 in ${words(LR.jackpotOdds(x))}</span>
        <span role="cell">${oneIn(any)}</span>
        <span role="cell" class="cmp-bar"><i style="width:${ev.rtp * 100}%"></i><b>₱${(ev.rtp * 100).toFixed(0)}</b></span></div>`).join('')}</div>
      <p class="small muted">Long-run averages, counting jackpots that grow between wins, with TAYA.'s estimated number of players. No game returns more than it takes in.</p>`;
  }

  /* ---------- hot & cold ---------- */
  function renderHot() {
    const x = g(), size = x.kind === 'pick' ? x.pool : x.hi - x.lo + 1;
    const label = (i) => (x.kind === 'pick' ? pad(i) : String(x.lo + i - 1).padStart(x.id === '2d' ? 2 : 1, '0'));
    $('rHotIntro').textContent = x.kind === 'pick'
      ? `How often each ${x.short} number has come up. People call frequent ones "hot" and rare ones "cold". Every draw, every number has the same 6 in ${x.pool} chance.`
      : `How often each ${x.id === '2d' ? 'number' : 'digit'} has come up across all positions. Every position is drawn fresh each time.`;
    let counts, draws;
    if (hotMode === 'mine' || !hotCounts || hotCounts.length !== size) {
      hotMode = 'mine';
      const ds = App.s.draws.filter((d) => d.game === x.id);
      counts = new Array(size).fill(0);
      ds.forEach((d) => d.result.forEach((n) => counts[x.kind === 'pick' ? n - 1 : n - x.lo]++));
      draws = ds.length;
    } else { counts = hotCounts; draws = hotDraws; }
    const expected = (draws * x.count) / size;
    if (!draws) { $('rHot').innerHTML = `<p class="empty">You have no ${esc(x.name)} draws yet. Use the buttons above to draw 100 or 10,000 times instantly; nothing is bought and nothing is saved.</p>`; $('rHotNote').textContent = ''; return; }
    LR.freqChart($('rHot'), counts, expected, label);
    const mx = Math.max(...counts), mn = Math.min(...counts);
    const spread = expected ? ((mx - mn) / expected) * 100 : 0;
    const who = hotMode === 'mine' ? `Your ${int(draws)} simulated draw${draws === 1 ? '' : 's'}` : `${int(draws)} instant practice draws (not saved)`;
    $('rHotNote').innerHTML = draws < 20
      ? `${who}: with so few draws, most numbers simply haven't had a turn yet. Try "Draw 10,000 times" to see what happens over the long run.`
      : `${who}: the "hottest" came up ${int(mx)} times and the "coldest" ${int(mn)}, a gap of ${spread.toFixed(0)}% of the expected count. ${draws < 1000 ? 'Gaps like this are what pure chance looks like over a few hundred draws.' : 'With thousands of draws the bars level out, because no number is favoured.'} The next draw doesn't know any of this.`;
  }
  function practice(n) {
    const x = g(), size = x.kind === 'pick' ? x.pool : x.hi - x.lo + 1, rng = LR.seededRng((Math.random() * 2 ** 32) >>> 0);
    const counts = new Array(size).fill(0);
    for (let i = 0; i < n; i++) LR.drawNumbers(x, rng).forEach((v) => counts[x.kind === 'pick' ? v - 1 : v - x.lo]++);
    hotCounts = counts; hotDraws = n; hotMode = 'practice'; renderHot();
  }

  /* "How TAYA. works out these numbers" section */
  function renderDeep() {
    const pickRows = GAMES.filter((x) => x.kind === 'pick');
    $('deepBody').innerHTML = `
      <h3>The rules TAYA. follows</h3>
      <div class="tablewrap"><table class="ptable"><thead><tr><th>Game</th><th>Price</th><th>Minimum jackpot / top prize</th><th>5 / 4 / 3 numbers</th><th>Draws</th></tr></thead><tbody>
      ${GAMES.map((x) => `<tr><td>${esc(x.name)}</td><td>${money(x.price, 0)}</td><td>${x.minJackpot ? moneyW(x.minJackpot) : x.fixed ? moneyW(x.fixed) : 'Varies (₱10,000+)'}</td><td>${x.kind === 'pick' ? `${moneyW(x.prize5)} pool / ${moneyW(x.prize4)} pool / ${moneyW(x.prize3)}` : x.tiers ? `First/last 5: ${moneyW(x.tiers[5])}, 4: ${moneyW(x.tiers[4])}, 3: ${moneyW(x.tiers[3])}` : '—'}</td><td>${esc(LR.scheduleText(x))}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="small">Six-number games match in any order; digit games need exact order. Prizes above ₱10,000 are taxed 20%, applied to each prize separately. Winning tickets must be claimed within one year; players must be 18 or older.</p>
      <h3>The maths</h3>
      <ul class="math">
        <li><b>Jackpot odds.</b> Choosing 6 of ${pickRows.map((x) => x.pool).join(', ')} numbers gives C(n, 6) combinations: ${pickRows.map((x) => `${x.short}: ${int(choose(x.pool, 6))}`).join('; ')}.</li>
        <li><b>Partial matches.</b> P(exactly k of 6) = C(6, k) × C(n−6, 6−k) / C(n, 6).</li>
        <li><b>Shared prizes.</b> The number of other winners in a tier is modelled as Poisson(λ), λ = estimated plays × P(tier). Your expected share of a pool is the pool divided by (1 + other winners), averaged over that distribution, after per-prize tax.</li>
        <li><b>System play.</b> k numbers buy C(k, 6) lines. Each line is a normal ₱25 play, so the expected return per peso does not change.</li>
        <li><b>Long-run jackpot value.</b> A jackpot starts at its minimum and grows by about 23% of each draw's estimated sales until won. Averaged over many draws, the jackpot pays out (growth share × ticket price) + (minimum jackpot ÷ number of combinations) per play, before the 20% tax. This is the jackpot figure used for averages; the playslip shows the value at today's jackpot.</li>
        <li><b>Lifetime chance.</b> P(at least one top prize in n plays) = 1 − (1 − p)<sup>n</sup>.</li>
        <li><b>Savings comparison.</b> Weekly deposits, compounded weekly at the rate in Settings, no fees.</li>
      </ul>
      <h3>What is real and what is estimated</h3>
      <div class="tablewrap"><table class="ptable"><thead><tr><th>Item</th><th>Status</th></tr></thead><tbody>
        <tr><td>₱25 six-number play; minimum jackpots; 5- and 4-number pools; 3-number prizes</td><td>Official rules from 1 Feb 2026, as reported by GMA News and Philstar</td></tr>
        <tr><td>3D ₱4,500 and 2D ₱4,000 prizes; draw days and 2 PM / 5 PM / 9 PM times</td><td>Published results and draw schedule</td></tr>
        <tr><td>2D ticket price (₱12), 6D lower tiers, digit-game bet multipliers</td><td>Carried from the earlier version; not re-verified in this release</td></tr>
        <tr><td>Players per draw (600,000–860,000 for six-number games)</td><td>Estimate, back-calculated from published 3-number winner counts in February 2026 results</td></tr>
        <tr><td>Jackpot growth after a rollover (23% of estimated sales)</td><td>Estimate, back-calculated from published jackpot increases between draws</td></tr>
        <tr><td>6D rollover (₱50,000 a draw)</td><td>Estimate from published 6D jackpots</td></tr>
        <tr><td>4D first prize</td><td>Sampled from 33 published amounts; 4D lower tiers not modelled</td></tr>
        <tr><td>Rambolito, other bet types, advance draws, STL</td><td>Not modelled</td></tr>
        <tr><td>Draws</td><td>Random, using the browser's cryptographic random number generator. Never official results.</td></tr>
      </tbody></table></div>
      <h3>A cross-check, and its limits</h3>
      <p class="small">By law, 55% of lotto net receipts is set aside as a prize fund, and money left in it after a year (including unclaimed prizes) moves to the charity fund. TAYA.'s long-run model pays back about 34–40% of ticket sales in the six-number games, 45% in Swertres and 35% in EZ2. Part of the gap is expected, because the prize fund is an allocation, not a promise that every peso is paid out. Part may come from TAYA.'s estimates of players per draw and jackpot growth. Either way, every game returns well under what it takes in, and the conclusions on this page don't depend on the exact figure.</p>
      <p class="small muted">Sources: <a href="https://www.gmanetwork.com/news/topstories/nation/974780/lotto-ticket-prices-increased-to-25-starting-feb-1-prizes-bigger-pcso/story" rel="noopener" target="_blank">GMA News, Jan 2026</a> · <a href="https://www.philstar.com/nation/2026/02/01/2504865/higher-minimum-pcso-lotto-prizes-start-today" rel="noopener" target="_blank">Philstar, Feb 2026</a> · <a href="https://www.gmanetwork.com/news/lotto/" rel="noopener" target="_blank">GMA News published results</a> · <a href="https://www.philstar.com/headlines/2019/07/29/1938904/where-do-pcso-revenues-go" rel="noopener" target="_blank">Philstar on the 55/30/15 revenue split</a>. No live data is imported.</p>`;
  }

  function render() {
    renderChips(); renderHero(); renderWhere(); renderHabit(); renderMC(); renderCompare(); renderHot(); renderDeep();
  }

  function init() {
    $('rGames').addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (b) { gid = b.dataset.g; hotMode = 'mine'; render(); } });
    let deb;
    for (const id of ['hw', 'hy']) $(id).addEventListener('input', () => { renderHabit(); clearTimeout(deb); deb = setTimeout(renderMC, 220); });
    $('mcRun').addEventListener('click', renderMC);
    $('hot100').addEventListener('click', () => practice(100));
    $('hot10k').addEventListener('click', () => practice(10000));
    $('hotMine').addEventListener('click', () => { hotMode = 'mine'; renderHot(); });
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (App.active === 'reality') drawDots(Math.min(LR.jackpotOdds(g()), 10000), g()); }, 200); });
  }
  App.setRealityGame = (id) => { if (GAME[id]) gid = id; };
  App.views.reality = { init, render };
})();
