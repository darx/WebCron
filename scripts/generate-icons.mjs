import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve('static/icons');
fs.mkdirSync(outDir, { recursive: true });

const SIZES = [16, 32, 48, 128];

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const crc = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crc, 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function writePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, y * stride + stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function setPixel(buf, size, x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  const idx = (y * size + x) * 4;
  buf[idx] = r;
  buf[idx + 1] = g;
  buf[idx + 2] = b;
  buf[idx + 3] = a;
}

function drawIcon(size) {
  const buf = Buffer.alloc(size * size * 4, 0);

  const bg = { r: 15, g: 23, b: 42 };
  const ring = { r: 226, g: 232, b: 240 };
  const hand = { r: 56, g: 189, b: 248 };

  const pad = Math.max(1, Math.round(size * 0.08));
  const radius = Math.max(2, Math.round(size * 0.22));

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = Math.min(x, size - 1 - x);
      const dy = Math.min(y, size - 1 - y);
      const inCorner = dx < radius && dy < radius;
      if (!inCorner) {
        if (x >= pad && y >= pad && x < size - pad && y < size - pad) {
          setPixel(buf, size, x, y, bg.r, bg.g, bg.b, 255);
        }
        continue;
      }
      const cx = dx - radius;
      const cy = dy - radius;
      if (cx * cx + cy * cy <= radius * radius) {
        if (x >= pad && y >= pad && x < size - pad && y < size - pad) {
          setPixel(buf, size, x, y, bg.r, bg.g, bg.b, 255);
        }
      }
    }
  }

  const cx = Math.floor(size / 2);
  const cy = Math.floor(size / 2);
  const outerR = Math.max(4, Math.round(size * 0.28));
  const ringT = Math.max(1, Math.round(size * 0.06));

  for (let y = cy - outerR - 1; y <= cy + outerR + 1; y += 1) {
    for (let x = cx - outerR - 1; x <= cx + outerR + 1; x += 1) {
      const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      const minR = outerR - ringT;
      if (d2 <= outerR * outerR && d2 >= minR * minR) {
        setPixel(buf, size, x, y, ring.r, ring.g, ring.b, 255);
      }
    }
  }

  const handT = Math.max(1, Math.round(size * 0.04));
  const hourLen = Math.max(4, Math.round(size * 0.16));
  const minLen = Math.max(4, Math.round(size * 0.18));

  for (let i = 0; i < hourLen; i += 1) {
    for (let t = -handT; t <= handT; t += 1) {
      setPixel(buf, size, cx + t, cy - i, hand.r, hand.g, hand.b, 255);
    }
  }
  for (let i = 0; i < minLen; i += 1) {
    for (let t = -handT; t <= handT; t += 1) {
      setPixel(buf, size, cx + i, cy + t, hand.r, hand.g, hand.b, 255);
    }
  }

  const dotR = Math.max(1, Math.round(size * 0.05));
  for (let y = cy - dotR; y <= cy + dotR; y += 1) {
    for (let x = cx - dotR; x <= cx + dotR; x += 1) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= dotR * dotR) {
        setPixel(buf, size, x, y, hand.r, hand.g, hand.b, 255);
      }
    }
  }

  return buf;
}

for (const size of SIZES) {
  const rgba = drawIcon(size);
  const png = writePng(size, size, rgba);
  const file = path.join(outDir, `icon-${size}.png`);
  fs.writeFileSync(file, png);
  console.log(`Wrote ${file}`);
}
