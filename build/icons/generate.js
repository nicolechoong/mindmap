const fs = require('fs');
const H = require('./elbow-geometry.js');   // the app's own elbowPath

// ── OneDotLab system, read off webcam-viewer/icon.svg ──────────────
const GROUND  = '#27272a';   // zinc-800
const ACCENT  = '#f97316';   // orange-500  — the "one dot"
const SECOND  = '#10b981';   // emerald-500 — small status accent
const KEYLINE = 8;           // inset white outline, 4px inset, rx 124

function shell() {
  return `<rect width="512" height="512" rx="128" fill="${GROUND}"/>` +
         `<rect x="4" y="4" width="504" height="504" rx="124" stroke="white" stroke-width="${KEYLINE}" fill="none"/>`;
}
const elbow = (pts, r) => H.elbowPath(pts, r);
const wire  = (d, w = 28) =>
  `<path d="${d}" fill="none" stroke="white" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot   = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

// ── A · Branch: root dot, two rounded elbows out to child dots ──────
function variantA() {
  const trunk = 268;
  return shell()
    + wire(elbow([160, 256, trunk, 256, trunk, 150, 372, 150], 44))
    + wire(elbow([160, 256, trunk, 256, trunk, 362, 372, 362], 44))
    + dot(372, 150, 38, 'white')
    + dot(372, 362, 38, 'white')
    + dot(160, 256, 58, ACCENT);
}

// ── B · Three branches, middle one running straight through ─────────
function variantB() {
  const trunk = 264;
  return shell()
    + wire(elbow([150, 256, trunk, 256, trunk, 138, 366, 138], 40), 26)
    + wire(elbow([150, 256, trunk, 256, trunk, 374, 366, 374], 40), 26)
    + wire(elbow([150, 256, 366, 256], 0), 26)
    + dot(366, 138, 34, 'white')
    + dot(366, 256, 34, SECOND)
    + dot(366, 374, 34, 'white')
    + dot(150, 256, 54, ACCENT);
}

// ── C · Centred dot, branches both ways (mind map proper) ───────────
function variantC() {
  const rt = 330, lt = 182;
  return shell()
    + wire(elbow([256, 256, rt, 256, rt, 148, 386, 148], 42), 26)
    + wire(elbow([256, 256, rt, 256, rt, 364, 386, 364], 42), 26)
    + wire(elbow([256, 256, lt, 256, lt, 364, 126, 364], 42), 26)
    + dot(386, 148, 32, 'white')
    + dot(386, 364, 32, 'white')
    + dot(126, 364, 32, SECOND)
    + dot(256, 256, 56, ACCENT);
}

const variants = { A: variantA(), B: variantB(), C: variantC() };
for (const [k, body] of Object.entries(variants)) {
  fs.writeFileSync(`icon-${k}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${body}</svg>`);
}

// ── Contact sheet (square, so the renderer doesn't letterbox) ──────
const names = { A: 'A \u00b7 Branch', B: 'B \u00b7 Three out', C: 'C \u00b7 Both ways' };
const order = ['A', 'B', 'C'];
let sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
<rect width="1000" height="1000" fill="#141418"/>`;

order.forEach((k, i) => {
  const x = 40 + i * 320;
  sheet += `<text x="${x}" y="42" fill="#9a9aae" font-family="Helvetica" font-size="20">${names[k]}</text>`;
  sheet += `<g transform="translate(${x},62) scale(${260 / 512})">${variants[k]}</g>`;
  let sx = x;
  [72, 48, 32, 20, 16].forEach((size) => {
    sheet += `<g transform="translate(${sx},350) scale(${size / 512})">${variants[k]}</g>`;
    sx += size + 12;
  });
});
sheet += `<text x="40" y="470" fill="#6b6b80" font-family="Helvetica" font-size="15">72 / 48 / 32 / 20 / 16 px</text>`;

// same icons on a light ground — the keyline has to survive both
sheet += `<rect x="0" y="510" width="1000" height="490" fill="#f4f4f8"/>`;
order.forEach((k, i) => {
  const x = 40 + i * 320;
  sheet += `<g transform="translate(${x},560) scale(${260 / 512})">${variants[k]}</g>`;
  let sx = x;
  [72, 48, 32, 20, 16].forEach((size) => {
    sheet += `<g transform="translate(${sx},848) scale(${size / 512})">${variants[k]}</g>`;
    sx += size + 12;
  });
});
sheet += `<text x="40" y="960" fill="#6b6b80" font-family="Helvetica" font-size="15">on a light ground (Finder, Dock on light wallpaper)</text>`;
sheet += `</svg>`;
fs.writeFileSync('icon-sheet.svg', sheet);
console.log('wrote icon-A/B/C.svg + icon-sheet.svg');
