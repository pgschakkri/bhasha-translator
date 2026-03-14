// Generates icon-192.png and icon-512.png with no external dependencies
import { deflateSync } from 'zlib'
import { writeFileSync } from 'fs'

const crcTable = new Uint32Array(256)
for (let i = 0; i < 256; i++) {
  let c = i
  for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1)
  crcTable[i] = c
}
function crc32(buf) {
  let crc = 0xFFFFFFFF
  for (const b of buf) crc = crcTable[(crc ^ b) & 0xFF] ^ (crc >>> 8)
  return (crc ^ 0xFFFFFFFF) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const t = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])))
  return Buffer.concat([len, t, data, crcBuf])
}

function makePNG(size) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 2 // 8-bit RGB

  // Draw: dark navy background with saffron/violet gradient
  const raw = Buffer.alloc(size * (1 + size * 3))
  for (let y = 0; y < size; y++) {
    const off = y * (1 + size * 3)
    raw[off] = 0 // filter: None
    for (let x = 0; x < size; x++) {
      const t = x / size
      const u = y / size
      // Gradient: deep violet (#1e1b4b) to deep blue (#0f172a)
      const r = Math.round(30 + t * 15)
      const g = Math.round(27 + u * 10)
      const b = Math.round(75 + t * 20)
      raw[off + 1 + x * 3] = Math.min(r, 255)
      raw[off + 2 + x * 3] = Math.min(g, 255)
      raw[off + 3 + x * 3] = Math.min(b, 255)
    }
  }

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ])
}

writeFileSync('public/icon-192.png', makePNG(192))
writeFileSync('public/icon-512.png', makePNG(512))
console.log('✓ Icons created: public/icon-192.png + icon-512.png')
