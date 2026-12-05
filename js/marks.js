/* Original game badges and logo, as SVG strings */
(function (g) {
  'use strict';
  const LR = (g.LR = g.LR || {});
  const TAG = { ultra: 'ULTRA', grand: 'GRAND', super: 'SUPER', mega: 'MEGA', lotto: 'LOTTO', '6d': 'DIGIT', '4d': 'DIGIT', '3d': 'SWERTRES', '2d': 'EZ2' };

  function star(cx, cy, ro, ri, n) {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? ri : ro, a = (Math.PI * i) / n - Math.PI / 2;
      pts.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
  }

  const SHAPES = {
    burst: (c) => `<polygon points="${star(32, 32, 31, 26.5, 14)}" fill="${c}"/><circle cx="32" cy="32" r="23" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/>`,
    shield: (c) => `<path d="M32 2 L59 10 V30 C59 46 47 57 32 62 C17 57 5 46 5 30 V10 Z" fill="${c}"/><path d="M32 7 L54 13.5 V30 C54 43 45 52 32 56.5 C19 52 10 43 10 30 V13.5 Z" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/>`,
    hex: (c) => `<polygon points="32,1.5 58.5,16.8 58.5,47.2 32,62.5 5.5,47.2 5.5,16.8" fill="${c}"/><polygon points="32,7 53.5,19.4 53.5,44.6 32,57 10.5,44.6 10.5,19.4" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/>`,
    ring: (c) => `<circle cx="32" cy="32" r="30.5" fill="${c}"/><circle cx="32" cy="32" r="25" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" stroke-dasharray="2.5 2.2"/>`,
    square: (c) => `<rect x="3" y="3" width="58" height="58" rx="13" fill="${c}"/><rect x="8" y="8" width="48" height="48" rx="9" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/>`,
    ticket: (c) => `<path d="M3 9 H61 V26 A6 6 0 0 0 61 38 V55 H3 V38 A6 6 0 0 0 3 26 Z" fill="${c}"/><path d="M14 14 V50" stroke="#fff" stroke-opacity=".5" stroke-width="1.2" stroke-dasharray="2 2.4"/>`,
    diamond: (c) => `<rect x="11" y="11" width="42" height="42" rx="7" transform="rotate(45 32 32)" fill="${c}"/><rect x="16.5" y="16.5" width="31" height="31" rx="4" transform="rotate(45 32 32)" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/>`,
    trio: (c) => `<circle cx="32" cy="34" r="28" fill="${c}"/><circle cx="20" cy="11" r="5" fill="${c}"/><circle cx="32" cy="5.5" r="5" fill="${c}"/><circle cx="44" cy="11" r="5" fill="${c}"/>`,
    pill: (c) => `<rect x="2" y="12" width="60" height="40" rx="20" fill="${c}"/><rect x="7" y="17" width="50" height="30" rx="15" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/>`,
  };

  /** Badge for a game. `size` in CSS px */
  LR.badge = function (game, size = 48, extraClass = '') {
    const tag = TAG[game.id] || '';
    const big = game.short;
    const bigSize = big.length > 3 ? 17 : 21;
    const tagSize = tag.length > 6 ? 5.6 : 7;
    const ty = game.shape === 'trio' ? 3 : 0;
    return `<svg class="badge ${extraClass}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${SHAPES[game.shape](game.color)}
      <text x="32" y="${26 + ty}" text-anchor="middle" font-family="Archivo Variable, Archivo, system-ui, sans-serif" font-weight="800" font-stretch="110%" font-size="${tagSize}" letter-spacing=".6" fill="#fff" fill-opacity=".9">${tag}</text>
      <text x="32" y="${44 + ty}" text-anchor="middle" font-family="Archivo Variable, Archivo, system-ui, sans-serif" font-weight="900" font-stretch="88%" font-size="${bigSize}" fill="#fff">${big}</text></svg>`;
  };

  /* The ticket mark, drawn with exactly the same shapes as the header printed on
     ticket PNGs (see drawPreprint() in js/ticket.js), so the logo matches everywhere.
     `outline` adds a thin cream edge so the navy ticket shows up on dark backgrounds. */
  LR.markShapes = (outline = false) => `<g transform="translate(0 34) rotate(8.594)">
      <rect x="0" y="0" width="50" height="62" rx="5" fill="#13216B"${outline ? ' stroke="#FBF1D8" stroke-width="2.5"' : ''}/>
      <path d="M4 32 A28 28 0 0 0 32 4 Z" fill="#F4B41A"/>
      <path d="M6 54 C16 36 32 32 47 34" fill="none" stroke="#D4271D" stroke-width="3.5" stroke-linecap="round"/>
      <g fill="#FBF1D8">${[0, 1, 2].map((r) => [0, 1, 2, 3].map((k) => `<rect x="${15 + k * 8}" y="${39 + r * 6}" width="5" height="4"/>`).join('')).join('')}</g>
    </g>`;

  /** Logo: ticket mark + wordmark + red dot. `light` = cream lettering for dark backgrounds.
      Proportions copy the ticket header: 66 px Archivo Black-weight text, dot 12 px after the word. */
  LR.logo = function (height = 40, light = true) {
    const ink = light ? '#FBF1D8' : '#13216B';
    return `<svg class="logo" height="${height}" viewBox="-12 30 284 76" role="img" aria-label="TAYA."><title>TAYA.</title>
      ${LR.markShapes(light)}
      <text x="64" y="96" font-family="Archivo Variable, Archivo, system-ui, sans-serif" font-weight="900" font-size="66" fill="${ink}" textLength="184.5" lengthAdjust="spacingAndGlyphs">TAYA</text>
      <circle cx="260.5" cy="88" r="8" fill="#D4271D"/></svg>`;
  };

  if (typeof module === 'object' && module.exports) module.exports = LR;
})(typeof window !== 'undefined' ? window : globalThis);
