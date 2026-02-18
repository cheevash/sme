const zlib = require('zlib')
const fs = require('fs')

function crc32(data) {
    let crc = 0xFFFFFFFF
    for (const byte of data) {
        crc ^= byte
        for (let i = 0; i < 8; i++) {
            crc = (crc & 1) ? (0xEDB88320 ^ (crc >>> 1)) : (crc >>> 1)
        }
    }
    return (crc ^ 0xFFFFFFFF) >>> 0
}

function chunk(type, data) {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const typeBuffer = Buffer.from(type)
    const crcBuf = Buffer.alloc(4)
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])))
    return Buffer.concat([len, typeBuffer, data, crcBuf])
}

function createPng(size) {
    const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])

    const ihdr = Buffer.alloc(13)
    ihdr.writeUInt32BE(size, 0)
    ihdr.writeUInt32BE(size, 4)
    ihdr[8] = 8   // bit depth
    ihdr[9] = 2   // RGB
    ihdr[10] = 0  // deflate
    ihdr[11] = 0  // filter
    ihdr[12] = 0  // no interlace

    // solid orange #f97316 background
    const rows = []
    for (let y = 0; y < size; y++) {
        const row = Buffer.alloc(1 + size * 3)
        row[0] = 0 // filter none
        for (let x = 0; x < size; x++) {
            row[1 + x * 3] = 249 // R
            row[2 + x * 3] = 115 // G
            row[3 + x * 3] = 22  // B
        }
        rows.push(row)
    }

    const compressed = zlib.deflateSync(Buffer.concat(rows))

    return Buffer.concat([
        sig,
        chunk('IHDR', ihdr),
        chunk('IDAT', compressed),
        chunk('IEND', Buffer.alloc(0)),
    ])
}

fs.mkdirSync('public/icons', { recursive: true })
fs.writeFileSync('public/icons/icon-192.png', createPng(192))
fs.writeFileSync('public/icons/icon-512.png', createPng(512))
console.log('✓ สร้างไอคอนสำเร็จ: public/icons/icon-192.png และ icon-512.png')
