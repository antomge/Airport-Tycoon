import zlib from 'node:zlib';

/** Encodeur PNG minimal, sans profil de couleur : les valeurs doivent arriver intactes sur la carte graphique. */
export function png(px: Uint8Array, w: number, h: number, channels: 3 | 4): Buffer {
  const row = w * channels;
  // filtre « ligne du dessus » pour les grands aplats, aucun filtre pour les motifs répétés : un essai rapide dit lequel est le plus léger
  const pack = (up: boolean, level: number): Buffer => {
    const raw = Buffer.alloc((row + 1) * h);
    for (let y = 0; y < h; y++) {
      const o = y * (row + 1);
      raw[o] = up ? 2 : 0;
      for (let x = 0; x < row; x++) raw[o + 1 + x] = px[y * row + x]! - (up && y ? px[(y - 1) * row + x]! : 0);
    }
    return zlib.deflateSync(raw, { level, memLevel: 9 });
  };
  const best = pack(pack(true, 3).length < pack(false, 3).length, 9);
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(data.length + 12);
    out.writeUInt32BE(data.length);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body), data.length + 8);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = channels === 3 ? 2 : 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', best), chunk('IEND', Buffer.alloc(0))]);
}
