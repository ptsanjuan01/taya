/* Small SVG charts with hover tooltips */
(function (g) {
  'use strict';
  const LR = (g.LR = g.LR || {});
  /* EDIT: chart colours (checked for colour-blind contrast). */
  const C = { spent: '#C8402E', won: '#2364C8', topup: '#A87400', grid: '#DDE2EC', axis: '#5A6584', bar: '#8FA1C4', good: '#1B7F4E', ink: '#151B3B' };
  LR.CHART_COLORS = C;

  function niceStep(range, target = 5) {
    const raw = range / target, mag = Math.pow(10, Math.floor(Math.log10(raw || 1))), n = raw / mag;
    return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
  }
  function ticks(lo, hi, target = 5) {
    const st = niceStep(hi - lo, target), out = [];
    for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) out.push(Math.round(v * 1e6) / 1e6);
    return out;
  }
  const shortPeso = (v) => {
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    return s + '₱' + (a >= 1e6 ? +(a / 1e6).toFixed(1) + 'M' : a >= 1e3 ? +(a / 1e3).toFixed(a >= 1e4 ? 0 : 1) + 'K' : Math.round(a));
  };
  LR.shortPeso = shortPeso;

  function mountTooltip(box) {
    box.style.position = 'relative';
    let tip = box.querySelector('.tip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; box.append(tip); }
    return {
      show(html, x, y) {
        tip.innerHTML = html; tip.hidden = false;
        const bw = box.clientWidth, tw = tip.offsetWidth;
        tip.style.left = Math.max(4, Math.min(bw - tw - 4, x - tw / 2)) + 'px';
        tip.style.top = Math.max(0, y - tip.offsetHeight - 12) + 'px';
      },
      hide() { tip.hidden = true; },
    };
  }

  const widthOf = (box) => Math.max(340, Math.min(760, Math.round(box.clientWidth || 760)));

  /** Running totals over time, one line per series.
      points: [{ spent, won, topup, label }] starting at all zeros.
      EDIT: the three lines (name, colour, dashed or solid) are listed in SERIES. */
  LR.flowChart = function (box, points, money) {
    const SERIES = [
      { key: 'spent', name: 'Spent', legend: 'Total spent on tickets', color: C.spent, dash: '' },
      { key: 'won', name: 'Won', legend: 'Total prizes won (after tax)', color: C.won, dash: '' },
      { key: 'topup', name: 'Topped up', legend: 'Total virtual pesos topped up', color: C.topup, dash: '7 5' },
    ].filter((s) => s.key !== 'topup' || points.some((p) => p.topup > 0)); // hide the top-up line until there is one
    const Wd = widthOf(box), Ht = 300, L = 64, R = 104, T = 18, B = 40;
    const max = Math.max(1, ...points.map((p) => Math.max(...SERIES.map((s) => p[s.key]))));
    const yt = ticks(0, max * 1.05, 5), yMax = yt[yt.length - 1] || max;
    const n = points.length - 1;
    const x = (i) => L + (n ? (i * (Wd - L - R)) / n : 0), y = (v) => T + (1 - v / yMax) * (Ht - T - B);
    const step = (k) => points.map((p, i) => (i ? 'H' + x(i).toFixed(1) + ' V' : 'M' + x(0) + ' ') + y(p[k]).toFixed(1)).join(' ');
    const last = points[n];
    // End labels: sort by height and push apart so they never overlap.
    const labels = SERIES.map((s) => ({ s, y: y(last[s.key]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < labels.length; i++) labels[i].y = Math.max(labels[i].y, labels[i - 1].y + 16);
    box.innerHTML = `<svg viewBox="0 0 ${Wd} ${Ht}" class="chart" role="img" aria-label="Running totals. ${SERIES.map((s) => `${s.name} ${money(last[s.key])}`).join(', ')}.">
      ${yt.map((v) => `<line x1="${L}" x2="${Wd - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? C.axis : C.grid}" ${v === 0 ? 'stroke-width="1.5"' : ''}/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="axis">${shortPeso(v)}</text>`).join('')}
      <path d="${step('spent')} V${y(0)} H${x(0)} Z" fill="${C.spent}" fill-opacity=".07"/>
      ${SERIES.map((s) => `<path d="${step(s.key)}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`).join('')}
      ${SERIES.map((s) => `<circle cx="${x(n)}" cy="${y(last[s.key])}" r="4.5" fill="${s.color}" stroke="#fff" stroke-width="2"/>`).join('')}
      ${labels.map((l) => `<text x="${x(n) + 10}" y="${l.y + 4}" class="lbl" fill="${C.ink}">${l.s.name}</text>`).join('')}
      <text x="${L}" y="${Ht - 12}" class="axis">Start</text>
      <text x="${Wd - R}" y="${Ht - 12}" text-anchor="end" class="axis">Now · ${n} step${n === 1 ? '' : 's'}</text>
      <line class="cross" x1="0" x2="0" y1="${T}" y2="${Ht - B}" stroke="${C.axis}" stroke-dasharray="3 3" visibility="hidden"/>
      <rect class="hit" x="${L}" y="${T}" width="${Wd - L - R}" height="${Ht - T - B}" fill="transparent"/>
    </svg>
    <div class="legend">${SERIES.map((s) => `<span><i style="background:${s.color}"></i>${s.legend}${s.dash ? ' (dashed)' : ''}</span>`).join('')}</div>`;
    const svg = box.querySelector('svg'), cross = svg.querySelector('.cross'), tip = mountTooltip(box);
    const move = (ev) => {
      const r = svg.getBoundingClientRect(), sx = ((ev.clientX - r.left) / r.width) * Wd;
      const i = Math.max(0, Math.min(n, Math.round(((sx - L) / (Wd - L - R)) * n)));
      const p = points[i];
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
      const net = p.won - p.spent; // top-ups are not winnings, so they don't count toward up/down
      tip.show(`<b>${i === 0 ? 'Start' : p.label}</b><br>${SERIES.map((s) => `${s.name} ${money(p[s.key])}`).join('<br>')}<br><b class="${net < 0 ? 'neg' : 'pos'}">${net < 0 ? 'Down' : net > 0 ? 'Up' : 'Even at'} ${money(Math.abs(net))}</b>`, (x(i) / Wd) * r.width, (Math.min(...SERIES.map((s) => y(p[s.key]))) / Ht) * r.height);
    };
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerdown', move);
    svg.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); tip.hide(); });
  };

  /** Histogram of net results for simulated players. */
  LR.histogram = function (box, values, opts) {
    const Wd = widthOf(box), Ht = 250, L = 56, R = 20, T = 30, B = 46;
    const sorted = values.slice().sort((a, b) => a - b);
    let lo = Math.min(sorted[0], opts.expected);
    // Keep rare huge wins from squashing everyone else into one bar.
    let hi = Math.max(0, sorted[Math.floor(sorted.length * 0.97)]);
    hi = Math.max(hi, Math.abs(lo) * 0.25);
    const over = values.filter((v) => v > hi), best = sorted[sorted.length - 1];
    values = values.filter((v) => v <= hi);
    if (hi - lo < 1) { lo -= 1; hi += 1; }
    const bins = 36, bw = (hi - lo) / bins, counts = new Array(bins).fill(0);
    for (const v of values) counts[Math.min(bins - 1, Math.floor((v - lo) / bw))]++;
    const cMax = Math.max(...counts);
    const x = (v) => L + ((v - lo) / (hi - lo)) * (Wd - L - R), y = (c) => T + (1 - c / cMax) * (Ht - T - B);
    const xt = ticks(lo, hi, 5);
    const zeroX = x(0), expX = x(opts.expected);
    const nearEdge = Math.abs(zeroX - expX) < 90;
    box.innerHTML = `<svg viewBox="0 0 ${Wd} ${Ht}" class="chart" role="img" aria-label="${opts.label}">
      ${xt.map((v) => `<text x="${x(v)}" y="${Ht - B + 18}" text-anchor="middle" class="axis">${shortPeso(v)}</text>`).join('')}
      <line x1="${L}" x2="${Wd - R}" y1="${Ht - B}" y2="${Ht - B}" stroke="${C.axis}"/>
      ${counts.map((c, i) => {
        const x0 = x(lo + i * bw), x1 = x(lo + (i + 1) * bw), ahead = lo + (i + 0.5) * bw > 0;
        return c ? `<rect data-i="${i}" x="${x0 + 1}" y="${y(c)}" width="${Math.max(1, x1 - x0 - 2)}" height="${Ht - B - y(c)}" rx="2" fill="${ahead ? C.good : C.bar}"/>` : '';
      }).join('')}
      <line x1="${zeroX}" x2="${zeroX}" y1="${T - 8}" y2="${Ht - B}" stroke="${C.ink}" stroke-width="1.5"/>
      <text x="${zeroX}" y="${T - 14}" text-anchor="${nearEdge ? 'start' : 'middle'}" class="lbl">Break-even</text>
      <line x1="${expX}" x2="${expX}" y1="${T + 10}" y2="${Ht - B}" stroke="${C.spent}" stroke-width="1.5" stroke-dasharray="4 3"/>
      <text x="${expX}" y="${T + 4}" text-anchor="${nearEdge ? 'end' : 'middle'}" class="lbl" fill="${C.spent}">Average</text>
      <text x="${(L + Wd - R) / 2}" y="${Ht - 6}" text-anchor="middle" class="axis">Net result per person (prizes minus spending)</text>
      <rect class="hit" x="${L}" y="${T}" width="${Wd - L - R}" height="${Ht - T - B}" fill="transparent"/>
    </svg>${over.length ? `<p class="small muted">Not shown: ${over.length} ${over.length === 1 ? 'person' : 'people'} with a big win, off the right edge (largest ${shortPeso(best)}).</p>` : ''}`;
    const svg = box.querySelector('svg'), tip = mountTooltip(box);
    svg.addEventListener('pointermove', (ev) => {
      const r = svg.getBoundingClientRect(), sx = ((ev.clientX - r.left) / r.width) * Wd;
      const i = Math.floor(((sx - L) / (Wd - L - R)) * bins);
      if (i < 0 || i >= bins) return tip.hide();
      const a = lo + i * bw, b = a + bw;
      tip.show(`<b>${counts[i]} ${counts[i] === 1 ? 'person' : 'people'}</b><br>ended between ${shortPeso(a)} and ${shortPeso(b)}`, ((x(a) + x(b)) / 2 / Wd) * r.width, (y(counts[i] || 0) / Ht) * r.height);
    });
    svg.addEventListener('pointerleave', () => tip.hide());
  };

  /** Bars of how often each number was drawn, with the expected count. */
  LR.freqChart = function (box, counts, expected, pad) {
    const n = counts.length, Wd = widthOf(box), Ht = 220, L = 40, R = 10, T = 16, B = 30;
    const max = Math.max(1, expected * 1.15, ...counts);
    const bw = (Wd - L - R) / n, y = (v) => T + (1 - v / max) * (Ht - T - B);
    const yt = ticks(0, max, 4).filter((v) => Number.isInteger(v));
    box.innerHTML = `<svg viewBox="0 0 ${Wd} ${Ht}" class="chart" role="img" aria-label="How often each number was drawn">
      ${yt.map((v) => `<line x1="${L}" x2="${Wd - R}" y1="${y(v)}" y2="${y(v)}" stroke="${C.grid}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="axis">${Math.round(v)}</text>`).join('')}
      ${counts.map((c, i) => `<rect x="${L + i * bw + 1}" y="${y(c)}" width="${Math.max(1, bw - 2)}" height="${Ht - B - y(c)}" rx="1.5" fill="${C.bar}"/>`).join('')}
      ${counts.map((c, i) => (n <= (Wd < 600 ? 16 : 31) || i % (Wd < 600 ? 4 : 2) === 0 ? `<text x="${L + (i + 0.5) * bw}" y="${Ht - B + 14}" text-anchor="middle" class="axis tiny">${pad(i + 1)}</text>` : '')).join('')}
      <line x1="${L}" x2="${Wd - R}" y1="${y(expected)}" y2="${y(expected)}" stroke="${C.spent}" stroke-width="1.5" stroke-dasharray="5 4"/>
      <text x="${Wd - R}" y="${y(expected) - 6}" text-anchor="end" class="lbl" fill="${C.spent}">Expected if perfectly even</text>
      <rect class="hit" x="${L}" y="${T}" width="${Wd - L - R}" height="${Ht - T - B}" fill="transparent"/>
    </svg>`;
    const svg = box.querySelector('svg'), tip = mountTooltip(box);
    svg.addEventListener('pointermove', (ev) => {
      const r = svg.getBoundingClientRect(), sx = ((ev.clientX - r.left) / r.width) * Wd;
      const i = Math.floor((sx - L) / bw);
      if (i < 0 || i >= n) return tip.hide();
      tip.show(`<b>Number ${pad(i + 1)}</b><br>drawn ${counts[i].toLocaleString('en-PH')} times`, ((L + (i + 0.5) * bw) / Wd) * r.width, (y(counts[i]) / Ht) * r.height);
    });
    svg.addEventListener('pointerleave', () => tip.hide());
  };
})(typeof window !== 'undefined' ? window : globalThis);
