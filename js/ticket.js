(function (g) {
  'use strict';
  const LR = (g.LR = g.LR || {});
  const W = 576, M = 36, TOP = 150;
  const MONO = '"TAYA Mono", "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';
  const SANS = '"Archivo Variable", Archivo, system-ui, sans-serif';
  const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const DAY = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const p2 = (n) => String(n).padStart(2, '0');

  LR.receiptDay = (ms) => { const d = new Date(ms); return `${DAY[d.getDay()]} ${p2(d.getDate())} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
  LR.receiptTime = (ms) => { const d = new Date(ms), h = d.getHours(); return `${((h + 11) % 12) + 1}:${p2(d.getMinutes())} ${h >= 12 ? 'PM' : 'AM'}`; };
  LR.php = (n) => 'PHP ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  /** Human-readable ticket reference, e.g. TY261205-A3F9-1C2E-77B0 */
  LR.ticketRef = (t) => {
    const d = new Date(t.date), id = (t.id + '000000000000').slice(0, 12).toUpperCase();
    return `TY${String(d.getFullYear()).slice(2)}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${id.slice(0, 4)}-${id.slice(4, 8)}-${id.slice(8, 12)}`;
  };
  LR.showsPad = (game) => game.kind === 'pick' || game.id === '2d';
  LR.numText = (game, n) => (LR.showsPad(game) ? p2(n) : String(n));

  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  LR.fontsReady = function () {
    if (!g.document || !document.fonts) return Promise.resolve();
    return Promise.all([
      document.fonts.load('400 20px "TAYA Mono"'), document.fonts.load('600 20px "TAYA Mono"'), document.fonts.load('700 20px "TAYA Mono"'),
      document.fonts.load('900 40px "Archivo Variable"'),
    ]).catch(() => {});
  };

  /* ---------- thermal content (black ink only) ---------- */
  function drawContent(c, t, info) {
    const game = info.game;
    let y = TOP;
    const font = (size, weight = 400) => { c.font = `${weight} ${size}px ${MONO}`; };
    const text = (s, x, yy, size = 20, weight = 400, align = 'left') => { font(size, weight); c.textAlign = align; c.fillText(s, x, yy, W - 2 * M); };
    const row = (l, r, size = 20, weight = 400, gap = 31) => {
      y += gap; font(size, weight); c.textAlign = 'left'; c.fillText(l, M, y);
      c.textAlign = 'right'; c.fillText(r, W - M, y, W - 2 * M - c.measureText(l).width - 16);
    };
    const center = (s, size = 18, weight = 400, gap = 27) => { y += gap; text(s, W / 2, y, size, weight, 'center'); };
    const rule = (gap = 22) => {
      y += gap; c.save(); c.strokeStyle = '#000'; c.lineWidth = 2; c.setLineDash([7, 6]);
      c.beginPath(); c.moveTo(M, y); c.lineTo(W - M, y); c.stroke(); c.restore();
    };
    const spaced = (items, size, weight, cell) => {
      font(size, weight); c.textAlign = 'center';
      items.forEach((s, i) => c.fillText(s, M + 62 + cell / 2 + i * cell, y));
    };

    // Header lines under the logo. The terminal number is made up from the ticket id.
    const term = 'T-' + String(hash(t.id) % 9000 + 1000);
    center('VIRTUAL OUTLET   TERMINAL ' + term, 17, 500, 4);
    center('SIMULATION · VIRTUAL PESOS ONLY', 17, 400, 25);

    // reverse-printed game band
    y += 22;
    c.fillRect(M, y, W - 2 * M, 54);
    c.fillStyle = '#fff'; text(game.name.toUpperCase(), W / 2, y + 37, 29, 700, 'center'); c.fillStyle = '#000';
    y += 54;

    row('DRAW #' + String(t.drawNo || 1).padStart(4, '0'), LR.receiptDay(t.drawAt), 21, 600, 40);
    row('DRAW TIME', LR.receiptTime(t.drawAt), 20, 400);
    rule(24);

    // plays
    const isSys = game.kind === 'pick' && t.nums.length > 6;
    if (isSys) {
      row('SYSTEM ' + t.nums.length, LR.choose(t.nums.length, 6) + ' COMBINATIONS', 20, 600, 32);
      const nums = t.nums.map((n) => LR.numText(game, n));
      for (let i = 0; i < nums.length; i += 6) {
        y += 46; if (i === 0) text('A.', M, y, 28, 700);
        spaced(nums.slice(i, i + 6), 32, 700, 70);
      }
      if (t.qp) { y += 28; text('LUCKY PICK (QP)', W - M, y, 18, 500, 'right'); }
    } else if (game.kind === 'pick') {
      y += 50; text('A.', M, y, 28, 700);
      spaced(t.nums.map((n) => LR.numText(game, n)), 32, 700, 70);
      y += 28; text(t.qp ? 'LUCKY PICK (QP)' : 'PLAYER PICK', W - M, y, 18, 500, 'right');
    } else {
      y += 52; text('A.', M, y, 28, 700);
      const cell = game.count >= 6 ? 66 : game.id === '2d' ? 90 : 84;
      spaced(t.nums.map((n) => LR.numText(game, n)), game.count >= 6 ? 36 : 40, 700, cell);
      y += 30; text('EXACT ORDER (STRAIGHT)', M + 62, y, 18, 500);
      text(t.qp ? 'QP' : '', W - M, y, 18, 500, 'right');
    }
    rule(26);

    // money
    const plays = game.kind === 'pick' ? LR.choose(t.nums.length, 6) : 1;
    row('PLAYS', String(plays), 20, 400, 32);
    if (game.kind === 'pick') row('PRICE PER PLAY', LR.php(game.price));
    else row('BET', LR.php(game.price) + (t.mult > 1 ? ' x' + t.mult : ''));
    row('TOTAL', LR.php(t.cost), 28, 700, 44);
    rule(24);
    row('ISSUED', LR.receiptDay(t.date) + '  ' + LR.receiptTime(t.date), 18, 400, 32);

    // decorative barcode (not a real symbology)
    y += 22;
    let h = hash(t.id + 'bars'), x = M + 30;
    const end = W - M - 30;
    c.fillRect(x, y, 3, 76); c.fillRect(x + 6, y, 3, 76); x += 14;
    while (x < end - 16) {
      h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
      const bw = 2 + (h % 4) * 1.5, gap = 2 + ((h >>> 3) % 3) * 1.5;
      c.fillRect(x, y, bw, 76); x += bw + gap;
    }
    c.fillRect(end - 9, y, 3, 76); c.fillRect(end - 3, y, 3, 76);
    y += 76;
    center(LR.ticketRef(t), 19, 600, 28);

    // result
    if (t.result && t.status !== 'pending') {
      rule(22);
      center('WINNING NUMBERS', 18, 600, 30);
      y += 46; text(t.result.map((n) => LR.numText(game, n)).join(game.kind === 'pick' ? '  ' : '   '), W / 2, y, 32, 700, 'center');
      const hits = game.kind === 'pick' ? t.nums.filter((n) => t.result.includes(n)) : null;
      if (game.kind === 'pick') row('MATCHED', (t.matches || 0) + ' OF 6' + (hits.length ? '  (' + hits.map((n) => LR.numText(game, n)).join(' ') + ')' : ''), 19, 500, 36);
      else row('MATCHED', t.prize > 0 ? 'YES' : 'NO MATCH', 19, 500, 36);
      for (const l of t.lines || []) row(l.n + ' x ' + l.label.replace(' · Jackpot', '').toUpperCase(), LR.php(l.each), 17, 400, 27);
      if (t.gross > 0) {
        row('GROSS PRIZE', LR.php(t.gross), 19, 400, 30);
        row('TAX (20% ABOVE 10K)', t.tax ? '-' + LR.php(t.tax) : LR.php(0), 19, 400, 27);
      }
      row('NET PRIZE', LR.php(t.prize || 0), 24, 700, 36);
      const net = (t.prize || 0) - t.cost;
      row('THIS TICKET', (net < 0 ? '-' : '+') + LR.php(Math.abs(net)), 20, 600, 31);
      info.stampY = y + 84; y += 150; // blank space for the outlet stamp
    }

    // EDIT: footer lines printed on every ticket
    rule(24);
    center('JACKPOT ODDS: 1 IN ' + LR.jackpotOdds(game).toLocaleString('en-US'), 17, 600, 30);
    center('KEEP THIS TICKET. NO TICKET, NO PRIZE.', 17, 700, 27);
    center('VIRTUAL TICKET · NO CASH VALUE', 17, 700, 27);
    center('NOT A REAL LOTTERY TICKET', 16, 600, 25);
    center('Hindi ito tunay na tiket. Walang premyong pera.', 16, 400, 25);
    center('Losses do not need to be won back.', 16, 400, 25);
    return y + 40;
  }

  /* ---------- paper, pre-print, stamp ---------- */
  function paperPath(c, x0, y0, w, h) {
    const tooth = 12, depth = 6;
    c.beginPath();
    c.moveTo(x0, y0 + depth);
    for (let x = x0; x < x0 + w; x += tooth) { c.lineTo(Math.min(x + tooth / 2, x0 + w), y0); c.lineTo(Math.min(x + tooth, x0 + w), y0 + depth); }
    c.lineTo(x0 + w, y0 + h - depth);
    for (let x = x0 + w; x > x0; x -= tooth) { c.lineTo(Math.max(x - tooth / 2, x0), y0 + h); c.lineTo(Math.max(x - tooth, x0), y0 + h - depth); }
    c.closePath();
  }

  /* The "pre-printed" paper: faint security wording, a sun watermark and the colour TAYA header. */
  function drawPreprint(c, h, game) {
    // security background: faint repeated wording
    c.save();
    c.fillStyle = 'rgba(32, 70, 150, 0.06)';
    c.font = `600 13px ${SANS}`;
    c.translate(W / 2, h / 2); c.rotate(-Math.PI / 7);
    const phrase = 'TAYA.  SIMULATION  NO CASH VALUE   ';
    for (let yy = -h; yy < h; yy += 26) c.fillText(phrase.repeat(6), -W * 1.4 + ((yy / 26) % 2) * 60, yy);
    c.restore();
    // large faint sun
    c.save(); c.translate(W / 2, h * 0.52); c.fillStyle = 'rgba(244, 180, 26, 0.09)';
    for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(-9, 70); c.lineTo(0, 230); c.lineTo(9, 70); c.fill(); }
    c.beginPath(); c.arc(0, 0, 58, 0, Math.PI * 2); c.fill(); c.restore();
    // pre-printed colour header
    c.save();
    c.fillStyle = '#13216B'; c.fillRect(0, 0, W, 12);
    c.fillStyle = game.color; c.fillRect(0, 12, W, 5);
    // ticket mark
    c.translate(W / 2 - 150, 34); c.rotate(0.15);
    c.fillStyle = '#13216B'; c.beginPath(); c.roundRect ? c.roundRect(0, 0, 50, 62, 5) : c.rect(0, 0, 50, 62); c.fill();
    c.fillStyle = '#F4B41A'; c.beginPath(); c.moveTo(4, 32); c.arc(4, 4, 28, Math.PI / 2, 0, true); c.closePath(); c.fill();
    c.strokeStyle = '#D4271D'; c.lineWidth = 3.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(6, 54); c.bezierCurveTo(16, 36, 32, 32, 47, 34); c.stroke();
    c.fillStyle = '#FBF1D8';
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) c.fillRect(15 + k * 8, 39 + r * 6, 5, 4);
    c.restore();
    c.save();
    c.fillStyle = '#13216B'; c.font = `900 66px ${SANS}`; c.textAlign = 'left';
    c.fillText('TAYA', W / 2 - 86, 96);
    const tw = c.measureText('TAYA').width;
    c.fillStyle = '#D4271D'; c.beginPath(); c.arc(W / 2 - 86 + tw + 12, 88, 8, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#13216B'; c.font = `700 13px ${SANS}`; c.textAlign = 'center';
    c.fillText('V I R T U A L   L O T T E R Y   T I C K E T', W / 2, 124);
    c.restore();
  }

  /* EDIT: wording and ink colour of the outlet stamp for each ticket status. */
  function drawStamp(c, t, cx, cy) {
    const map = {
      lost: { text: 'NO PRIZE', sub: 'DRAW ' + LR.receiptDay(t.drawAt), color: 'rgba(170, 30, 45, 0.78)' },
      winning: { text: 'WINNING TICKET', sub: 'PRESENT THIS TICKET TO CLAIM', color: 'rgba(25, 80, 170, 0.8)' },
      claimed: { text: 'PRIZE COLLECTED', sub: t.claimedAt ? LR.receiptDay(t.claimedAt) : 'VIRTUAL PRIZE PAID', color: 'rgba(20, 110, 70, 0.8)' },
    }[t.status];
    if (!map) return;
    c.save();
    c.translate(cx, cy); c.rotate(-0.13);
    c.font = `800 34px ${SANS}`;
    const w = Math.max(c.measureText(map.text).width + 56, 300), hh = 96;
    c.strokeStyle = map.color; c.fillStyle = map.color;
    c.lineWidth = 5; c.strokeRect(-w / 2, -hh / 2, w, hh);
    c.lineWidth = 2; c.strokeRect(-w / 2 + 8, -hh / 2 + 8, w - 16, hh - 16);
    c.textAlign = 'center'; c.fillText(map.text, 0, 6);
    c.font = `700 14px ${SANS}`; c.fillText(map.sub, 0, 30);
    // worn ink: knock out specks
    c.globalCompositeOperation = 'destination-out';
    let h = hash(t.id + 'stamp');
    for (let i = 0; i < 420; i++) {
      h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
      c.globalAlpha = 0.25 + (h % 60) / 100;
      c.fillRect(-w / 2 + (h % w), -hh / 2 + ((h >>> 9) % hh), 1 + (h % 3), 1 + ((h >>> 4) % 2));
    }
    c.restore();
  }

  /** Render a ticket. Returns a canvas (scale 2 → 1152 px wide content). */
  LR.renderTicket = function (t, opts = {}) {
    const game = LR.GAME[t.game], scale = opts.scale || 2, pad = opts.pad == null ? 28 : opts.pad;
    const doc = g.document;
    // 1) thermal layer on a tall scratch canvas
    const ink = doc.createElement('canvas');
    ink.width = W * scale; ink.height = 2600 * scale;
    const ic = ink.getContext('2d');
    ic.scale(scale, scale); ic.fillStyle = '#000'; ic.textBaseline = 'alphabetic';
    const info = { game };
    const H = Math.ceil(drawContent(ic, t, info));
    // thermal texture: slightly broken ink
    ic.setTransform(1, 0, 0, 1, 0, 0);
    ic.globalCompositeOperation = 'destination-out';
    let h = hash(t.id + 'ink');
    const area = W * scale * H * scale, specks = Math.min(60000, area / 90);
    for (let i = 0; i < specks; i++) {
      h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
      ic.globalAlpha = 0.18 + (h % 40) / 100;
      ic.fillRect(h % (W * scale), (h >>> 7) % (H * scale), 1.4, 1.4);
    }
    // 2) paper
    const out = doc.createElement('canvas');
    out.width = (W + pad * 2) * scale; out.height = (H + pad * 2) * scale;
    const c = out.getContext('2d');
    c.scale(scale, scale);
    if (pad > 0) {
      c.save(); c.shadowColor = 'rgba(10, 20, 50, 0.28)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
      paperPath(c, pad, pad, W, H); c.fillStyle = '#FBFAF4'; c.fill(); c.restore();
    }
    c.save();
    c.translate(pad, pad);
    paperPath(c, 0, 0, W, H); c.clip();
    const grad = c.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#FDFCF7'); grad.addColorStop(0.55, '#F8F6EE'); grad.addColorStop(1, '#F3F1E8');
    c.fillStyle = grad; c.fillRect(0, 0, W, H);
    // paper fibre noise
    h = hash(t.id + 'paper');
    for (let i = 0; i < W * H / 14; i++) {
      h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
      c.fillStyle = h & 1 ? 'rgba(90, 80, 60, 0.05)' : 'rgba(255, 255, 255, 0.5)';
      c.fillRect(h % W, (h >>> 8) % H, 1, 1);
    }
    // faint print-head banding
    for (let yy = 0; yy < H; yy += 3) { c.fillStyle = `rgba(0,0,0,${0.006 + ((yy * 7) % 5) * 0.002})`; c.fillRect(0, yy, W, 1); }
    drawPreprint(c, H, game);
    c.globalAlpha = 0.9;
    c.drawImage(ink, 0, 0, W * scale, H * scale, 0, 0, W, H);
    c.globalAlpha = 1;
    if (info.stampY) drawStamp(c, t, W / 2 + 20, info.stampY);
    c.restore();
    return out;
  };

  LR.ticketFileName = (t) => 'TAYA-ticket-' + LR.ticketRef(t) + '.png';

  /* ---------- claim data hidden inside the PNG ----------
     Every ticket image carries a small text chunk (PNG "tEXt", keyword TAYA-ticket)
     holding the ticket id, its reference and a check value. Uploading the image
     is how a winner "presents" the ticket to claim a prize (see js/claim.js).
     It's a simulation lock, not real security: it stops a typo or a random
     picture from claiming a prize, not someone editing the code. */
  LR.CLAIM_KEY = 'TAYA-ticket';
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (bytes) => { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  LR.claimCheck = (id, ref) => hash(id + '|' + ref + '|taya-claim').toString(36);

  /** Return a copy of PNG bytes with a tEXt chunk inserted right after IHDR. */
  LR.pngAddText = function (png, keyword, text) {
    const enc = (s) => Uint8Array.from(s, (ch) => ch.charCodeAt(0) & 255);
    const data = new Uint8Array([...enc(keyword), 0, ...enc(text)]);
    const chunk = new Uint8Array(12 + data.length), dv = new DataView(chunk.buffer);
    dv.setUint32(0, data.length);
    chunk.set(enc('tEXt'), 4); chunk.set(data, 8);
    dv.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
    const ihdrEnd = 8 + 12 + new DataView(png.buffer, png.byteOffset).getUint32(8); // signature + IHDR chunk
    const out = new Uint8Array(png.length + chunk.length);
    out.set(png.subarray(0, ihdrEnd)); out.set(chunk, ihdrEnd); out.set(png.subarray(ihdrEnd), ihdrEnd + chunk.length);
    return out;
  };

  /** Read a tEXt value by keyword from PNG bytes. Returns null if not a PNG or not found. */
  LR.pngReadText = function (png, keyword) {
    if (png.length < 16 || SIG.some((b, i) => png[i] !== b)) return null;
    const dv = new DataView(png.buffer, png.byteOffset, png.byteLength);
    let p = 8;
    while (p + 12 <= png.length) {
      const len = dv.getUint32(p), type = String.fromCharCode(png[p + 4], png[p + 5], png[p + 6], png[p + 7]);
      if (p + 12 + len > png.length) return null;
      if (type === 'tEXt') {
        const d = png.subarray(p + 8, p + 8 + len), z = d.indexOf(0);
        if (z > 0 && String.fromCharCode(...d.subarray(0, z)) === keyword) return String.fromCharCode(...d.subarray(z + 1));
      }
      if (type === 'IEND') return null;
      p += 12 + len;
    }
    return null;
  };

  /** Ticket image as a PNG blob that carries the claim data. */
  LR.ticketBlob = async function (t, opts = {}) {
    await LR.fontsReady();
    const canvas = LR.renderTicket(t, opts);
    const raw = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    const ref = LR.ticketRef(t);
    const payload = JSON.stringify({ id: t.id, ref, check: LR.claimCheck(t.id, ref) });
    const bytes = LR.pngAddText(new Uint8Array(await raw.arrayBuffer()), LR.CLAIM_KEY, payload);
    return new Blob([bytes], { type: 'image/png' });
  };

  /** Read claim data from an uploaded image. Returns { id, ref } or null. */
  LR.readTicketClaim = function (bytes) {
    try {
      const txt = LR.pngReadText(bytes, LR.CLAIM_KEY);
      if (!txt) return null;
      const o = JSON.parse(txt);
      if (!o || typeof o.id !== 'string' || typeof o.ref !== 'string' || o.check !== LR.claimCheck(o.id, o.ref)) return null;
      return { id: o.id, ref: o.ref };
    } catch (e) { return null; }
  };

  LR.downloadTicket = async function (t) {
    const blob = await LR.ticketBlob(t);
    const a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = LR.ticketFileName(t);
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  };

  if (typeof module === 'object' && module.exports) module.exports = LR;
})(typeof window !== 'undefined' ? window : globalThis);
