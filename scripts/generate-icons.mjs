import { writeFile } from 'node:fs/promises'
import { deflateSync } from 'node:zlib'

const crcTable = new Uint32Array(256)
for (let n = 0; n < crcTable.length; n++) {
  let value = n
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  crcTable[n] = value >>> 0
}

function crc32(data) {
  let crc = 0xffffffff
  for (const byte of data) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const name = Buffer.from(type)
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([length, name, data, checksum])
}

function createIcon(size) {
  const pixels = Buffer.alloc((size * 4 + 1) * size)
  const scale = size / 180
  const center = size / 2
  const radius = 52 * scale
  const ringWidth = 6 * scale

  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1)
    pixels[row] = 0
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - center
      const dy = y + 0.5 - center
      const distance = Math.sqrt(dx * dx + dy * dy)
      const cross = (Math.abs(dx) < 1.5 * scale || Math.abs(dy) < 1.5 * scale) && distance < radius - 7 * scale
      const ring = Math.abs(distance - radius) < ringWidth / 2
      const centerDot = distance < 8 * scale
      const color = ring || centerDot ? [232, 184, 95] : cross ? [118, 101, 69] : [21, 23, 25]
      const offset = row + 1 + x * 4
      pixels[offset] = color[0]
      pixels[offset + 1] = color[1]
      pixels[offset + 2] = color[2]
      pixels[offset + 3] = 255
    }
  }

  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8
  header[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

for (const size of [180, 192, 512]) {
  const filename = size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`
  await writeFile(new URL(`../public/${filename}`, import.meta.url), createIcon(size))
}
