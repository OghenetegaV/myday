// Asset pipeline: downloads curated Unsplash photography (free licence) and
// prepares brand assets from /logos. Run with `npm run images`.
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const OUT = 'public/img';
await fs.mkdir(OUT, { recursive: true });

// name: [unsplash id, width, height|null]
const PHOTOS = {
  'hero-couple':      ['photo-1695281536457-01f9a07c575b', 1400, null],
  'trad-yoruba':      ['photo-1661332306744-70f9ed1a7f40', 1200, null],
  'trad-edo':         ['photo-1618999114008-fbf937170cdb', 1200, null],
  'trad-walk':        ['photo-1790563378465-572d52edf0b1', 1200, null],
  'trad-igbo':        ['photo-1648329933601-01d1875f0b7e', 1200, null],
  'bride-crown':      ['photo-1649677874593-a04cb075c7a0', 1000, null],
  'ring-hands':       ['photo-1529519195486-16945f0fb37f', 1000, null],
  'ring-hold':        ['photo-1507650029083-5092f9b2b2e6', 1000, null],
  'stationery':       ['photo-1767050362923-79ff3b7971dc', 1200, null],
  'table-three':      ['photo-1767050241759-a35754ea2471', 1000, null],
  'rings-card':       ['photo-1637616919953-5943e10bd4bf', 1000, null],
  'rings-dark':       ['photo-1783818412147-fc24a0d05830', 1200, null],
  'ceremony':         ['photo-1772127822562-a898d9f5733c', 1400, null],
  'reception':        ['photo-1769812344099-8e52466aea8e', 1400, null],
  'dance':            ['photo-1784202388318-a2caaeffe4b7', 1200, null],
  'bride-bouquet':    ['photo-1645827042168-4fb0cdd0bf7e', 1000, null],
  'couple-blue':      ['photo-1739526169655-0378b9aae5ab', 1000, null],
  'shoes':            ['photo-1721176411936-a28a77f75896', 1000, null],
  'couple-garden':    ['photo-1633150747731-c945ec51b663', 1000, null],
  'church-exit':      ['photo-1608009232260-9b527a5bb9bd', 1000, null],
};

for (const [name, [id, w]] of Object.entries(PHOTOS)) {
  const file = path.join(OUT, `${name}.webp`);
  try { await fs.access(file); continue; } catch {}
  const r = await fetch(`https://images.unsplash.com/${id}?w=${w}&q=82&fm=jpg`);
  if (!r.ok) { console.error('FAILED', name, r.status); continue; }
  const buf = Buffer.from(await r.arrayBuffer());
  await sharp(buf).webp({ quality: 74 }).toFile(file);
  console.log('ok', name);
}

