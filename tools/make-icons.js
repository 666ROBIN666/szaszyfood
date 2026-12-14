// Az app ikonja (hőmérő a pala-szürke alapon), külső könyvtár nélkül PNG-be rajzolva.
const fs = require('fs'), path = require('path'), zlib = require('zlib');

function png(size){
  const px = Buffer.alloc(size * size * 4);
  const BG = [0x1B, 0x2A, 0x33], WHITE = [0xFF, 0xFF, 0xFF], GREEN = [0x2E, 0xB0, 0x82];
  const u = size / 100;                     // 100 egységes rács; a tartalom a középső ~60%-ban (maszkolható ikon)
  const inCap = (x, y, cx, top, bot, r) => {   // függőleges, lekerekített végű sáv
    if (y < top) return (x - cx) ** 2 + (y - top) ** 2 <= r * r;
    if (y > bot) return (x - cx) ** 2 + (y - bot) ** 2 <= r * r;
    return Math.abs(x - cx) <= r;
  };
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i + .5) / u, y = (j + .5) / u;
    let c = BG;
    const outer = inCap(x, y, 50, 26, 62, 8) || (x - 50) ** 2 + (y - 66) ** 2 <= 13 ** 2;
    const inner = inCap(x, y, 50, 40, 62, 3.6) || (x - 50) ** 2 + (y - 66) ** 2 <= 8.5 ** 2;
    if (outer) c = WHITE;
    if (inner) c = GREEN;
    // skálavonalak jobbra
    if ([32, 40, 48].some(t => Math.abs(y - t) < 1.1) && x > 60 && x < 68) c = WHITE;
    const o = (j * size + i) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
  }
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let j = 0; j < size; j++) { raw[j * (size * 4 + 1)] = 0; px.copy(raw, j * (size * 4 + 1) + 1, j * size * 4, (j + 1) * size * 4); }
  const crcT = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xFFFFFFFF; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
for (const s of [192, 512]) fs.writeFileSync(path.join(__dirname, '..', 'docs', `icon-${s}.png`), png(s));
console.log('ikonok kész');
