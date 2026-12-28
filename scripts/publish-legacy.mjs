import { cp, readdir, rename } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve('.')
const dist = resolve(root, 'dist')
await rename(resolve(dist, 'app.html'), resolve(dist, 'index.html'))
for (const entry of await readdir(dist)) {
  await cp(resolve(dist, entry), resolve(root, entry), { recursive: true, force: true })
}
