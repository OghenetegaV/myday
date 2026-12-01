// Favicon, home-screen icon and link-preview image for Diday. Run with `npm run brand`.
import sharp from 'sharp';

const IVORY = '#F5F0E6';
const INK = '#1E2B4A';

const icon = (size) => Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="18" fill="${INK}"/>
  <text x="50" y="71" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="68" fill="${IVORY}">d</text>
</svg>`);

await sharp(icon(64)).png().toFile('public/favicon.png');
await sharp(icon(180)).png().toFile('public/apple-touch-icon.png');

// 1200×630 preview shown when the link is shared on WhatsApp and social media
const og = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="${IVORY}"/>
  <rect x="40" y="40" width="1120" height="550" fill="none" stroke="${INK}" stroke-opacity=".18"/>
  <text x="100" y="300" font-family="Georgia, serif" font-size="150" fill="${INK}">Diday</text>
  <text x="104" y="380" font-family="Georgia, serif" font-style="italic" font-size="44" fill="${INK}" fill-opacity=".8">Wedding websites your guests will actually use.</text>
  <text x="104" y="520" font-family="Arial, sans-serif" font-size="26" letter-spacing="2" fill="${INK}" fill-opacity=".6">DATES · VENUES · DIRECTIONS · DRESS CODE · RSVP</text>
</svg>`);
await sharp(og).jpeg({ quality: 88 }).toFile('public/og.jpg');
console.log('brand assets written');
