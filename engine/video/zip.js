// zip.js — a store-only (uncompressed) .zip writer, for a render's PNG frames: the PNGs are compressed already.
// No dependencies. MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export class ZipWriter {
  constructor() { this.parts = []; this.dir = []; this.offset = 0; }
  // name: ASCII path inside the zip; data: Uint8Array
  add(name, data, date = new Date()) {
    const nm = new TextEncoder().encode(name), crc = crc32(data);
    const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
    const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, time, true); h.setUint16(12, day, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, time, true); c.setUint16(14, day, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, nm.length, true); c.setUint32(42, this.offset, true);
    this.parts.push(new Uint8Array(h.buffer), nm, data);
    this.dir.push(new Uint8Array(c.buffer), nm);
    this.offset += 30 + nm.length + data.length;
    this.count = (this.count || 0) + 1;
  }
  blob() {
    const size = this.dir.reduce((s, p) => s + p.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, this.count || 0, true); e.setUint16(10, this.count || 0, true);
    e.setUint32(12, size, true); e.setUint32(16, this.offset, true);
    return new Blob([...this.parts, ...this.dir, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }
}
