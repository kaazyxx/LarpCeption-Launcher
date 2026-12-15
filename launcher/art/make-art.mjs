// The launcher's artwork, drawn from one shape: an L whose empty corner holds
// a smaller L, and so on. Run `node art/make-art.mjs` after changing it; the
// SVG files it writes are the sources of the icon and of the installer images.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const BAR = 0.33
const GAP = 0.085
const STEP = 1 - BAR - GAP

/** The nested Ls filling the box, outermost first. */
export function nested(x, y, w, h, fills) {
  return fills
    .map(fill => {
      const b = w * BAR
      const f = h * BAR
      const d = `M${r(x)} ${r(y)}H${r(x + b)}V${r(y + h - f)}H${r(x + w)}V${r(y + h)}H${r(x)}Z`
      x += w * (BAR + GAP)
      w *= STEP
      h *= STEP
      return `<path d="${d}" fill="${fill}"/>`
    })
    .join('')
}
const r = n => Math.round(n * 100) / 100

const EMBER = ['#f97316', '#fda55c', '#ffd9b0', '#fff6ec']
const out = (name, svg) => writeFileSync(fileURLToPath(new URL(name, import.meta.url)), svg + '\n')

// Icon, 1024 square.
out(
  'icon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a211a"/><stop offset="1" stop-color="#0c0b0a"/></linearGradient></defs><rect width="1024" height="1024" rx="224" fill="url(#g)"/><g transform="translate(82 0) skewX(-10)">${nested(222, 202, 620, 620, EMBER.slice(0, 3))}</g></svg>`,
)

// The same icon for 16 to 24 pixels: two Ls only, larger, so they stay apart.
out(
  'icon-small.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" rx="190" fill="#17120e"/><g transform="translate(80 0) skewX(-8)">${nested(140, 144, 736, 736, [EMBER[0], EMBER[2]])}</g></svg>`,
)

const backdrop = (w, h) =>
  `<rect width="${w}" height="${h}" fill="#0c0b0a"/><rect width="${w}" height="${h}" fill="url(#glow)"/>`
const glow = (cx, cy) =>
  `<defs><radialGradient id="glow" cx="${cx}" cy="${cy}" r="0.75"><stop offset="0" stop-color="#f97316" stop-opacity="0.34"/><stop offset="1" stop-color="#f97316" stop-opacity="0"/></radialGradient></defs>`

// Installer side panel (164x314) and header (150x57).
out(
  'installer-sidebar.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 314">${glow(0.6, 0.45)}${backdrop(164, 314)}<g transform="translate(25 0) skewX(-10)">${nested(26, 84, 112, 146, EMBER)}</g></svg>`,
)
out(
  'installer-header.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 57"><rect width="150" height="57" fill="#ffffff"/><g transform="translate(9 0) skewX(-10)">${nested(52, 9, 39, 39, ['#f97316', '#fb923c', '#fdba74'])}</g></svg>`,
)
