import { cp, readdir, rename, unlink } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve('.')
const dist = resolve(root, 'dist')
await rename(resolve(dist, 'app.html'), resolve(dist, 'index.html'))
const assets = resolve(root, 'assets')
let assetEntries = []
try {
  assetEntries = await readdir(assets, { withFileTypes: true })
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}
for (const entry of assetEntries) {
  if (entry.isFile() && /^app-[\w-]+\.(?:js|css)$/.test(entry.name)) {
    await unlink(resolve(assets, entry.name))
  }
}
for (const entry of await readdir(dist)) {
  await cp(resolve(dist, entry), resolve(root, entry), { recursive: true, force: true })
}
