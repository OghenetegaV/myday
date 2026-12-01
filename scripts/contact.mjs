// Downloads candidate photos and builds a labelled contact sheet for review.
import sharp from 'sharp';
import fs from 'node:fs/promises';
const ids = process.argv.slice(3);
const out = process.argv[2];
const tiles = [];
for (const [i, id] of ids.entries()) {
  try {
    const r = await fetch(`https://images.unsplash.com/${id}?w=360&h=360&fit=crop&q=60`);
    if (!r.ok) { console.log('FAIL', i, id, r.status); continue; }
    const buf = Buffer.from(await r.arrayBuffer());
    const svg = Buffer.from(`<svg width="360" height="40"><rect width="360" height="40" fill="black"/><text x="8" y="28" font-size="24" fill="white" font-family="Arial">${i}</text></svg>`);
    tiles.push({ input: await sharp(buf).resize(360, 360).composite([{ input: svg, top: 0, left: 0 }]).jpeg().toBuffer(), i });
  } catch (e) { console.log('ERR', i, id, e.message); }
}
const cols = 6, rows = Math.ceil(tiles.length / cols);
await sharp({ create: { width: cols * 360, height: rows * 360, channels: 3, background: '#fff' } })
  .composite(tiles.map((t, k) => ({ input: t.input, left: (k % cols) * 360, top: Math.floor(k / cols) * 360 })))
  .jpeg({ quality: 70 }).toFile(out);
console.log('ok', tiles.length);
