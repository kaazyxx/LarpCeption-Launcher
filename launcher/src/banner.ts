/**
 * The launcher's nested L (the icon, see `art/make-art.mjs`) beside the Play
 * page's title, in its own proportions and in the theme's colours.
 */
const BAR = 0.33
const GAP = 0.085
const STEP = 1 - BAR - GAP
const FILLS = ['var(--accent)', 'color-mix(in srgb, var(--accent) 62%, var(--fg))', 'color-mix(in srgb, var(--accent) 25%, var(--fg))']

export function renderHeadArt(): string {
  let x = 20
  const y = 2
  let size = 96
  const shapes = FILLS.map(fill => {
    const bar = size * BAR
    const d = `M${x} ${y}h${bar}v${size - bar}h${size - bar}v${bar}h${-size}Z`
    x += size * (BAR + GAP)
    size *= STEP
    return `<path d="${d}" style="fill:${fill}"/>`
  }).join('')
  return `<svg class="head-art" viewBox="0 0 120 100" aria-hidden="true"><g transform="skewX(-10)">${shapes}</g></svg>`
}
