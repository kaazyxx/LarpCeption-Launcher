// Builds src-tauri/icons/icon.ico from art/icon.svg and, up to 24 pixels,
// art/icon-small.svg: each size is drawn on its own, none is scaled from
// another. Run after `node art/make-art.mjs`.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const cli = join(here, '../node_modules/@tauri-apps/cli/tauri.js')
const work = mkdtempSync(join(tmpdir(), 'larp-icon-'))
// 32 first: Tauri takes the first picture as the window's icon.
const SIZES = [32, 16, 20, 24, 40, 48, 64, 128, 256]
try {
  const pictures = SIZES.map(size => {
    const source = join(here, size <= 24 ? 'icon-small.svg' : 'icon.svg')
    execFileSync(process.execPath, [cli, 'icon', source, '-o', work, '-p', String(size)], { stdio: 'ignore' })
    return { size, png: readFileSync(join(work, `${size}x${size}.png`)) }
  })
  const head = Buffer.alloc(6 + 16 * pictures.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pictures.length, 4)
  let at = head.length
  pictures.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i
    head.writeUInt8(size % 256, entry)
    head.writeUInt8(size % 256, entry + 1)
    head.writeUInt16LE(1, entry + 4)
    head.writeUInt16LE(32, entry + 6)
    head.writeUInt32LE(png.length, entry + 8)
    head.writeUInt32LE(at, entry + 12)
    at += png.length
  })
  writeFileSync(join(here, '../src-tauri/icons/icon.ico'), Buffer.concat([head, ...pictures.map(p => p.png)]))
} finally {
  rmSync(work, { recursive: true, force: true })
}
