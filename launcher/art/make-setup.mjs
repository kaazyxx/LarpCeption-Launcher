// `npm run setup`: builds the launcher and its installer, and puts the files a
// release needs in launcher/release: LARPCEPTION-SETUP.exe for new players,
// larp-launcher.exe for the launcher's own update (`selfupdate.rs` looks for
// that name), and their SHA-256.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const { productName, version } = JSON.parse(readFileSync(join(root, 'src-tauri/tauri.conf.json'), 'utf8'))
execFileSync(process.execPath, [join(root, 'node_modules/@tauri-apps/cli/tauri.js'), 'build'], { cwd: root, stdio: 'inherit' })

const built = join(root, 'src-tauri/target/release')
const release = join(root, 'release')
mkdirSync(release, { recursive: true })
const files = {
  'LARPCEPTION-SETUP.exe': join(built, 'bundle/nsis', `${productName}_${version}_x64-setup.exe`),
  'larp-launcher.exe': join(built, 'larp-launcher.exe'),
}
let sums = ''
for (const [name, from] of Object.entries(files)) {
  copyFileSync(from, join(release, name))
  sums += `${createHash('sha256').update(readFileSync(from)).digest('hex')}  ${name}\n`
}
writeFileSync(join(release, 'SHA256SUMS.txt'), sums)
console.log(`\n${sums}`)
